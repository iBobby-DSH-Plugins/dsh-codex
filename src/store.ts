// Modified by iBobby from Yan-Zero/dsh-codex (Apache-2.0). See docs/THIRD_PARTY_NOTICES.md.
/**
 * Owner-only persistent OAuth credential storage for the OpenAI Codex bundle.
 * @module dsh-codex/store
 */

import { lstat, mkdir, readFile, rm, stat } from 'node:fs/promises'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import type { Credential, CredentialInfo, CredentialStore, OAuthCredential } from '@earendil-works/pi-ai'
import { ModelsError } from '@earendil-works/pi-ai'
import { withFileLock, writeFileAtomic } from '@deepseek-ai/dsh-atomic-write'
import { resolveDshHome } from '@deepseek-ai/dsh-home-paths'
import { decodeCredentialDocument, isImageApiKey } from './credential-document.ts'

/** Provider route and pi-ai provider id owned by this bundle. */
export const OPENAI_CODEX_PROVIDER = 'openai-codex'

/** Basename of the OAuth document inside the Harness home. */
export const OPENAI_CODEX_AUTH_FILENAME = '.openai-codex-auth.json'

/** Current on-disk format; pre-release readers reject every other version. */
const AUTH_FORMAT_VERSION = 1

/** Plugin config value that makes credential storage read-only for an external refresher. */
export type OpenAICodexCredentialRefresh = 'external'

/** Options for {@link OpenAICodexCredentialStore}. */
export interface OpenAICodexCredentialStoreOptions {
  /** Set to `external` when another process owns OAuth refresh and credential writes. */
  credentialRefresh?: OpenAICodexCredentialRefresh
}

/** Stable reason code for provider auth that requires the external refresher. */
export const OPENAI_CODEX_EXTERNAL_REFRESH_CODE = 'OPENAI_CODEX_EXTERNAL_REFRESH_REQUIRED' as const

/** Fixed, secret-free provider-auth failure in external refresh mode. */
export const OPENAI_CODEX_EXTERNAL_REFRESH_MESSAGE =
  'OpenAI Codex access token expired; waiting for the external refresher'

/** Fixed error for a write attempted on an external-mode credential store. */
export const OPENAI_CODEX_EXTERNAL_REFRESH_READ_ONLY_MESSAGE =
  'OpenAI Codex credential store is read-only while credentialRefresh is external'

/** Fixed error for OAuth sign-in or sign-out while another process owns refresh. */
export const OPENAI_CODEX_EXTERNAL_REFRESH_SIGN_IN_UNAVAILABLE_MESSAGE =
  'OpenAI Codex sign-in and sign-out are unavailable while credentialRefresh is external'

/** Raised when provider auth needs an unexpired access token after one external re-read. */
export class OpenAICodexExternalRefreshError extends ModelsError {
  readonly reason = OPENAI_CODEX_EXTERNAL_REFRESH_CODE

  constructor() {
    super('oauth', OPENAI_CODEX_EXTERNAL_REFRESH_MESSAGE)
    this.name = 'OpenAICodexExternalRefreshError'
  }
}

/** Identify an external-refresh provider-auth failure, including pi-ai's wrapped read error. */
export function isOpenAICodexExternalRefreshError(error: unknown): boolean {
  let current: unknown = error
  for (let depth = 0; depth < 5; depth++) {
    if (current instanceof OpenAICodexExternalRefreshError) return true
    if (!(current instanceof Error)) return false
    if (current.message.includes(OPENAI_CODEX_EXTERNAL_REFRESH_MESSAGE)) return true
    current = (current as Error & { cause?: unknown }).cause
  }
  return false
}

// Shared by store instances in this process; external tools need no lock protocol.
const pendingWrites = new Map<string, Promise<unknown>>()
async function serialize<T>(filename: string, operation: () => Promise<T>): Promise<T> {
  const previous = pendingWrites.get(filename) ?? Promise.resolve()
  const next = previous.catch(() => {}).then(operation)
  pendingWrites.set(filename, next)
  try { return await next } finally {
    if (pendingWrites.get(filename) === next) pendingWrites.delete(filename)
  }
}

interface AuthDocument {
  version: typeof AUTH_FORMAT_VERSION
  credential: OAuthCredential | null
  imageApiKey?: string
}

/** Whether a filesystem error reports an absent path. */
function isENOENT(error: unknown): boolean {
  return (error as NodeJS.ErrnoException | null)?.code === 'ENOENT'
}

/** Reject a credential document readable by another POSIX user. */
async function assertOwnerOnly(filename: string): Promise<void> {
  let mode: number
  try {
    mode = (await stat(filename)).mode
  } catch (error) {
    if (isENOENT(error)) return
    throw error
  }
  /* v8 ignore next -- native Windows coverage takes the mode-less branch */
  if (process.platform === 'win32') return
  /* v8 ignore start -- POSIX tests cover this branch; Windows cannot express it */
  if ((mode & 0o077) !== 0) {
    throw new Error(
      `openai-codex: ${filename} is readable beyond its owner (mode ${(mode & 0o777).toString(8)});`
      + ` run "chmod 600 ${filename}" before starting again`,
    )
  }
  /* v8 ignore stop */
}

/** Validate the strict JSON document without quoting token-bearing input. */
function parseDocument(text: string, filename: string, allowMissingRefresh = false): AuthDocument {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    throw new Error(`openai-codex: ${filename} is not valid JSON`)
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`openai-codex: ${filename} must contain an object`)
  }
  const document = value as Record<string, unknown>
  if (document['version'] !== AUTH_FORMAT_VERSION) {
    throw new Error(`openai-codex: ${filename} has unsupported auth format version ${String(document['version'])}`)
  }
  if (Object.keys(document).some(key => !['version', 'credential', 'imageApiKey'].includes(key))) {
    throw new Error(`openai-codex: ${filename} contains an unknown top-level field`)
  }
  const imageApiKey = document['imageApiKey']
  if (imageApiKey !== undefined && !isImageApiKey(imageApiKey)) {
    throw new Error('openai-codex: invalid image API key')
  }
  const extra = imageApiKey === undefined ? {} : { imageApiKey }
  const raw = document['credential']
  if (raw === null) return { version: AUTH_FORMAT_VERSION, credential: null, ...extra }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new Error(`openai-codex: ${filename} credential must be an object`)
  }
  const credential = raw as Record<string, unknown>
  if (Object.keys(credential).some(key => !['type', 'access', 'refresh', 'expires', 'accountId', 'idToken', 'email'].includes(key))) {
    throw new Error(`openai-codex: ${filename} credential contains an unknown field`)
  }
  if (credential['type'] !== 'oauth') throw new Error(`openai-codex: ${filename} credential type must be oauth`)
  for (const key of ['access', 'refresh', 'accountId'] as const) {
    const value = credential[key]
    if (key === 'refresh' && allowMissingRefresh) {
      if (value !== undefined && typeof value !== 'string') {
        throw new Error(`openai-codex: ${filename} credential refresh must be a non-empty string`)
      }
      continue
    }
    if (typeof value !== 'string' || value.length === 0) {
      throw new Error(`openai-codex: ${filename} credential ${key} must be a non-empty string`)
    }
  }
  if (typeof credential['expires'] !== 'number' || !Number.isFinite(credential['expires']) || credential['expires'] <= 0) {
    throw new Error(`openai-codex: ${filename} credential expires must be a positive finite number`)
  }
  for (const key of ['idToken', 'email']) {
    if (credential[key] !== undefined && (typeof credential[key] !== 'string' || !credential[key]))
      throw new Error(`openai-codex: invalid credential ${key}`)
  }
  const normalized = allowMissingRefresh && typeof credential['refresh'] !== 'string'
    ? { ...credential, refresh: '' }
    : credential
  return { version: AUTH_FORMAT_VERSION, credential: normalized as unknown as OAuthCredential, ...extra }
}

/** Detach a credential from callers that may mutate provider-owned extras. */
function cloneCredential(credential: OAuthCredential): OAuthCredential {
  return structuredClone(credential)
}

/**
 * Resolve the default OAuth document path.
 * @param dshHome - optional Harness-home override.
 * @returns the absolute owner-only document path.
 */
export function openAICodexAuthPath(dshHome?: string): string {
  return resolve(join(resolveDshHome(dshHome), OPENAI_CODEX_AUTH_FILENAME))
}

/** File-backed pi-ai store scoped to the single OpenAI Codex provider. */
export class OpenAICodexCredentialStore implements CredentialStore {
  /** Absolute credential document path. */
  readonly filename: string

  /** Configured credential refresh mode. */
  readonly credentialRefresh: OpenAICodexCredentialRefresh | undefined

  /**
   * @param filename - explicit document path, defaulting under `$DSH_HOME`.
   */
  private readonly shared: boolean
  constructor(filename?: string, options: OpenAICodexCredentialStoreOptions = {}) {
    this.shared = filename !== undefined
    this.credentialRefresh = options.credentialRefresh
    if (filename !== undefined && !isAbsolute(filename)) throw new Error('openai-codex: credentialFile must be an absolute path')
    this.filename = resolve(filename ?? openAICodexAuthPath())
  }

  private get externalRefresh(): boolean {
    return this.credentialRefresh === 'external'
  }

  private async readDocumentText(): Promise<string | undefined> {
    if (this.shared) {
      try {
        const info = await lstat(this.filename)
        if (!info.isFile() || info.nlink !== 1)
          throw new Error('openai-codex: shared credential must be a single-link regular file')
      } catch (error) { if (!isENOENT(error)) throw error }
    }
    await assertOwnerOnly(this.filename)
    try {
      return await readFile(this.filename, 'utf8')
    } catch (error) {
      if (isENOENT(error)) return undefined
      throw error
    }
  }

  private async readCurrent(): Promise<OAuthCredential | undefined> {
    const text = await this.readDocumentText()
    if (text === undefined) return undefined
    const credential = this.shared
      ? decodeCredentialDocument(text, { allowMissingRefresh: this.externalRefresh }).credential
      : parseDocument(text, this.filename, this.externalRefresh).credential
    return credential ? cloneCredential(credential) : undefined
  }

  async readImageApiKey(): Promise<string | undefined> {
    const text = await this.readDocumentText()
    if (text === undefined) return undefined
    return (this.shared
      ? decodeCredentialDocument(text, { allowMissingRefresh: this.externalRefresh })
      : parseDocument(text, this.filename, this.externalRefresh)).imageApiKey
  }

  async imageApiKeyMask(): Promise<string | null> {
    const key = await this.readImageApiKey()
    return key === undefined ? null : `${key.slice(0, 5)}**********${key.slice(-4)}`
  }

  async saveImageApiKey(key: string): Promise<void> {
    if (!isImageApiKey(key)) throw new Error('openai-codex: invalid image API key')
    if (this.externalRefresh) throw new Error(OPENAI_CODEX_EXTERNAL_REFRESH_READ_ONLY_MESSAGE)
    await mkdir(dirname(this.filename), { recursive: true, mode: 0o700 })
    const coordinate = this.shared ? serialize : withFileLock
    await coordinate(this.filename, async () => {
      const text = await this.readDocumentText()
      if (this.shared && text !== undefined) decodeCredentialDocument(text)
      const document = text === undefined
        ? { version: AUTH_FORMAT_VERSION, credential: null }
        : this.shared
          ? JSON.parse(text.replace(/^\uFEFF/u, '')) as Record<string, unknown>
          : parseDocument(text, this.filename)
      await writeFileAtomic(this.filename, `${JSON.stringify({ ...document, imageApiKey: key }, null, 2)}\n`, {
        mode: 0o600, dirMode: 0o700,
      })
    })
  }

  /** @inheritdoc */
  async read(providerId: string): Promise<Credential | undefined> {
    return providerId === OPENAI_CODEX_PROVIDER ? this.readCurrent() : undefined
  }

  /** @inheritdoc */
  async list(): Promise<readonly CredentialInfo[]> {
    return await this.readCurrent() === undefined
      ? []
      : [{ providerId: OPENAI_CODEX_PROVIDER, type: 'oauth' }]
  }

  /** @inheritdoc */
  async modify(
    providerId: string,
    fn: (current: Credential | undefined) => Promise<Credential | undefined>,
  ): Promise<Credential | undefined> {
    if (providerId !== OPENAI_CODEX_PROVIDER) {
      throw new Error(`openai-codex: credential store does not own provider "${providerId}"`)
    }
    if (this.externalRefresh) {
      const current = await this.readCurrent()
      if (current === undefined || !(current.expires > Date.now())) {
        throw new OpenAICodexExternalRefreshError()
      }
      return current
    }
    await mkdir(dirname(this.filename), { recursive: true, mode: 0o700 })
    const coordinate = this.shared ? serialize : withFileLock
    return coordinate(this.filename, async () => {
      const current = await this.readCurrent()
      const candidate = await fn(current === undefined ? undefined : cloneCredential(current))
      if (candidate === undefined) return current
      const document = parseDocument(JSON.stringify({
        version: AUTH_FORMAT_VERSION,
        credential: candidate,
      }), this.filename)
      const nextCredential = document.credential!
      let output: unknown = { ...document, imageApiKey: this.shared ? undefined : await this.readImageApiKey() }
      if (this.shared) {
        // Re-read after refresh to retain concurrent edits to unrelated providers.
        await assertOwnerOnly(this.filename)
        try {
          const source = decodeCredentialDocument(await readFile(this.filename, 'utf8'))
          if (JSON.stringify(source.credential) !== JSON.stringify(current))
            throw new Error('openai-codex: credential changed during update; reload before retrying')
          output = source.update(nextCredential)
          decodeCredentialDocument(JSON.stringify(output))
        } catch (error) {
          if (!isENOENT(error)) throw error
          if (current !== undefined) throw new Error('openai-codex: credential file was removed during update')
        }
      }
      await writeFileAtomic(this.filename, `${JSON.stringify(output, null, 2)}\n`, {
        mode: 0o600,
        dirMode: 0o700,
      })
      return cloneCredential(nextCredential)
    })
  }

  /** @inheritdoc */
  async delete(providerId: string): Promise<void> {
    if (providerId !== OPENAI_CODEX_PROVIDER) return
    if (this.externalRefresh) throw new Error(OPENAI_CODEX_EXTERNAL_REFRESH_READ_ONLY_MESSAGE)
    await mkdir(dirname(this.filename), { recursive: true, mode: 0o700 })
    if (!this.shared) {
      await withFileLock(this.filename, async () => {
        const imageApiKey = await this.readImageApiKey()
        if (imageApiKey === undefined) {
          await rm(this.filename, { force: true })
        } else {
          await writeFileAtomic(this.filename, `${JSON.stringify({ version: AUTH_FORMAT_VERSION, credential: null, imageApiKey }, null, 2)}\n`, { mode: 0o600, dirMode: 0o700 })
        }
      })
      return
    }
    await serialize(this.filename, async () => {
      await this.readCurrent()
      let text: string
      try { text = await readFile(this.filename, 'utf8') }
      catch (error) { if (isENOENT(error)) return; throw error }
      const document = decodeCredentialDocument(text)
      await writeFileAtomic(this.filename, `${JSON.stringify(document.update(undefined), null, 2)}\n`, { mode: 0o600, dirMode: 0o700 })
    })
  }
}

/**
 * Credential store for pi-ai provider auth: external mode re-reads the file
 * once for a missing or expired access token, then fails without refreshing.
 */
export function openAICodexProviderCredentialStore(store: OpenAICodexCredentialStore): CredentialStore {
  if (store.credentialRefresh !== 'external') return store
  const usable = (credential: Credential | undefined): credential is OAuthCredential =>
    credential?.type === 'oauth'
    && typeof credential.expires === 'number'
    && Number.isFinite(credential.expires)
    && credential.expires > Date.now()
  const readUsable = async (providerId: string): Promise<Credential | undefined> => {
    if (providerId !== OPENAI_CODEX_PROVIDER) return store.read(providerId)
    const first = await store.read(providerId)
    if (usable(first)) return first
    const second = await store.read(providerId)
    if (usable(second)) return second
    throw new OpenAICodexExternalRefreshError()
  }
  return {
    read: async (providerId) => readUsable(providerId),
    list: async () => store.list(),
    modify: (providerId, fn) => store.modify(providerId, fn),
    delete: async (providerId) => store.delete(providerId),
  }
}
