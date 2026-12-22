// Modified by iBobby from Yan-Zero/dsh-codex (Apache-2.0). See docs/THIRD_PARTY_NOTICES.md.
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import Include from '@deepseek-ai/cordis-plugin-include'
import Loader from '@deepseek-ai/cordis-plugin-loader'
import LlmRuntime from '@deepseek-ai/dsh-llm'
import WebRuntime from '@deepseek-ai/dsh-web'
import * as OpenAICodex from '../src/index.ts'
import { remoteModelReply } from './remote-model-fixture.ts'

let root: string | undefined
let context: Context | undefined

afterEach(async () => {
  await context?.fiber.dispose()
  context = undefined
  if (root !== undefined) await rm(root, { recursive: true, force: true })
  root = undefined
  vi.unstubAllGlobals()
})

describe('OpenAI Codex real composition', () => {
  it('loads through the Loader, exposes the catalog, and unregisters on disposal', async () => {
    root = await mkdtemp(join(tmpdir(), 'dsh-openai-codex-loader-'))
    const credentials = new OpenAICodex.OpenAICodexCredentialStore(join(root, 'auth.json'))
    await credentials.modify(OpenAICodex.OPENAI_CODEX_PROVIDER, async () => ({
      type: 'oauth', accountId: 'test-account', access: 'test-access',
      refresh: 'test-refresh', expires: Date.now() + 3_600_000,
    }))
    vi.stubGlobal('fetch', async (input: URL | Request | string) => {
      const reply = remoteModelReply(input)
      if (reply === undefined) throw new Error(`Unexpected catalog request: ${input}`)
      if (String(input).includes('/backend-api/codex/models')) {
        const { models } = await reply.json() as { models: unknown[] }
        return Response.json({
          models: [...models, ...['gpt-6-luna', 'daybreak-preview'].map(slug => ({ slug, visibility: 'list' }))],
        })
      }
      return reply
    })
    const configPath = join(root, 'cordis.yml')
    await writeFile(configPath, [
      '- id: llm',
      "  name: 'test-llm-service'",
      '- id: web',
      "  name: 'test-web-service'",
      '- id: llm-openai-codex',
      '  name: dsh-codex',
      '  config:',
      `    credentialFile: ${JSON.stringify(credentials.filename)}`,
      // Older installations can still have these keys in their plugin config.
      '    automaticModelFallback: true',
      '    modifyReadImage: true',
      '    useWebSocketContextReuse: false',
      '    modelContextWindows:',
      '      gpt-5.6-luna: 512000',
      '    models:',
      '      - gpt-5.6-luna',
      '      - gpt-5.6-terra',
      '',
    ].join('\n'))

    const ctx = new Context()
    context = ctx
    ctx.baseUrl = pathToFileURL(root).href + '/'
    await ctx.plugin(Loader)
    ctx.loader.builtins.include = Include
    const modules = new Map<string, unknown>([
      ['test-llm-service', LlmRuntime],
      ['test-web-service', WebRuntime],
      ['dsh-codex', OpenAICodex],
    ])
    ctx.loader.internal = {
      version: 'v2',
      async import(specifier: string) {
        if (!modules.has(specifier)) throw new Error(`unexpected Loader import: ${specifier}`)
        return modules.get(specifier)
      },
    } as unknown as NonNullable<typeof ctx.loader.internal>
    await ctx.loader.create({
      name: 'cordis:include',
      config: { path: pathToFileURL(configPath).href },
    })
    await ctx.loader.await()

    expect(ctx.llm.listProviders()).toEqual([{ id: 'openai-codex', name: 'OpenAI Codex' }])
    const models = await ctx.llm.listModels('openai-codex')
    expect(models.map(model => model.id)).toEqual(['gpt-5.6-terra', 'gpt-5.6-luna'])
    await expect(ctx.llm.resolveModelInfo('openai-codex', 'gpt-5.6-luna')).resolves.toMatchObject({
      context: { contextWindow: 512_000 },
    })

    const entry = [...ctx.loader.entries()].find(candidate => candidate.options.name === 'dsh-codex')
    if (entry === undefined) throw new Error('OpenAI Codex Loader entry missing')
    const fiber = entry.fiber
    if (fiber === undefined) throw new Error('OpenAI Codex plugin fiber missing')
    const config = entry.options.config as OpenAICodex.Config
    await entry.update({ config: { ...config, automaticModelSelection: true } })
    expect(entry.fiber).toBe(fiber)
    expect(ctx.openAICodex.modelCatalogSettings().automaticModelSelection).toBe(true)
    const automatic = await ctx.llm.listModels('openai-codex')
    expect(automatic.map(model => model.id)).toEqual(['gpt-6-luna', 'gpt-5.6-sol', 'gpt-5.6-terra', 'daybreak-preview'])
    await expect(ctx.llm.resolveModelInfo('openai-codex', 'gpt-5.6-luna')).resolves.toMatchObject({
      context: { contextWindow: 512_000 },
    })
    await entry.update({ config: { ...config, automaticModelSelection: false } })
    expect((await ctx.llm.listModels('openai-codex')).map(model => model.id)).toEqual(models.map(model => model.id))
    await fiber.dispose()
    expect(ctx.llm.listProviders()).toEqual([])
  })
})
