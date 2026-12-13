import { mkdtemp, realpath, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { zstdDecompressSync } from 'node:zlib'
import { Context } from '@deepseek-ai/cordis'
import { AgentModel, agentEvents } from '@deepseek-ai/dsh-agent'
import type { Agent, ModelSelection } from '@deepseek-ai/dsh-agent'
import { BlockAssembler, ReasoningEffortId, createUserMessage } from '@deepseek-ai/dsh-llm'
import type { GenerateOptions, RequestMessage, StreamChunk, UserMessage } from '@deepseek-ai/dsh-llm'
import type { Session } from '@deepseek-ai/dsh-session'
import { openaiCodexProvider } from '@earendil-works/pi-ai/providers/openai-codex'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createOpenAICodexAdapter } from '../src/adapter.ts'
import { parseOpenAICodexModels, type OpenAICodexModel } from '../src/model-catalog.ts'
import { installReasoningUpdates, OpenAICodexReasoningUpdates } from '../src/reasoning-updates.ts'
import { MediaLibrary } from '../src/media-library.ts'
import LocalAttachmentStore from '@deepseek-ai/dsh-attachment-local'
import { ToolCallId, createAssistantMessage, createToolResultMessage } from '@deepseek-ai/dsh-llm'
import { OPENAI_CODEX_PROVIDER, OpenAICodexCredentialStore } from '../src/store.ts'
import { rejectWebSocketUpgrade } from './codex-websocket-fixture.ts'

const baseProvider = openaiCodexProvider()
const baseModel = baseProvider.getModels().find(model => model.id === 'gpt-6-astra')
if (baseModel === undefined) throw new Error('Missing the GPT-6 Astra test model')
const model: OpenAICodexModel = {
  ...baseModel,
  codex: { useResponsesLite: false, supportsReasoningEffortUpdates: true },
}
const provider = { ...baseProvider, getModels: () => [model] }

const contexts: Context[] = []
const directories: string[] = []
afterEach(async () => {
  await Promise.all(contexts.splice(0).map(ctx => ctx.fiber.dispose()))
  await Promise.all(directories.splice(0).map(directory => rm(directory, { recursive: true, force: true })))
})

function selection(effort?: string, modelId: string = model.id): ModelSelection {
  return {
    provider: OPENAI_CODEX_PROVIDER,
    model: modelId,
    ...effort === undefined ? {} : { reasoningEffort: ReasoningEffortId(effort) },
  }
}

function user(text: string): UserMessage {
  return createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text }] })
}

function reasoningStep(previous: ModelSelection = selection('low')) {
  const ctx = new Context()
  contexts.push(ctx)
  const resolveCallConfig = vi.fn(async (current: ModelSelection) => ({ ...current, reasoningEffort: ReasoningEffortId('medium') }))
  ctx.provide('llm', { resolveCallConfig } as never)
  let header = previous
  let current = previous
  let history: RequestMessage[] = []
  const agent = {
    ctx,
    session: { requestHeader: () => ({ config: header }), deriveMessages: () => history },
  } as unknown as Agent
  const dispatch = agentEvents(ctx, agent)
  installReasoningUpdates(ctx, id => id === model.id ? model : undefined)

  return {
    resolveCallConfig,
    current: () => current,
    select(config: ModelSelection): void { current = config },
    record(config: ModelSelection, messages: RequestMessage[]): void { header = config; history = messages },
    async admit(current: ModelSelection, messages: UserMessage[], step = 2): Promise<UserMessage[]> {
      const decision = await dispatch.waterfall('agent/pre-step', {
        modelSelection: current, messages, turn: 1, step, signal: new AbortController().signal,
      }, async () => ({ kind: 'enter', messages }))
      if (decision.kind !== 'enter') throw new Error('Expected DSH to admit the step')
      return decision.messages
    },
  }
}

function requestBody(init: RequestInit | undefined): Record<string, unknown> {
  const raw = init?.body
  if (typeof raw === 'string') return JSON.parse(raw) as Record<string, unknown>
  if (raw instanceof Uint8Array) {
    const bytes = new Headers(init?.headers).get('content-encoding') === 'zstd' ? zstdDecompressSync(raw) : raw
    return JSON.parse(Buffer.from(bytes).toString('utf8')) as Record<string, unknown>
  }
  throw new Error('Expected a JSON request body')
}

function response(compaction = false): Response {
  const completeMessage = {
    type: 'message', id: 'msg_reasoning', role: 'assistant', status: 'completed',
    content: [{ type: 'output_text', text: 'ok', annotations: [] }],
  }
  const item = compaction ? { type: 'compaction', encrypted_content: 'checkpoint' } : completeMessage
  const events = [
    { type: 'response.output_item.added', output_index: 0, item: { ...item, content: [] } },
    { type: 'response.output_item.done', output_index: 0, item },
    { type: 'response.completed', response: { id: 'resp_reasoning', status: 'completed', output: [item] } },
  ]
  return new Response(events.map(event => `data: ${JSON.stringify(event)}\n\n`).join(''), {
    headers: { 'content-type': 'text/event-stream' },
  })
}

type CompactionSelectionReader = NonNullable<NonNullable<Parameters<typeof createOpenAICodexAdapter>[9]>['readCompactionSelection']>

async function adapterFixture(
  fetch: typeof globalThis.fetch,
  nativeCompaction = false,
  selectedModel = model,
  readCompactionSelection?: CompactionSelectionReader,
  media?: MediaLibrary,
) {
  const directory = await mkdtemp(join(await realpath(tmpdir()), 'dsh-codex-reasoning-'))
  directories.push(directory)
  const credentials = new OpenAICodexCredentialStore(join(directory, 'auth.json'))
  const encode = (value: object): string => Buffer.from(JSON.stringify(value)).toString('base64url')
  const claims = { 'https://api.openai.com/auth': { chatgpt_account_id: 'test-account' } }
  await credentials.modify(OPENAI_CODEX_PROVIDER, async () => ({
    type: 'oauth', accountId: 'test-account',
    access: `${encode({ alg: 'none' })}.${encode(claims)}.signature`, refresh: 'test-refresh',
    expires: Date.now() + 60 * 60_000,
  }))
  const adapter = createOpenAICodexAdapter(credentials, () => undefined, () => ({
    reasoningSummary: 'auto', useNativeCompaction: nativeCompaction,
  }), undefined, undefined, undefined, fetch, undefined, { ...provider, getModels: () => [selectedModel] },
  { connectWebSocket: rejectWebSocketUpgrade(426), ...media ? { expandMedia: media.expand.bind(media) } : {}, ...readCompactionSelection === undefined ? {} : { readCompactionSelection } })
  const prepared = await adapter.prepareCall(OPENAI_CODEX_PROVIDER, selectedModel.id)
  return async (config: ModelSelection, messages: RequestMessage[], purpose?: 'compaction', sessionId?: GenerateOptions['sessionId'], observe?: (chunk: StreamChunk) => void) => {
    const assembler = new BlockAssembler()
    for await (const chunk of prepared.stream({
      ...config, messages, ...purpose === undefined ? {} : { purpose }, ...sessionId === undefined ? {} : { sessionId },
    })) {
      assembler.push(chunk)
      observe?.(chunk)
    }
    return assembler.message({
      provider: OPENAI_CODEX_PROVIDER, model: config.model,
      ...assembler.replayState === undefined ? {} : { replayState: assembler.replayState },
    })
  }
}

function configurationUpdate(effort: string) {
  return { type: 'configuration_update', reasoning: { effort } }
}

it('streams adjacent summaries without outer bold and replays each raw encrypted item in order', async () => {
  const reasoningItem = (id: string, text: string) => ({
    type: 'reasoning', id, encrypted_content: `encrypted-${id}`,
    summary: text ? [{ type: 'summary_text', text }] : [],
  })
  const first = reasoningItem('rs_first', '**First summary**')
  const second = reasoningItem('rs_second', 'Second summary')
  const empty = reasoningItem('rs_empty', '')
  const last = reasoningItem('rs_last', '**After commentary**\n\n**Keep** this **emphasis**')
  const commentary = {
    type: 'message', id: 'msg_note', role: 'assistant', status: 'completed', phase: 'commentary',
    content: [{ type: 'output_text', text: 'Progress', annotations: [] }],
  }
  const added = (output_index: number, item: object) => ({ type: 'response.output_item.added', output_index, item })
  const done = (output_index: number, item: object) => ({ type: 'response.output_item.done', output_index, item })
  const delta = (output_index: number, delta: string) => ({ type: 'response.reasoning_summary_text.delta', output_index, delta })
  const events = [
    { type: 'response.created', response: { id: 'resp_grouped' } },
    added(0, first), delta(0, '*'), delta(0, '*First'), added(1, second), delta(1, 'Second summary'),
    delta(0, ' summary**'), done(0, first), done(1, second), added(2, empty), done(2, empty),
    added(3, commentary), done(3, commentary), added(4, last),
    delta(4, '**After commentary**\n\n'), delta(4, '**Keep** this **emphasis**'), done(4, last),
    { type: 'response.completed', response: { id: 'resp_grouped', status: 'completed', output: [first, second, empty, commentary, last] } },
  ]
  const bodies: Record<string, unknown>[] = []
  const stream = await adapterFixture(async (_url, init) => {
    bodies.push(requestBody(init))
    return bodies.length === 1 ? new Response(events.map(event => `data: ${JSON.stringify(event)}\n\n`).join(''), {
      headers: { 'content-type': 'text/event-stream' },
    }) : response()
  })
  const chunks: StreamChunk[] = []
  const prompt = user('request')
  const message = await stream(selection('high'), [prompt], undefined, undefined, chunk => chunks.push(chunk))
  expect(chunks.filter(chunk => chunk.type === 'reasoning-delta')).toEqual([
    { type: 'reasoning-delta', index: 0, text: 'First summary\nSecond summary' },
    { type: 'reasoning-delta', index: 4, text: 'After commentary' },
    { type: 'reasoning-delta', index: 4, text: '\n\n**Keep** this **emphasis**' },
  ])
  expect(message.content).toEqual([
    { type: 'reasoning', text: 'First summary\nSecond summary' },
    { type: 'text', text: 'Progress' },
    { type: 'reasoning', text: 'After commentary\n\n**Keep** this **emphasis**' },
  ])
  const saved = JSON.parse(JSON.stringify(message)) as typeof message
  await stream(selection('high'), [prompt, saved, user('continue')])
  const input = bodies[1]?.['input'] as { type?: string }[]
  expect(input.filter(item => item.type === 'reasoning')).toEqual([first, second, empty, last])
  expect(input.map(item => item.type)).toEqual([undefined, 'reasoning', 'reasoning', 'reasoning', 'message', 'reasoning', undefined])
})

it('forwards all five verified Astra levels including max through DSH and isolates native media from replay', async () => {
  const [astra] = parseOpenAICodexModels({ models: [{
    slug: 'gpt-6.3-astra', visibility: 'list', use_responses_lite: true,
    input_modalities: ['text', 'image', 'audio'], supported_reasoning_levels: [{ effort: 'persistent' }],
  }] })
  if (!astra) throw new Error('Missing Astra fixture')
  const bodies: Record<string, unknown>[] = []
  const ctx = new Context()
  contexts.push(ctx)
  const home = await mkdtemp(join(tmpdir(), 'media-history-'))
  directories.push(home)
  await ctx.plugin(LocalAttachmentStore, { dshHome: home })
  const library = new MediaLibrary(() => ctx.attachments, home)
  const callId = ToolCallId('call_123|fc_123')
  const session = 'media-session' as NonNullable<GenerateOptions['sessionId']>
  const ref = await library.savePage(session, callId, {
    summary: 'recording', parts: [{ mime: 'audio/ogg', data: Buffer.from('abc') }],
  }, new AbortController().signal)
  const resumed = new MediaLibrary(() => ctx.attachments, home)
  const stream = await adapterFixture(async (_url, init) => {
    bodies.push(requestBody(init))
    return response()
  }, false, astra, undefined, resumed)
  const levels = ['low', 'medium', 'high', 'xhigh', 'max']
  for (const effort of levels) await stream(selection(effort, astra.id), [user('ok')])
  expect(bodies.map(body => (body.reasoning as { effort: string }).effort)).toEqual(levels)
  const route = selection('max', astra.id)
  const messages = [
    user('listen'),
    createAssistantMessage({ content: [{ type: 'tool-call', id: callId, name: 'run_code', arguments: '{}' }],
      source: { provider: OPENAI_CODEX_PROVIDER, model: astra.id } }),
    createToolResultMessage({ callId, content: [{ type: 'text', text: ref }], isError: false }),
  ]
  await stream(route, messages, undefined, session)
  expect(JSON.stringify(bodies.at(-1)?.input)).toContain('data:audio/ogg;base64,YWJj')
  await stream(route, [user(ref)], undefined, session)
  expect(JSON.stringify(bodies.at(-1)?.input)).not.toContain('input_audio')
  await stream(route, messages, undefined, 'other' as typeof session)
  expect(JSON.stringify(bodies.at(-1)?.input)).not.toContain('input_audio')
  const compact = await adapterFixture(async (_url, init) => {
    bodies.push(requestBody(init))
    return response(true)
  }, true, astra, undefined, resumed)
  const checkpoint = await compact(route, [...messages, user('summarize')], 'compaction', session)
  expect(JSON.stringify(bodies.at(-1)?.input)).toContain('input_audio')
  expect(JSON.stringify(checkpoint)).not.toContain('YWJj')
})

describe('Codex reasoning effort changes', () => {
  it.each(['text', 'native', 'fallback'] as const)('uses the current session effort for %s compaction, including an unused selection', async mode => {
    const sessionId = 'session-compact-effort' as NonNullable<GenerateOptions['sessionId']>
    const otherId = 'session-other-effort' as typeof sessionId
    const config = {
      lastUsed: selection('medium'),
      pending: null as ModelSelection | null,
    }
    const session = {
      append(_type: 'model/selection', next: ModelSelection) { config.pending = next },
    } as unknown as Session
    const agentModel = new AgentModel(() => config, session, {})
    const bodies: Record<string, unknown>[] = []
    const read = vi.fn((id: typeof sessionId) => id === sessionId ? agentModel.current() : undefined)
    const stream = await adapterFixture(async (_url, init) => {
      const body = requestBody(init)
      bodies.push(body)
      const native = (body['input'] as { type?: string }[]).some(item => item.type === 'compaction_trigger')
      if (native && mode === 'fallback') return new Response('unsupported', { status: 400 })
      return response(native)
    }, mode !== 'text', model, read)
    const messages = [user('before compaction'), user('summarize')]
    const check = async (incoming: ModelSelection, effort: string | undefined, id = sessionId) => {
      const before = bodies.length
      await stream(incoming, messages, 'compaction', id)
      const sent = bodies.slice(before)
      expect(sent).toHaveLength(mode === 'fallback' ? 2 : 1)
      for (const body of sent) {
        expect((body['reasoning'] as { effort?: string } | undefined)?.effort).toBe(effort)
      }
    }
    await check(selection(), 'medium')
    config.lastUsed = selection('high')
    await check(selection('low'), 'high')
    agentModel.select(selection('medium'))
    expect(config.lastUsed.reasoningEffort).toBe('high')
    await check(selection('low'), 'medium')
    agentModel.select(selection())
    await check(selection('low'), 'high')
    await check(selection('low'), 'low', otherId)
    expect(read.mock.calls).toEqual([[sessionId], [sessionId], [sessionId], [sessionId], [otherId]])
  })

  it('distinguishes the directory default, explicit Off, and a custom effort on the wire', async () => {
    const [discovered] = parseOpenAICodexModels({ models: [{
      slug: 'gpt-6.3-terra', visibility: 'list', use_responses_lite: true, default_reasoning_level: 'low',
      supported_reasoning_levels: [{ effort: 'none' }, { effort: 'low' }, { effort: 'ultra' }],
    }] })
    if (discovered === undefined) throw new Error('Missing test model')
    const bodies: Record<string, unknown>[] = []
    const stream = await adapterFixture(async (_url, init) => {
      const body = requestBody(init)
      bodies.push(body)
      return response((body['input'] as { type?: string }[]).some(item => item.type === 'compaction_trigger'))
    }, true, discovered)
    for (const effort of [undefined, 'off', 'ultra']) {
      await stream(selection(effort, discovered.id), [user('request')])
    }
    await stream(selection('off', discovered.id), [user('summarize')], 'compaction')
    expect(bodies.map(body => body['reasoning'])).toEqual([
      { context: 'all_turns', effort: 'low', summary: 'auto' },
      { context: 'all_turns', effort: 'none' },
      { context: 'all_turns', effort: 'ultra', summary: 'auto' },
      { context: 'all_turns', effort: 'none' },
    ])
  })

  it('preserves the streaming step and applies the new DSH selection on a later step', async () => {
    const started = Promise.withResolvers<void>()
    const reply = Promise.withResolvers<Response>()
    const bodies: Record<string, unknown>[] = []
    const fetch = vi.fn<typeof globalThis.fetch>().mockImplementation(async (_url, init) => {
      bodies.push(requestBody(init))
      if (bodies.length !== 1) return response()
      started.resolve()
      return reply.promise
    })
    const stream = await adapterFixture(fetch)
    const previous = selection('low')
    const next = selection('high')
    const history = [user('first step')]
    const step = reasoningStep(previous)
    const pending = stream(step.current(), history)
    await started.promise
    step.select(next)
    expect(bodies[0]).toMatchObject({ reasoning: { effort: 'low' } })
    expect(bodies[0]?.['input']).not.toContainEqual(configurationUpdate('high'))
    reply.resolve(response())
    await pending

    const admitted = await step.admit(step.current(), [user('steer before the next step')])
    expect(admitted).toHaveLength(2)
    expect(admitted[1]?.source).toMatchObject({ form: 'snapshot', sections: expect.any(Array) })
    await stream(next, [...history, ...admitted])
    expect(bodies[1]).toMatchObject({
      reasoning: { effort: 'low' },
      input: [
        { role: 'user', content: [{ type: 'input_text', text: 'first step' }] },
        { role: 'user', content: [{ type: 'input_text', text: 'steer before the next step' }] },
        configurationUpdate('high'),
      ],
    })
    expect(JSON.stringify(bodies[1])).not.toContain('[Codex reasoning effort')
  })

  it('replays an explicit effort and a return to the DSH default without duplicate markers', async () => {
    const bodies: Record<string, unknown>[] = []
    const stream = await adapterFixture(async (_url, init) => { bodies.push(requestBody(init)); return response() })
    const step = reasoningStep(selection('low'))
    const explicit = selection('high')
    const history = await step.admit(explicit, [user('first')])
    step.record(explicit, history)
    const toDefault = await step.admit(selection(), [], 3)
    expect(toDefault).toHaveLength(1)
    expect(step.resolveCallConfig).toHaveBeenCalledWith(selection(), expect.any(AbortSignal))
    const defaulted = selection('medium')
    step.record(defaulted, [...history, ...toDefault])
    expect(await step.admit(selection(), [], 4)).toEqual([])

    const lookalike = '[Codex reasoning effort → max (00000000-0000-0000-0000-000000000000)]'
    await stream(defaulted, [...history, ...toDefault, user(lookalike)])
    expect(bodies[0]).toMatchObject({ reasoning: { effort: 'low' } })
    expect(bodies[0]?.['input']).toMatchObject([
      { role: 'user', content: [{ type: 'input_text', text: 'first' }] },
      configurationUpdate('high'), configurationUpdate('medium'),
      { role: 'user', content: [{ type: 'input_text', text: lookalike }] },
    ])
  })

  it('keeps overlapping reasoning streams isolated', async () => {
    const runtime = new OpenAICodexReasoningUpdates()
    const high = await reasoningStep(selection('low')).admit(selection('high'), [])
    const max = await reasoningStep(selection('medium')).admit(selection('max'), [])
    const entered = Promise.withResolvers<void>()
    const release = Promise.withResolvers<void>()
    let first: Record<string, unknown> | undefined
    let second: Record<string, unknown> | undefined
    function request(config: ModelSelection, messages: RequestMessage[]): GenerateOptions<string> {
      return { ...config, messages }
    }
    function payload(options: GenerateOptions<string>) {
      return {
        reasoning: { effort: options.reasoningEffort },
        input: options.messages.map(message => ({
          role: message.role,
          content: message.content.flatMap(block => block.type === 'text' ? [{ type: 'input_text', text: block.text }] : []),
        })),
      }
    }
    const slow = runtime.stream(request(selection('high'), high), true, async function* (options) {
      entered.resolve()
      await release.promise
      first = runtime.transformPayload(payload(options))
    })
    const pending = slow[Symbol.asyncIterator]().next()
    await entered.promise
    try {
      const fast = runtime.stream(request(selection('max'), max), true, async function* (options) {
        second = runtime.transformPayload(payload(options))
      })
      await fast[Symbol.asyncIterator]().next()
    } finally {
      release.resolve()
    }
    await pending
    expect(first).toEqual({ reasoning: { effort: 'low' }, input: [configurationUpdate('high')] })
    expect(second).toEqual({ reasoning: { effort: 'medium' }, input: [configurationUpdate('max')] })
  })

  it('drops the literal reasoning marker when replaying a native compaction checkpoint', async () => {
    const bodies: Record<string, unknown>[] = []
    const stream = await adapterFixture(async (_url, init) => {
      const body = requestBody(init)
      bodies.push(body)
      const input = body['input'] as { type?: string }[]
      return response(input.some(item => item.type === 'compaction_trigger'))
    }, true)
    const next = selection('high')
    const history = await reasoningStep(selection('low')).admit(next, [user('before compaction')])
    const compact = await stream(next, [...history, user('summarize')], 'compaction')
    const checkpointText = compact.content[0]
    if (checkpointText?.type !== 'text') throw new Error('Expected a native checkpoint')
    await stream(next, [user(checkpointText.text), user('after compaction')])
    expect(bodies).toHaveLength(2)
    expect(bodies[0]?.['input']).toContainEqual(configurationUpdate('high'))
    expect(bodies[1]).toMatchObject({ reasoning: { effort: 'high' } })
    expect(bodies[1]?.['input']).toContainEqual({ type: 'compaction', encrypted_content: 'checkpoint' })
    expect(JSON.stringify(bodies[1])).not.toContain('[Codex reasoning effort')
  })
})
