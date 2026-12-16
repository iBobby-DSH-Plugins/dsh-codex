import { mkdtemp, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Context } from '@deepseek-ai/cordis'
import AgentRegistry from '@deepseek-ai/dsh-agent'
import type { Agent } from '@deepseek-ai/dsh-agent'
import LlmRuntime from '@deepseek-ai/dsh-llm'
import { bindScopeParent, createScope } from '@deepseek-ai/dsh-scope'
import SessionStore from '@deepseek-ai/dsh-session-store'
import { MemorySessionDataService, createLiveSession } from '@deepseek-ai/dsh-agent-loop-testkit'
import { brandString } from '@deepseek-ai/dsh-brand'
import type { SessionId } from '@deepseek-ai/dsh-session'
import SessionProjectionRegistry from '@deepseek-ai/dsh-session-projection'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import * as NativeToolRegistry from '@deepseek-ai/dsh-tool-registry-native'
import ToolRuntime, { defineTool } from '@deepseek-ai/dsh-tools'
import WebRuntime from '@deepseek-ai/dsh-web'
import { expect, it, vi } from 'vitest'
import * as Codex from '../src/index.ts'
import { OPENAI_CODEX_SEARCH_URL } from '../src/search.ts'
import {
  OPENAI_CODEX_EXTERNAL_REFRESH_MESSAGE,
  OpenAICodexExternalRefreshError,
  openAICodexAuthPath,
} from '../src/store.ts'

function accessToken(accountId: string, expiresInSeconds = 3_600): string {
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')
  return `${encode({ alg: 'none' })}.${encode({
    exp: Math.floor(Date.now() / 1_000) + expiresInSeconds,
    'https://api.openai.com/auth': { chatgpt_account_id: accountId },
  })}.signature`
}

async function writeCredentialDocument(expires: number): Promise<void> {
  await writeFile(openAICodexAuthPath(), JSON.stringify({
    version: 1,
    credential: {
      type: 'oauth',
      access: accessToken('test-account'),
      expires,
      accountId: 'test-account',
    },
  }), { mode: 0o600 })
}

it('external search combination stays local, accepts a later-written credential, and rejects expiry', async () => {
  const dshHome = await mkdtemp(join(await realpath(tmpdir()), 'dsh-codex-external-search-'))
  const ctx = new Context()
  const signal = new AbortController().signal
  try {
    vi.stubEnv('DSH_HOME', dshHome)
    const fetchMock = vi.fn<typeof globalThis.fetch>(async input => {
      if (String(input) === OPENAI_CODEX_SEARCH_URL) {
        return Response.json({ output: 'Search answer', results: [] })
      }
      throw new Error(`unexpected network request: ${String(input)}`) 
    })
    vi.stubGlobal('fetch', fetchMock)
    await ctx.plugin(SystemPrompt)
    await ctx.plugin(ToolRuntime)
    await ctx.plugin(NativeToolRegistry)
    await ctx.plugin(SessionStore)
    await ctx.plugin(MemorySessionDataService)
    await ctx.plugin(SessionProjectionRegistry)
    await ctx.plugin(AgentRegistry)
    await ctx.plugin(LlmRuntime)
    await ctx.plugin(WebRuntime)
    let owner!: Context
    await ctx.plugin(Object.assign((inner: Context) => { owner = inner }, { inject: ['tools'] }))
    const session = await createLiveSession(ctx, { id: brandString<SessionId>(crypto.randomUUID()) })
    const preset = {}
    const presetCtx = createScope(owner, preset).ctx
    for (const name of ['web_search', 'web_fetch']) {
      presetCtx.tools.register(defineTool({
        name,
        description: name,
        parameters: {},
        output: { schema: { type: 'string' }, render: (_args: unknown, value: string) => [{ type: 'text', text: value }] },
        async execute() { return name },
      }))
    }
    const subject = { id: session.id, session, status: 'idle' }
    const agent = Object.assign(subject, { ctx: createScope(owner, subject).ctx }) as unknown as Agent
    bindScopeParent(agent, preset)
    ctx.effect(() => ctx.agents.enter(agent))
    await ctx.agents.announce(agent, 'startup')
    await ctx.plugin(Codex, { credentialRefresh: 'external', searchPolicy: 'external' })
    ctx.openAICodex.refreshSettings({ useCodexSearch: true })
    expect(ctx.openAICodex.searchEnabled()).toBe(true)
    expect(await ctx.openAICodex.searchReady(signal)).toBe(false)
    expect(fetchMock).not.toHaveBeenCalled()

    await writeCredentialDocument(Date.now() + 3_600_000)
    expect(await ctx.openAICodex.searchReady(signal)).toBe(true)
    expect(fetchMock).not.toHaveBeenCalled()
    const definition = ctx.tools.get('web_run')
    if (definition === undefined) throw new Error('web_run definition was not exposed')
    session.append('turn/start', { turn: 1 })
    const execution = {
      agent,
      signal,
      deferContext() {},
      concludeTurn() {},
    } as unknown as Parameters<typeof definition.execute>[1]
    const result = await definition.execute({ weather: [{ location: 'Edmonton' }] }, execution)
    expect(result).toEqual({ output: 'Search answer', results: [] })
    expect(fetchMock).toHaveBeenCalledOnce()
    expect(fetchMock.mock.calls[0]?.[0]).toBe(OPENAI_CODEX_SEARCH_URL)

    await writeCredentialDocument(Date.now() - 1_000)
    expect(await ctx.openAICodex.searchReady(signal)).toBe(false)
    const failure = await definition.execute({ weather: [{ location: 'Edmonton' }] }, execution)
      .catch((reason: unknown) => reason)
    expect(failure).toBeInstanceOf(OpenAICodexExternalRefreshError)
    expect((failure as Error).message).toBe(OPENAI_CODEX_EXTERNAL_REFRESH_MESSAGE)
    expect(fetchMock).toHaveBeenCalledOnce()
  } finally {
    await ctx.fiber.dispose()
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    await rm(dshHome, { recursive: true, force: true })
  }
})
