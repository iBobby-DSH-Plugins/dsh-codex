import { mkdtemp, readFile, realpath, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createModels } from '@earendil-works/pi-ai'
import type { OAuthCredential } from '@earendil-works/pi-ai'
import {
  OPENAI_CODEX_EXTERNAL_REFRESH_MESSAGE,
  OPENAI_CODEX_EXTERNAL_REFRESH_READ_ONLY_MESSAGE,
  OPENAI_CODEX_PROVIDER,
  OpenAICodexCredentialStore,
  isOpenAICodexExternalRefreshError,
  openAICodexAuthPath,
  openAICodexProviderCredentialStore,
} from '../src/store.ts'
import { openaiCodexProvider } from '../src/oauth-provider.ts'
import { openAICodexAuthStatus } from '../src/auth.ts'
import { refreshOpenAICodexCredential } from '../src/index.ts'

const directories: string[] = []

afterEach(async () => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
  for (const directory of directories.splice(0)) {
    await rm(directory, { recursive: true, force: true })
  }
})

function jwt(account = 'account-1', seconds = 3_600, extra: Record<string, unknown> = {}): string {
  const payload = Buffer.from(JSON.stringify({
    exp: Math.floor(Date.now() / 1_000) + seconds,
    'https://api.openai.com/auth': { chatgpt_account_id: account },
    ...extra,
  })).toString('base64url')
  return `header.${payload}.signature`
}

function credential(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    type: 'oauth',
    access: jwt(),
    refresh: 'refresh-secret',
    expires: Date.now() + 3_600_000,
    accountId: 'account-1',
    ...overrides,
  }
}

async function tempDirectory(): Promise<string> {
  const directory = await mkdtemp(join(await realpath(tmpdir()), 'dsh-codex-external-'))
  directories.push(directory)
  return directory
}

async function writeDocument(filename: string, value: Record<string, unknown>, extra: Record<string, unknown> = {}): Promise<void> {
  await writeFile(filename, JSON.stringify({ version: 1, credential: value, ...extra }), { mode: 0o600 })
}

describe('external credential refresh mode', () => {
  it('accepts a missing or empty refresh token only in external mode', async () => {
    const directory = await tempDirectory()
    const filename = join(directory, 'auth.json')
    const { refresh: _refresh, ...missing } = credential()
    await writeDocument(filename, missing)

    const external = new OpenAICodexCredentialStore(filename, { credentialRefresh: 'external' })
    await expect(external.read(OPENAI_CODEX_PROVIDER)).resolves.toMatchObject({
      access: missing['access'],
      refresh: '',
      accountId: 'account-1',
    })
    const normal = new OpenAICodexCredentialStore(filename)
    await expect(normal.read(OPENAI_CODEX_PROVIDER)).rejects.toThrow(/refresh/)

    await writeDocument(filename, { ...missing, refresh: '' })
    await expect(external.read(OPENAI_CODEX_PROVIDER)).resolves.toMatchObject({ refresh: '' })
    await expect(normal.read(OPENAI_CODEX_PROVIDER)).rejects.toThrow(/refresh/)

    vi.stubEnv('DSH_HOME', directory)
    const defaultFilename = openAICodexAuthPath()
    await writeDocument(defaultFilename, missing)
    const defaultExternal = new OpenAICodexCredentialStore(undefined, { credentialRefresh: 'external' })
    await expect(defaultExternal.read(OPENAI_CODEX_PROVIDER)).resolves.toMatchObject({ access: missing['access'] })
    const defaultNormal = new OpenAICodexCredentialStore()
    await expect(defaultNormal.read(OPENAI_CODEX_PROVIDER)).rejects.toThrow(/refresh/)
  })

  it('re-reads the file once on an expired token, then uses the external access token without refreshing', async () => {
    const directory = await tempDirectory()
    const filename = join(directory, 'auth.json')
    const { refresh: _refresh, ...expired } = credential({
      access: jwt('account-1', -3_600),
      expires: Date.now() - 1_000,
    })
    await writeDocument(filename, expired)
    const store = new OpenAICodexCredentialStore(filename, { credentialRefresh: 'external' })
    const requestFetch = vi.fn<typeof globalThis.fetch>()
    const models = createModels({ credentials: openAICodexProviderCredentialStore(store) })
    models.setProvider(openaiCodexProvider(requestFetch))

    const freshAccess = jwt('account-1', 7_200)
    const fresh = { ...expired, access: freshAccess, expires: Date.now() + 7_200_000 }
    let reads = 0
    const read = store.read.bind(store)
    vi.spyOn(store, 'read').mockImplementation(async providerId => {
      const current = await read(providerId)
      reads++
      if (reads === 1) {
        await writeFile(filename, JSON.stringify({ version: 1, credential: fresh }), { mode: 0o600 })
      }
      return current
    })

    const auth = await models.getAuth(OPENAI_CODEX_PROVIDER)
    expect(auth?.auth.apiKey).toBe(freshAccess)
    expect(reads).toBe(2)
    expect(requestFetch).not.toHaveBeenCalled()
    expect(JSON.parse(await readFile(filename, 'utf8'))).toMatchObject({ credential: { access: freshAccess } })
  })

  it('fails provider auth with a recognizable message after one re-read and never calls refresh', async () => {
    const directory = await tempDirectory()
    const filename = join(directory, 'auth.json')
    const { refresh: _refresh, ...expired } = credential({
      access: jwt('account-1', -3_600),
      expires: Date.now() - 1_000,
    })
    await writeDocument(filename, expired)
    const original = await readFile(filename, 'utf8')
    const store = new OpenAICodexCredentialStore(filename, { credentialRefresh: 'external' })
    const requestFetch = vi.fn<typeof globalThis.fetch>()
    const models = createModels({ credentials: openAICodexProviderCredentialStore(store) })
    models.setProvider(openaiCodexProvider(requestFetch))
    let reads = 0
    const read = store.read.bind(store)
    vi.spyOn(store, 'read').mockImplementation(async providerId => {
      reads++
      return await read(providerId)
    })

    const error = await models.getAuth(OPENAI_CODEX_PROVIDER).catch((reason: unknown) => reason)
    expect(error).toBeInstanceOf(Error)
    expect(isOpenAICodexExternalRefreshError(error)).toBe(true)
    expect((error as Error).message).toContain(OPENAI_CODEX_EXTERNAL_REFRESH_MESSAGE)
    expect(reads).toBe(2)
    expect(requestFetch).not.toHaveBeenCalled()
    expect(await readFile(filename, 'utf8')).toBe(original)
    expect(await openAICodexAuthStatus(store)).toMatchObject({ authenticated: true })

    const missingFilename = join(directory, 'missing.json')
    const missingStore = new OpenAICodexCredentialStore(missingFilename, { credentialRefresh: 'external' })
    const missingModels = createModels({ credentials: openAICodexProviderCredentialStore(missingStore) })
    missingModels.setProvider(openaiCodexProvider(requestFetch))
    const missing = await missingModels.getAuth(OPENAI_CODEX_PROVIDER).catch((reason: unknown) => reason)
    expect(isOpenAICodexExternalRefreshError(missing)).toBe(true)
    expect((missing as Error).message).toContain(OPENAI_CODEX_EXTERNAL_REFRESH_MESSAGE)
    expect(requestFetch).not.toHaveBeenCalled()
    await expect(stat(missingFilename)).rejects.toMatchObject({ code: 'ENOENT' })
  })

  it('uses a still-valid access token without refreshing inside pi-ai refresh window', async () => {
    const directory = await tempDirectory()
    const filename = join(directory, 'auth.json')
    const access = jwt('account-1', 60)
    await writeDocument(filename, credential({ access, expires: Date.now() + 60_000 }))
    const before = await readFile(filename, 'utf8')
    const store = new OpenAICodexCredentialStore(filename, { credentialRefresh: 'external' })
    const requestFetch = vi.fn<typeof globalThis.fetch>()
    const models = createModels({ credentials: openAICodexProviderCredentialStore(store) })
    models.setProvider(openaiCodexProvider(requestFetch))
    expect((await models.getAuth(OPENAI_CODEX_PROVIDER))?.auth.apiKey).toBe(access)
    expect(requestFetch).not.toHaveBeenCalled()
    expect(await readFile(filename, 'utf8')).toBe(before)
  })

  it('never writes credentials, deletes the login, or stores an image key in external mode', async () => {
    const directory = await tempDirectory()
    const filename = join(directory, 'auth.json')
    await writeDocument(filename, credential())
    const before = await readFile(filename, 'utf8')
    const store = new OpenAICodexCredentialStore(filename, { credentialRefresh: 'external' })
    let callbackCalled = false
    const current = await store.modify(OPENAI_CODEX_PROVIDER, async () => {
      callbackCalled = true
      return credential({ access: 'replacement' }) as unknown as OAuthCredential
    })
    expect(callbackCalled).toBe(false)
    expect(current).toMatchObject({ access: JSON.parse(before).credential.access })
    expect(await readFile(filename, 'utf8')).toBe(before)
    await expect(store.delete(OPENAI_CODEX_PROVIDER)).rejects.toThrow(OPENAI_CODEX_EXTERNAL_REFRESH_READ_ONLY_MESSAGE)
    await expect(store.saveImageApiKey('sk-test-image-123456')).rejects.toThrow(OPENAI_CODEX_EXTERNAL_REFRESH_READ_ONLY_MESSAGE)
    expect(await readFile(filename, 'utf8')).toBe(before)
  })

  it('refreshes once, persists the rotated credential, and returns only expiry and account metadata', async () => {
    const directory = await tempDirectory()
    const filename = join(directory, 'auth.json')
    const old = credential({
      access: jwt('account-1', 60),
      refresh: 'old-refresh-secret',
      expires: Date.now() - 1_000,
    })
    await writeDocument(filename, old, { imageApiKey: 'sk-image-key-123456' })
    const nextAccess = jwt('account-1')
    const nextIdToken = jwt('account-1', 3_600, { email: 'new@example.invalid' })
    const requestFetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(Response.json({
      access_token: nextAccess,
      refresh_token: 'new-refresh-secret',
      id_token: nextIdToken,
      expires_in: 3_600,
    }))
    const store = new OpenAICodexCredentialStore(filename)
    const before = Date.now()
    const result = await refreshOpenAICodexCredential(store, requestFetch)
    const after = Date.now()

    expect(Object.keys(result).sort()).toEqual(['accountId', 'expiresAt'])
    expect(result.accountId).toBe('account-1')
    expect(result.expiresAt).toBeGreaterThanOrEqual(before + 3_600_000)
    expect(result.expiresAt).toBeLessThanOrEqual(after + 3_600_000)
    expect(JSON.stringify(result)).not.toContain('secret')
    expect(JSON.stringify(result)).not.toContain(nextAccess)
    expect(requestFetch).toHaveBeenCalledOnce()
    const [url, init] = requestFetch.mock.calls[0]!
    expect(url).toBe('https://auth.openai.com/oauth/token')
    expect(new URLSearchParams(init!.body as URLSearchParams).get('grant_type')).toBe('refresh_token')
    expect(new URLSearchParams(init!.body as URLSearchParams).get('refresh_token')).toBe('old-refresh-secret')
    const saved = JSON.parse(await readFile(filename, 'utf8'))
    expect(saved.imageApiKey).toBe('sk-image-key-123456')
    expect(saved.credential).toMatchObject({
      access: nextAccess,
      refresh: 'new-refresh-secret',
      idToken: nextIdToken,
      email: 'new@example.invalid',
      accountId: 'account-1',
    })
  })

  it('refuses an explicit refresh on an external-mode store without network or writes', async () => {
    const directory = await tempDirectory()
    const filename = join(directory, 'auth.json')
    const { refresh: _refresh, ...value } = credential()
    await writeDocument(filename, value)
    const before = await readFile(filename, 'utf8')
    const store = new OpenAICodexCredentialStore(filename, { credentialRefresh: 'external' })
    const requestFetch = vi.fn<typeof globalThis.fetch>()
    await expect(refreshOpenAICodexCredential(store, requestFetch))
      .rejects.toThrow(OPENAI_CODEX_EXTERNAL_REFRESH_READ_ONLY_MESSAGE)
    expect(requestFetch).not.toHaveBeenCalled()
    expect(await readFile(filename, 'utf8')).toBe(before)
  })
})
