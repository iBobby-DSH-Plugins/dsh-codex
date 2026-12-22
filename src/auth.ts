// Modified by iBobby from Yan-Zero/dsh-codex (Apache-2.0). See docs/THIRD_PARTY_NOTICES.md.
/**
 * OpenAI Codex OAuth orchestration shared by the plugin and standalone launcher.
 * @module dsh-codex/auth
 */

import { createModels } from '@earendil-works/pi-ai'
import type { AuthInteraction } from '@earendil-works/pi-ai'
import {
  openaiCodexProvider,
  refreshOpenAICodexCredential as refreshOpenAICodexOAuthCredential,
} from './oauth-provider.ts'
import {
  OpenAICodexCredentialStore,
  OPENAI_CODEX_EXTERNAL_REFRESH_READ_ONLY_MESSAGE,
  OPENAI_CODEX_EXTERNAL_REFRESH_SIGN_IN_UNAVAILABLE_MESSAGE,
  OPENAI_CODEX_PROVIDER,
} from './store.ts'

/** Non-secret login state shown by the launcher. */
export interface OpenAICodexAuthStatus {
  /** Whether a stored OAuth credential exists. */
  authenticated: boolean
  /** Access-token expiry time; refresh is automatic on the next request. */
  expiresAt?: Date
}

/**
 * Complete provider-native OAuth and persist the resulting credential.
 * @param interaction - terminal or UI callbacks for the provider flow.
 * @param store - credential store, defaulting under `$DSH_HOME`.
 */
export async function loginOpenAICodex(
  interaction: AuthInteraction,
  store: OpenAICodexCredentialStore = new OpenAICodexCredentialStore(),
  requestFetch?: typeof globalThis.fetch,
): Promise<void> {
  if (store.credentialRefresh === 'external') {
    throw new Error(OPENAI_CODEX_EXTERNAL_REFRESH_SIGN_IN_UNAVAILABLE_MESSAGE)
  }
  const models = createModels({ credentials: store })
  models.setProvider(openaiCodexProvider(requestFetch))
  await models.login(OPENAI_CODEX_PROVIDER, 'oauth', interaction)
}

/**
 * Remove the stored OpenAI Codex credential.
 * @param store - credential store, defaulting under `$DSH_HOME`.
 */
export async function logoutOpenAICodex(
  store: OpenAICodexCredentialStore = new OpenAICodexCredentialStore(),
): Promise<void> {
  if (store.credentialRefresh === 'external') {
    throw new Error(OPENAI_CODEX_EXTERNAL_REFRESH_SIGN_IN_UNAVAILABLE_MESSAGE)
  }
  await store.delete(OPENAI_CODEX_PROVIDER)
}

/**
 * Read non-secret OpenAI Codex login state without refreshing the token.
 * @param store - credential store, defaulting under `$DSH_HOME`.
 * @returns stored login state and expiry.
 */
export async function openAICodexAuthStatus(
  store: OpenAICodexCredentialStore = new OpenAICodexCredentialStore(),
): Promise<OpenAICodexAuthStatus> {
  const credential = await store.read(OPENAI_CODEX_PROVIDER)
  return credential?.type === 'oauth'
    ? { authenticated: true, expiresAt: new Date(credential.expires) }
    : { authenticated: false }
}

/** Token-free result of one explicit OpenAI Codex credential refresh. */
export interface OpenAICodexCredentialRefreshResult {
  /** Milliseconds since the Unix epoch when the new access token expires. */
  expiresAt: number
  /** ChatGPT account id bound to the refreshed credential. */
  accountId: string
}

/**
 * Refresh the stored credential once, persist it through the existing store
 * lock, and report only non-secret expiry and account metadata.
 * @param store - writable credential store owning the refresh token.
 * @param requestFetch - optional token endpoint transport.
 */
export async function refreshOpenAICodexCredential(
  store: OpenAICodexCredentialStore,
  requestFetch: typeof globalThis.fetch = globalThis.fetch,
): Promise<OpenAICodexCredentialRefreshResult> {
  if (store.credentialRefresh === 'external') {
    throw new Error(OPENAI_CODEX_EXTERNAL_REFRESH_READ_ONLY_MESSAGE)
  }
  const credential = await store.modify(OPENAI_CODEX_PROVIDER, async current => {
    if (current?.type !== 'oauth') throw new Error('OpenAI Codex is signed out')
    if (typeof current.refresh !== 'string' || current.refresh.length === 0) {
      throw new Error('OpenAI Codex stored credential has no refresh token')
    }
    return await refreshOpenAICodexOAuthCredential(
      current,
      AbortSignal.timeout(15_000),
      requestFetch,
    )
  })
  if (credential?.type !== 'oauth') {
    throw new Error('OpenAI Codex credential refresh did not return an OAuth credential')
  }
  if (typeof credential.expires !== 'number' || !Number.isFinite(credential.expires)
    || typeof credential.accountId !== 'string' || credential.accountId.length === 0) {
    throw new Error('OpenAI Codex credential refresh did not return valid account metadata')
  }
  return { expiresAt: credential.expires, accountId: credential.accountId }
}
