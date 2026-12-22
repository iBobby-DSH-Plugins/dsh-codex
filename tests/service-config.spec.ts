// Modified by iBobby from Yan-Zero/dsh-codex (Apache-2.0). See docs/THIRD_PARTY_NOTICES.md.
import { describe, expect, it, vi } from 'vitest'
import { Config } from '../src/index.ts'
import { OpenAICodexService } from '../src/service.ts'
import { openAICodexAuthPath } from '../src/store.ts'
import type { WebRunReadiness } from '../src/web-run-readiness.ts'
import { resolve } from 'node:path'

const preferences = {
  shareImagegenWithOtherModels: true,
  imageGenerationModel: 'gpt-image-2' as const,
  reasoningSummary: 'auto' as const,
  useNativeCompaction: false,
  contextWindow: null,
  fastModeDefault: false,
  proxyMode: 'off' as const,
  proxyUrl: '',
  modelCatalog: [],
}

describe('credentialFile configuration seam', () => {
  it('passes the explicit credential filename into the shared service store', () => {
    const filename = resolve('fixture-auth.json')
    const config = new Config({ credentialFile: filename })
    const service = new OpenAICodexService({ ...preferences, credentialFile: filename })
    expect(config.credentialFile).toBe(filename)
    expect(service.credentials.filename).toBe(filename)
  })

  it('retains the DSH_HOME-derived filename when credentialFile is absent', () => {
    const config = new Config()
    const service = new OpenAICodexService(preferences)
    expect(config.credentialFile).toBeUndefined()
    expect(service.credentials.filename).toBe(openAICodexAuthPath())
  })

  it('parses external refresh and search policy values and applies refresh mode to the service store', async () => {
    expect(new Config().credentialRefresh).toBeUndefined()
    expect(new Config().searchPolicy).toBeUndefined()
    const config = new Config({ credentialRefresh: 'external', searchPolicy: 'external' })
    expect(config.credentialRefresh).toBe('external')
    expect(config.searchPolicy).toBe('external')
    const filename = resolve('fixture-auth.json')
    const service = new OpenAICodexService({
      ...preferences,
      credentialFile: filename,
      credentialRefresh: 'external',
    })
    try {
      expect(service.credentials.credentialRefresh).toBe('external')
      expect(service.credentials.filename).toBe(filename)
    } finally {
      await service.dispose()
    }
  })

  it('defaults imagegenOutput to workspace and accepts attachment mode', () => {
    expect(new Config().imagegenOutput).toBe('workspace')
    expect(new Config({ imagegenOutput: 'attachment' }).imagegenOutput).toBe('attachment')
  })
})

describe('Codex search preference', () => {
  it('defaults off and applies live configuration updates without replacing the service', async () => {
    const service = new OpenAICodexService(preferences)
    try {
      expect(service.searchPreferences()).toEqual({ useCodexSearch: false })
      service.refreshSettings({ useCodexSearch: true })
      expect(service.searchPreferences()).toEqual({ useCodexSearch: true })
      service.refreshSettings({ useCodexSearch: false })
      expect(service.searchPreferences()).toEqual({ useCodexSearch: false })
    } finally {
      await service.dispose()
    }
  })

  it('exposes search readiness and current enablement for host selection', async () => {
    const check = vi.fn(async () => true)
    const service = new OpenAICodexService({
      ...preferences,
      useCodexSearch: true,
      searchReadiness: { check } as unknown as WebRunReadiness,
    })
    try {
      expect(service.searchEnabled()).toBe(true)
      service.refreshSettings({ useCodexSearch: false })
      expect(service.searchEnabled()).toBe(false)
      const controller = new AbortController()
      await expect(service.searchReady()).resolves.toBe(true)
      expect(check).toHaveBeenNthCalledWith(1, expect.any(AbortSignal))
      await expect(service.searchReady(controller.signal)).resolves.toBe(true)
      expect(check).toHaveBeenNthCalledWith(2, controller.signal)
    } finally {
      await service.dispose()
    }
  })
})
