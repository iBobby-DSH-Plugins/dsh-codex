import { WebSearchProvider, WebSearchRequest, WebSearchResult } from "@deepseek-ai/dsh-web";
import z from "@deepseek-ai/schemastery";
import { AuthInteraction, Credential, CredentialInfo, CredentialStore, ModelsError } from "@earendil-works/pi-ai";
import { Dispatcher } from "undici";
import { ToolExecution } from "@deepseek-ai/dsh-tools";
import { Context, Fiber } from "@deepseek-ai/cordis";
/** Plugin config for Codex search admission ownership. */
type OpenAICodexSearchPolicy = 'external';
declare const REASONING_SUMMARIES: readonly ["auto", "concise", "detailed", "none"];
type ReasoningSummary = (typeof REASONING_SUMMARIES)[number];
/** Provider route and pi-ai provider id owned by this bundle. */
declare const OPENAI_CODEX_PROVIDER = "openai-codex";
/** Basename of the OAuth document inside the Harness home. */
declare const OPENAI_CODEX_AUTH_FILENAME = ".openai-codex-auth.json";
/** Plugin config value that makes credential storage read-only for an external refresher. */
type OpenAICodexCredentialRefresh = 'external';
/** Options for {@link OpenAICodexCredentialStore}. */
interface OpenAICodexCredentialStoreOptions {
  /** Set to `external` when another process owns OAuth refresh and credential writes. */
  credentialRefresh?: OpenAICodexCredentialRefresh;
}
/** Stable reason code for provider auth that requires the external refresher. */
declare const OPENAI_CODEX_EXTERNAL_REFRESH_CODE: "OPENAI_CODEX_EXTERNAL_REFRESH_REQUIRED";
/** Fixed, secret-free provider-auth failure in external refresh mode. */
declare const OPENAI_CODEX_EXTERNAL_REFRESH_MESSAGE = "OpenAI Codex access token expired; waiting for the external refresher";
/** Fixed error for a write attempted on an external-mode credential store. */
declare const OPENAI_CODEX_EXTERNAL_REFRESH_READ_ONLY_MESSAGE = "OpenAI Codex credential store is read-only while credentialRefresh is external";
/** Fixed error for OAuth sign-in or sign-out while another process owns refresh. */
declare const OPENAI_CODEX_EXTERNAL_REFRESH_SIGN_IN_UNAVAILABLE_MESSAGE = "OpenAI Codex sign-in and sign-out are unavailable while credentialRefresh is external";
/** Raised when provider auth needs an unexpired access token after one external re-read. */
declare class OpenAICodexExternalRefreshError extends ModelsError {
  readonly reason: "OPENAI_CODEX_EXTERNAL_REFRESH_REQUIRED";
  constructor();
}
/** Identify an external-refresh provider-auth failure, including pi-ai's wrapped read error. */
declare function isOpenAICodexExternalRefreshError(error: unknown): boolean;
/**
 * Resolve the default OAuth document path.
 * @param dshHome - optional Harness-home override.
 * @returns the absolute owner-only document path.
 */
declare function openAICodexAuthPath(dshHome?: string): string;
/** File-backed pi-ai store scoped to the single OpenAI Codex provider. */
declare class OpenAICodexCredentialStore implements CredentialStore {
  /** Absolute credential document path. */
  readonly filename: string;
  /** Configured credential refresh mode. */
  readonly credentialRefresh: OpenAICodexCredentialRefresh | undefined;
  /**
   * @param filename - explicit document path, defaulting under `$DSH_HOME`.
   */
  private readonly shared;
  constructor(filename?: string, options?: OpenAICodexCredentialStoreOptions);
  private get externalRefresh();
  private readDocumentText;
  private readCurrent;
  readImageApiKey(): Promise<string | undefined>;
  imageApiKeyMask(): Promise<string | null>;
  saveImageApiKey(key: string): Promise<void>;
  /** @inheritdoc */
  read(providerId: string): Promise<Credential | undefined>;
  /** @inheritdoc */
  list(): Promise<readonly CredentialInfo[]>;
  /** @inheritdoc */
  modify(providerId: string, fn: (current: Credential | undefined) => Promise<Credential | undefined>): Promise<Credential | undefined>;
  /** @inheritdoc */
  delete(providerId: string): Promise<void>;
}
type OpenAICodexProxyMode = "off" | "scoped" | "global";
interface ProxyPreferences {
  /** Whether this plugin leaves networking alone, proxies Codex only, or proxies the process. */
  proxyMode: OpenAICodexProxyMode;
  /** Explicit HTTP(S) proxy URL; empty uses standard proxy environment variables. */
  proxyUrl: string;
}
declare const DEFAULT_PROXY_PREFERENCES: ProxyPreferences;
/** Validate a persisted proxy value without echoing possible credentials. */
declare function normalizeProxyUrl(value: string): string;
/**
 * Owns request-scoped dispatch and an optional nested Harness-wide policy.
 * Disposing the nested policy restores the launcher's original proxy policy.
 */
declare class OpenAICodexProxyTransport {
  private readonly preferences;
  private readonly dispatchers;
  private globalDispose;
  private appliedGlobalKey;
  private transition;
  private disposed;
  constructor(preferences: () => ProxyPreferences);
  /** Reconcile process-global state after a live setting change. */
  apply(): Promise<void>;
  /** Fetch implementation injected into Codex-owned HTTP call sites. */
  readonly fetch: typeof globalThis.fetch;
  /** A Codex-owned WebSocket uses the same scoped proxy pool as its HTTP request. */
  readonly webSocketDispatcher: () => Dispatcher | undefined;
  /** Restore host networking and close all provider-owned pools. */
  dispose(): Promise<void>;
  private dispatcher;
  private restoreGlobal;
}
/** Presets offered by the image-generation settings. */
declare const OPENAI_CODEX_IMAGE_MODELS: readonly [{
  readonly id: "gpt-image-2";
  readonly name: "GPT Image 2 (Codex default)";
}, {
  readonly id: "gpt-image-2.5-sunburst";
  readonly name: "GPT Image 2.5 Sunburst";
}, {
  readonly id: "gpt-image-2.5-flare";
  readonly name: "GPT Image 2.5 Flare";
}, {
  readonly id: "gpt-image-2.6-sunburst";
  readonly name: "GPT Image 2.6 Sunburst";
}, {
  readonly id: "gpt-image-2.6-flare";
  readonly name: "GPT Image 2.6 Flare";
}];
type OpenAICodexImageModel = (typeof OPENAI_CODEX_IMAGE_MODELS)[number]["id"];
/** Follow the model hard-coded by the current official Codex image extension. */
declare const DEFAULT_OPENAI_CODEX_IMAGE_MODEL: OpenAICodexImageModel;
declare const IMAGE_GENERATION_SERVICES: readonly ["subscription", "api-key"];
type ImageGenerationService = (typeof IMAGE_GENERATION_SERVICES)[number];
declare const IMAGEGEN_OUTPUT_MODES: readonly ["workspace", "attachment"];
type ImagegenOutput = (typeof IMAGEGEN_OUTPUT_MODES)[number];
declare function isOpenAICodexImageModel(value: unknown): value is OpenAICodexImageModel;
/** User-controlled image-tool integration. */
interface ImageToolPreferences {
  shareImagegenWithOtherModels: boolean;
  imageGenerationModel: string;
  imageGenerationService?: ImageGenerationService;
}
/** Search tool selection when a Codex account is available. */
interface SearchPreferences {
  useCodexSearch: boolean;
}
/** Request preferences used only by the OpenAI Codex adapter. */
interface ResponseApiPreferences {
  reasoningSummary: ReasoningSummary;
  useNativeCompaction: boolean;
}
/** Client-side capacity override applied to OpenAI Codex models. */
interface ContextWindowPreferences {
  /** Tokens advertised to dsh, or null to keep each provider catalog default. */
  contextWindow: number | null;
}
/** One selectable model from the complete provider catalog. */
interface ModelCatalogEntry {
  id: string;
  name: string;
  contextWindow: number;
  defaultContextWindow?: number;
}
/** Live subset advertised through dsh model discovery. */
interface ModelCatalogPreferences {
  models: string[];
  automaticModelSelection: boolean;
  modelContextWindow?: {
    id: string;
    tokens: number | null;
  };
}
/** Fast Mode behavior applied to every Codex session. */
interface FastModePreferences {
  /** Force the priority service tier on all sessions without the per-session toggle. */
  fastModeDefault: boolean;
}
/** Browser projection containing both available and currently visible models. */
interface ModelCatalogSettings extends ModelCatalogPreferences {
  availableModels: ModelCatalogEntry[];
}
interface OpenAICodexPreferences extends ImageToolPreferences, SearchPreferences, ResponseApiPreferences, ContextWindowPreferences, FastModePreferences, ProxyPreferences {
  automaticModelSelection: boolean;
  models?: string[] | undefined;
  modelContextWindows?: Record<string, number | null> | undefined;
}
/** Defaults keep generic vision-model interoperability enabled. */
declare const DEFAULT_IMAGE_TOOL_PREFERENCES: ImageToolPreferences;
declare const DEFAULT_SEARCH_PREFERENCES: SearchPreferences;
/** Defaults for Codex Responses settings. */
declare const DEFAULT_RESPONSE_API_PREFERENCES: ResponseApiPreferences;
/** Keep provider-declared capacities until the owner opts into an override. */
declare const DEFAULT_CONTEXT_WINDOW_PREFERENCES: ContextWindowPreferences;
/** Keep Fast Mode a per-session opt-in until the owner forces it globally. */
declare const DEFAULT_FAST_MODE_PREFERENCES: FastModePreferences;
/** Live policy shared by the host tools, Codex adapter, and settings HTTP surface. */
declare class ImageToolPolicy {
  private current;
  private persist;
  private readonly searchWatchers;
  watchSearch(listener: () => void): () => void;
  private readonly proxyWatchers;
  private modelCatalogUpdates;
  private readonly resolveModelCatalog;
  private get modelCatalog();
  constructor(base?: Partial<OpenAICodexPreferences>, modelCatalog?: readonly ModelCatalogEntry[] | (() => readonly ModelCatalogEntry[]));
  /** Bind browser writes to this plugin entry's volatile Harness configuration. */
  attach(ctx: Context, namespace: string, owner: Fiber): void;
  /** Apply values committed in place by Harness's volatile configuration path. */
  refresh(base: Partial<OpenAICodexPreferences>): void;
  /** Return a detached settings projection for the browser. */
  snapshot(): ImageToolPreferences;
  /** Persist a partial browser update through the settings service. */
  update(patch: Partial<ImageToolPreferences>): Promise<ImageToolPreferences>;
  /** Read the search preference before admitting the tools for a model step. */
  searchSnapshot(): SearchPreferences;
  updateSearch(preferences: SearchPreferences): Promise<SearchPreferences>;
  /** Return the current Codex-only Responses API preferences. */
  responseApiSnapshot(): ResponseApiPreferences;
  /** Persist a partial Responses API preference update. */
  updateResponseApi(patch: Partial<ResponseApiPreferences>): Promise<ResponseApiPreferences>;
  /** Return the live client-side context capacity override. */
  contextWindowSnapshot(): ContextWindowPreferences;
  /** Persist a context capacity override or restore provider defaults with null. */
  updateContextWindow(patch: Partial<ContextWindowPreferences>): Promise<ContextWindowPreferences>;
  /** Return the live Fast Mode default shared by all sessions. */
  fastModeSnapshot(): FastModePreferences;
  /** Persist the Fast Mode default toggle. */
  updateFastMode(patch: Partial<FastModePreferences>): Promise<FastModePreferences>;
  /** Return the live provider proxy mode and explicit URL. */
  proxySnapshot(): ProxyPreferences;
  /** Observe proxy changes so the transport can reconcile global mode. */
  watchProxyPreferences(listener: () => void): () => void;
  /** Persist a validated proxy mode or URL. */
  updateProxy(patch: Partial<ProxyPreferences>): Promise<ProxyPreferences>;
  modelContextWindows(): Readonly<Record<string, number | null>>;
  /** Return available models and the live discovery subset for the browser. */
  modelCatalogSnapshot(): ModelCatalogSettings;
  /** Persist the model subset advertised by this provider. */
  updateModelCatalog(patch: Partial<ModelCatalogPreferences>): Promise<ModelCatalogSettings>;
  /** Enforce imagegen's cross-provider toggle at execution time. */
  assertAllowed(exec: ToolExecution, tool: "imagegen"): void;
  private replace;
  private commit;
  private normalizeModels;
}
/** Stable Codex-compatible tool name. */
declare const IMAGEGEN_TOOL_NAME = "imagegen";
/** Image model selected by the official Codex image extension. */
declare const OPENAI_CODEX_IMAGE_MODEL: "gpt-image-2" | "gpt-image-2.5-sunburst" | "gpt-image-2.5-flare" | "gpt-image-2.6-sunburst" | "gpt-image-2.6-flare";
/** Standalone generation endpoint used by the official Codex client. */
declare const OPENAI_CODEX_IMAGE_GENERATIONS_URL = "https://chatgpt.com/backend-api/codex/images/generations";
/** Reference-image edit endpoint used by the official Codex client. */
declare const OPENAI_CODEX_IMAGE_EDITS_URL = "https://chatgpt.com/backend-api/codex/images/edits";
type MetadataValue = null | boolean | number | string | MetadataValue[] | {
  [key: string]: MetadataValue;
};
interface GifOptions {
  frame_count?: number;
  frame_duration_ms?: number;
}
interface ImageGenerationOptions {
  transparent_background?: boolean;
  gif?: GifOptions;
}
interface ImageGenerationResult {
  data: Uint8Array;
  requestId?: string;
  generationId?: string;
  imageMetadata?: Record<string, MetadataValue>;
}
/** OAuth-backed client for the two fixed ChatGPT Codex image endpoints. */
declare class OpenAICodexImageClient {
  private readonly credentials;
  private readonly requestFetch;
  private readonly models;
  /**
   * @param credentials - shared refreshable OAuth store.
   * @param requestFetch - request transport used after credentials resolve.
   */
  constructor(credentials: OpenAICodexCredentialStore, requestFetch?: typeof globalThis.fetch);
  /** Send one generation or edit request and return the first PNG payload. */
  generate(prompt: string, images: readonly string[], signal: AbortSignal, model?: string): Promise<Uint8Array>;
  /** Generate or edit an image and retain diagnostics separately from raster bytes. */
  generateImage(prompt: string, images: readonly string[], signal: AbortSignal, model?: string, options?: ImageGenerationOptions, service?: ImageGenerationService): Promise<ImageGenerationResult>;
}
/** Fixed endpoint used by the official Codex client for ChatGPT rate limits. */
declare const OPENAI_CODEX_USAGE_URL = "https://chatgpt.com/backend-api/wham/usage";
/** Stable public discriminant for an expired or revoked Codex OAuth session. */
declare const OPENAI_CODEX_REAUTH_REQUIRED_CODE: "OPENAI_CODEX_REAUTH_REQUIRED";
/** Fixed, secret-free message for a browser-facing reauthorization prompt. */
declare const OPENAI_CODEX_REAUTH_REQUIRED_MESSAGE = "OpenAI Codex authorization must be renewed";
/**
 * Raised when the usage endpoint rejects the current OAuth session.
 *
 * The error intentionally carries no response, credential, or account data so
 * callers can safely pass its fixed message across the Web boundary.
 */
declare class OpenAICodexReauthRequiredError extends Error {
  readonly code: "OPENAI_CODEX_REAUTH_REQUIRED";
  constructor();
}
/** Identify the dedicated reauthorization failure without comparing messages. */
declare function isOpenAICodexReauthRequiredError(error: unknown): error is OpenAICodexReauthRequiredError;
/** One quota window expressed as remaining capacity for direct UI rendering. */
interface OpenAICodexRateLimitWindow {
  /** Percent still available in this window. */
  readonly remainingPercent: number;
  /** Server-declared rolling-window length in seconds. */
  readonly windowSeconds: number;
  /** Server-declared reset time as Unix seconds, when supplied and valid. */
  readonly resetAt?: number;
}
/** One separately metered Codex quota bucket. */
interface OpenAICodexRateLimit {
  /** Stable server feature id. */
  readonly id: string;
  /** Optional server-provided display name. */
  readonly name?: string;
  /** Available rolling windows for this bucket. */
  readonly windows: readonly OpenAICodexRateLimitWindow[];
}
/** Optional exact prepaid-credit balance returned by ChatGPT. */
interface OpenAICodexCredits {
  /** Whether the balance is unmetered. */
  readonly unlimited: boolean;
  /** Exact provider-formatted balance when finite and disclosed. */
  readonly balance?: string;
}
/** Optional exact workspace member spend limit returned by ChatGPT. */
interface OpenAICodexIndividualLimit {
  /** Exact configured limit. */
  readonly limit: string;
  /** Exact amount consumed. */
  readonly used: string;
  /** Exact amount still available. */
  readonly remaining: string;
  /** Percent still available for progress rendering. */
  readonly remainingPercent: number;
}
/** Secret-free quota projection returned to the browser. */
interface OpenAICodexUsage {
  /** Rolling Codex rate-limit buckets. */
  readonly rateLimits: readonly OpenAICodexRateLimit[];
  /** Exact prepaid-credit balance when supported for this account. */
  readonly credits?: OpenAICodexCredits;
  /** Exact workspace member limit when supported for this account. */
  readonly individualLimit?: OpenAICodexIndividualLimit;
}
/**
 * Convert the provider response into the small secret-free object sent to the browser.
 * @param value - opaque JSON returned by the ChatGPT usage endpoint.
 * @returns core and additionally metered quota buckets with remaining percentages.
 */
declare function parseOpenAICodexUsage(value: unknown): OpenAICodexUsage;
/**
 * Read current quota without issuing a model request. OAuth is refreshed through
 * the same provider-native credential lifecycle used by normal Codex turns.
 * @param store - plugin-owned OAuth credential store.
 * @returns current rate-limit buckets safe to expose to the local browser page.
 */
declare function readOpenAICodexRateLimits(store: OpenAICodexCredentialStore, requestFetch?: typeof globalThis.fetch, expectedAccountId?: string): Promise<OpenAICodexUsage>;
/** Stable dsh web-provider id selected by the bundle patch. */
declare const OPENAI_CODEX_SEARCH_PROVIDER = "openai-codex";
/** Trusted first-party Codex base; OAuth credentials never cross to a configured origin. */
declare const OPENAI_CODEX_BASE_URL = "https://chatgpt.com/backend-api/codex";
/** Standalone search endpoint used by the official Codex client. */
declare const OPENAI_CODEX_SEARCH_URL = "https://chatgpt.com/backend-api/codex/alpha/search";
/** Default model used by the standalone search endpoint. */
declare const DEFAULT_OPENAI_CODEX_SEARCH_MODEL = "gpt-5.6-sol";
/** Default search mode, matching the official local Codex client. */
declare const DEFAULT_OPENAI_CODEX_SEARCH_MODE = "cached";
/** Default provider search-context size. */
declare const DEFAULT_OPENAI_CODEX_SEARCH_CONTEXT_SIZE = "medium";
/** Default output budget for the standalone search response. */
declare const DEFAULT_OPENAI_CODEX_SEARCH_MAX_OUTPUT_TOKENS = 10000;
/** Search modes accepted by the official standalone endpoint. */
type OpenAICodexSearchMode = 'cached' | 'indexed' | 'live';
/** Provider search-context sizes accepted by the standalone endpoint. */
type OpenAICodexSearchContextSize = 'low' | 'medium' | 'high';
interface SearchRequestBody {
  readonly id: string;
  readonly model: string;
  readonly input: readonly [{
    readonly type: 'message';
    readonly role: 'user';
    readonly content: readonly [{
      readonly type: 'input_text';
      readonly text: string;
    }];
  }];
  readonly commands: {
    readonly search_query: readonly [{
      readonly q: string;
    }];
  };
  readonly settings: {
    readonly search_context_size: OpenAICodexSearchContextSize;
    readonly allowed_callers: readonly ['direct'];
    readonly external_web_access: boolean | 'indexed';
  };
  readonly max_output_tokens: number;
}
/** Exact secret-free request recorded before a standalone search dispatch. */
interface OpenAICodexSearchRequestRecord {
  /** Fixed first-party endpoint. */
  readonly endpoint: typeof OPENAI_CODEX_SEARCH_URL;
  /** Exact JSON body sent to the provider. */
  readonly body: SearchRequestBody;
}
/** Fully resolved provider options. */
interface OpenAICodexSearchProviderOptions {
  /** Shared persistent OAuth store. */
  readonly credentials: OpenAICodexCredentialStore;
  /** Request transport used after credentials have been resolved. */
  readonly fetch?: typeof globalThis.fetch;
  /** Model sent to the standalone search endpoint. */
  readonly model: string;
  /** Cached, indexed, or live external-web policy. */
  readonly mode: OpenAICodexSearchMode;
  /** Provider-side search context size. */
  readonly contextSize: OpenAICodexSearchContextSize;
  /** Upper bound on the standalone endpoint's generated output. */
  readonly maxOutputTokens: number;
  /** Resolve the request identity, normally the initiating session id. */
  readonly resolveRequestId: () => string;
  /** Record the exact secret-free request before dispatch. */
  readonly recordRequest?: (request: OpenAICodexSearchRequestRecord) => void;
}
/**
 * Map the standalone endpoint's forward-compatible result DTOs into the dsh
 * web result. Unknown DTO types and fields are ignored; malformed envelope
 * fields fail at the network boundary.
 * @param value - parsed response JSON.
 * @returns normalized answer and citeable sources.
 */
declare function mapOpenAICodexSearchResponse(value: unknown): WebSearchResult;
/** OpenAI Codex standalone-search provider using the same refreshable OAuth store as the LLM route. */
declare class OpenAICodexSearchProvider implements WebSearchProvider {
  private readonly options;
  readonly id = "openai-codex";
  private readonly client;
  constructor(options: OpenAICodexSearchProviderOptions);
  /** The local configuration is usable; credential presence is resolved per request. */
  available(): boolean;
  /** @inheritdoc */
  search(request: WebSearchRequest, signal?: AbortSignal): Promise<WebSearchResult>;
}
/** Retired log event written by dsh-codex versions before 0.3.0. */
declare const OPENAI_CODEX_SEARCH_MODEL_REQUEST_EVENT = "web/openai-codex-search-llm-request";
declare module '@deepseek-ai/dsh-session/types' {
  interface SessionEventMap {
    /** Exact secret-free OpenAI Codex standalone-search request. */
    'web/openai-codex-search-llm-request': OpenAICodexSearchRequestRecord;
  }
}
/**
 * Register the plugin-owned event in the running Harness vocabulary. The
 * public DSH build exports its known-event collection as read-only because
 * core code must not mutate it accidentally; the runtime value is the Set
 * consulted by current-format reads. Historical formats require the explicit
 * `repair-session` command because their build-static migration runs first.
 */
declare function installOpenAICodexSearchEvent(): void;
/** Non-secret login state shown by the launcher. */
interface OpenAICodexAuthStatus {
  /** Whether a stored OAuth credential exists. */
  authenticated: boolean;
  /** Access-token expiry time; refresh is automatic on the next request. */
  expiresAt?: Date;
}
/**
 * Complete provider-native OAuth and persist the resulting credential.
 * @param interaction - terminal or UI callbacks for the provider flow.
 * @param store - credential store, defaulting under `$DSH_HOME`.
 */
declare function loginOpenAICodex(interaction: AuthInteraction, store?: OpenAICodexCredentialStore, requestFetch?: typeof globalThis.fetch): Promise<void>;
/**
 * Remove the stored OpenAI Codex credential.
 * @param store - credential store, defaulting under `$DSH_HOME`.
 */
declare function logoutOpenAICodex(store?: OpenAICodexCredentialStore): Promise<void>;
/**
 * Read non-secret OpenAI Codex login state without refreshing the token.
 * @param store - credential store, defaulting under `$DSH_HOME`.
 * @returns stored login state and expiry.
 */
declare function openAICodexAuthStatus(store?: OpenAICodexCredentialStore): Promise<OpenAICodexAuthStatus>;
/** Token-free result of one explicit OpenAI Codex credential refresh. */
interface OpenAICodexCredentialRefreshResult {
  /** Milliseconds since the Unix epoch when the new access token expires. */
  expiresAt: number;
  /** ChatGPT account id bound to the refreshed credential. */
  accountId: string;
}
/**
 * Refresh the stored credential once, persist it through the existing store
 * lock, and report only non-secret expiry and account metadata.
 * @param store - writable credential store owning the refresh token.
 * @param requestFetch - optional token endpoint transport.
 */
declare function refreshOpenAICodexCredential(store: OpenAICodexCredentialStore, requestFetch?: typeof globalThis.fetch): Promise<OpenAICodexCredentialRefreshResult>;
/** Admit search only after this OAuth credential has authenticated with ChatGPT. */
declare class WebRunReadiness {
  private readonly credentials;
  private readonly fetch;
  private readonly models;
  private cached;
  private pending;
  constructor(credentials: OpenAICodexCredentialStore, fetch: typeof globalThis.fetch);
  readonly check: (signal: AbortSignal) => Promise<boolean>;
  /** Expire the current verification when the account changes or search rejects its credential. */
  reset(): void;
  private readAccount;
  private probe;
}
declare module "@deepseek-ai/cordis" {
  interface Context {
    /** Provider-owned account and preference service for optional front doors. */
    openAICodex: OpenAICodexService;
  }
}
/** Initial settings contributed by the bundle configuration. */
interface OpenAICodexServiceOptions extends ImageToolPreferences, ResponseApiPreferences, ContextWindowPreferences, FastModePreferences, ProxyPreferences {
  credentialFile?: string;
  credentialRefresh?: OpenAICodexCredentialRefresh;
  credentials?: OpenAICodexCredentialStore;
  /** Shared account verification used by Codex search admission. */
  searchReadiness?: WebRunReadiness;
  onAccountChanged?: () => void;
  settingsNamespace?: string;
  models?: string[] | undefined;
  automaticModelSelection?: boolean;
  modelContextWindows?: Record<string, number | null> | undefined;
  useCodexSearch?: boolean;
  modelCatalog: readonly ModelCatalogEntry[] | (() => readonly ModelCatalogEntry[]);
}
/**
 * One provider-owned host service shared by Web routes and terminal adapters.
 * Credentials and live policy stay singletons even when several front doors are mounted.
 */
declare class OpenAICodexService {
  readonly settingsNamespace: string;
  readonly credentials: OpenAICodexCredentialStore;
  readonly policy: ImageToolPolicy;
  readonly proxy: OpenAICodexProxyTransport;
  private readonly stopProxyWatch;
  private readonly searchReadiness;
  private readonly onAccountChanged;
  private readonly usageWatchers;
  private readonly observedWindows;
  private usageCache;
  private usageAccount;
  private usageGeneration;
  private observationRevision;
  private liveUsageExpiresAt;
  private usageReadStartedAt;
  private fullUsage;
  private lastUsage;
  constructor(options: OpenAICodexServiceOptions);
  /** Bind browser writes to the owning plugin entry in the active profile. */
  attachSettings(ctx: Context, namespace: string, owner: Context["fiber"]): void;
  /** Accept values committed in place by Harness's volatile configuration path. */
  refreshSettings(options: Partial<OpenAICodexServiceOptions>): void;
  /** Report the current Codex search preference for host-side tool selection. */
  searchEnabled(): boolean;
  /** Verify readiness through the shared Codex search readiness cache. */
  searchReady(signal?: AbortSignal): Promise<boolean>;
  /** Start the provider-native OAuth lifecycle. */
  login(interaction: AuthInteraction): Promise<void>;
  /** Clear the selected credential; explicit shared files affect their other consumers too. */
  logout(): Promise<void>;
  /** Invalidate account-bound state after a front door writes or clears credentials. */
  accountChanged(): void;
  private clearUsage;
  /** Read non-secret authentication metadata. */
  authStatus(): Promise<OpenAICodexAuthStatus>;
  /** Read current subscription limits without issuing a model request. */
  usage(): Promise<OpenAICodexUsage>;
  /** Subscribe to changes from in-band usage data or a changed account. */
  watchUsage(listener: () => void): () => void;
  private notifyUsage;
  /** Accept rate-limit windows returned in first-party Responses HTTP headers. */
  observeResponseHeaders(headers: Headers, accountId: string): Promise<void>;
  /** Accept rate-limit windows in a first-party Responses WebSocket control frame. */
  observeWebSocketEvent(event: unknown, accountId: string): Promise<void>;
  private storedAccountId;
  private syncUsageAccount;
  private observeUsage;
  private mergedUsage;
  imagePreferences(): ImageToolPreferences;
  updateImagePreferences(patch: Partial<ImageToolPreferences>): Promise<ImageToolPreferences>;
  searchPreferences(): SearchPreferences;
  responsePreferences(): ResponseApiPreferences;
  updateResponsePreferences(patch: Partial<ResponseApiPreferences>): Promise<ResponseApiPreferences>;
  contextWindowPreferences(): ContextWindowPreferences;
  updateContextWindowPreferences(patch: Partial<ContextWindowPreferences>): Promise<ContextWindowPreferences>;
  fastModePreferences(): FastModePreferences;
  updateFastModePreferences(patch: Partial<FastModePreferences>): Promise<FastModePreferences>;
  modelCatalogSettings(): ModelCatalogSettings;
  proxyPreferences(): ProxyPreferences;
  updateProxyPreferences(patch: Partial<ProxyPreferences>): Promise<ProxyPreferences>;
  dispose(): Promise<void>;
}
declare const COMPATIBILITY_SCHEMA_VERSION: 1;
declare const COMPATIBILITY_PACKAGES: readonly ["@deepseek-ai/dsh-llm", "@deepseek-ai/dsh-llm-pi-ai", "@earendil-works/pi-ai"];
type CompatibilityPackageName = (typeof COMPATIBILITY_PACKAGES)[number];
type CompatibilityStatus = 'compatible' | 'incompatible' | 'unknown';
interface CompatibilityEntry {
  supported: string;
  installed: string | null;
  status: CompatibilityStatus;
}
interface CompatibilityReport {
  schemaVersion: typeof COMPATIBILITY_SCHEMA_VERSION;
  status: CompatibilityStatus;
  node: CompatibilityEntry;
  packages: Record<CompatibilityPackageName, CompatibilityEntry>;
}
interface CompatibilityEvaluationInput {
  /** Node version to evaluate; defaults to the running process in detectCompatibility. */
  nodeVersion?: string | null;
  /** Alias accepted by callers that already group installed values. */
  node?: string | null;
  /** Installed package versions keyed by package name. */
  packageVersions?: Partial<Record<CompatibilityPackageName, string | null | undefined>>;
  /** Alias accepted by callers that already group installed values. */
  packages?: Partial<Record<CompatibilityPackageName, string | null | undefined>>;
  /** Nested installed values are useful when feeding a captured diagnostic fixture. */
  installed?: {
    node?: string | null;
    packages?: Partial<Record<CompatibilityPackageName, string | null | undefined>>;
  };
}
interface CompatibilityDetectionOptions extends CompatibilityEvaluationInput {
  /** Test seam for package metadata resolution; no package paths are returned. */
  readPackageVersion?: (name: CompatibilityPackageName) => string | null | undefined | Promise<string | null | undefined>;
}
/** Inputs that are safe to obtain without booting OAuth. */
interface OpenAICodexDiagnosticOptions {
  /** Credential pathname to inspect through metadata only. */
  credentialPath?: string;
  /** Provider ids already registered in the active Harness context. */
  providerIds?: readonly string[];
  /** Whether the optional standalone search provider is enabled. */
  enableSearch?: boolean;
  /** Whether the optional image tool is enabled. */
  enableImageTool?: boolean;
  /** Optional pure-function seam for compatibility checks in tests/diagnostic callers. */
  compatibilityOptions?: CompatibilityDetectionOptions;
}
interface OpenAICodexDiagnosticReport {
  package: 'dsh-codex';
  version: string;
  node: string;
  credentialFile: {
    path: string;
    state: 'missing' | 'owner-only' | 'permissions-too-broad' | 'not-a-regular-file' | 'unreadable-metadata';
    mode?: string;
  };
  capabilities: {
    modelProvider: true;
    search: boolean;
    imageTool: boolean;
    changesHarnessDefaultModel: true;
    changesHarnessSearchRoute: false;
  };
  providerConflict: boolean;
  compatibility: CompatibilityReport;
  hints: string[];
}
/** Actionable message for legacy/manual `openai-codex` adapter collisions. */
declare function openAICodexConflictMessage(): string;
/** Fail before the generic registry error so the collision has a migration hint. */
declare function assertNoOpenAICodexProviderConflict(providerIds: readonly string[]): void;
/**
 * Inspect only process and filesystem metadata. This function never opens the
 * OAuth document, refreshes a token, or starts an authorization flow.
 */
declare function diagnoseOpenAICodex(options?: OpenAICodexDiagnosticOptions): Promise<OpenAICodexDiagnosticReport>;
/** Process-local, per-session OpenAI Codex Fast Mode state. */
/** Maximum number of enabled sessions retained by one plugin instance. */
declare const OPENAI_CODEX_FAST_MODE_MAX_SESSIONS = 256;
/** Maximum UTF-16 code units accepted for an opaque DSH session id. */
declare const OPENAI_CODEX_FAST_MODE_MAX_SESSION_ID_LENGTH = 256;
/**
 * Validate the opaque session identity used by the Fast Mode registry.
 *
 * The registry deliberately does not interpret or normalize session ids.  It
 * only rejects values that cannot safely serve as a bounded map key.
 */
declare function isFastModeSessionId(value: unknown): value is string;
/**
 * In-memory Fast Mode registry.  Entries are positive-only: disabling a
 * session removes its key, and an insertion over the bound evicts the least
 * recently touched key.  A new plugin instance starts with an empty map.
 */
declare class FastModeRegistry {
  private readonly maxSessions;
  private readonly enabledSessions;
  constructor(maxSessions?: number);
  /** Number of currently enabled sessions. */
  get size(): number;
  /** Read one session without exposing the map or any credential state. */
  isEnabled(sessionId: unknown): boolean;
  /** Alias useful to callers that model this as a boolean setting. */
  get(sessionId: unknown): boolean;
  /** Enable or disable exactly one opaque session id. */
  set(sessionId: unknown, enabled: boolean): void;
  /** Explicitly named alias for callers that avoid boolean-setting verbs. */
  setEnabled(sessionId: unknown, enabled: boolean): void;
  /** Disable one session and forget its key. */
  delete(sessionId: unknown): void;
  /** Remove all process-local state during an explicit lifecycle teardown. */
  clear(): void;
}
/** Node-free Fast Mode route constants shared by Host and browser halves. */
/** GET/POST endpoint for one conversation's process-local Fast Mode state. */
declare const OPENAI_CODEX_FAST_MODE_PATH = "/plugins/dsh-openai-codex/fast-mode";
declare const WEB_RUN_TOOL_NAME = "web_run";
/** Stable Cordis plugin name. */
declare const name = "llm-openai-codex";
/** LLM and web registries required by the composite plugin. */
declare const inject: string[];
/** Composite model and standalone-search configuration. */
interface Config {
  /** Absolute shared OAuth JSON path; omitted to retain independent dsh storage. */
  credentialFile?: string;
  /** Set to `external` when another process owns refresh-token writes. */
  credentialRefresh?: "external";
  /** Set to `external` when the host owns search tool admission and failure recovery. */
  searchPolicy?: OpenAICodexSearchPolicy;
  /** Model ids advertised by the provider; omitted to advertise the full catalog. */
  models?: string[];
  /** Automatically show the newest model in each managed GPT family. */
  automaticModelSelection?: boolean;
  /** Client-side model context capacity in tokens; omitted to keep provider defaults. */
  contextWindow?: number | null;
  /** Per-model context capacities in tokens. */
  modelContextWindows?: Record<string, number | null>;
  /** Model used for auxiliary standalone searches. */
  searchModel?: string;
  /** Enable the Codex web_run tool when the account can authenticate. */
  useCodexSearch?: boolean;
  /** Cached, indexed, or live web access. */
  searchMode?: OpenAICodexSearchMode;
  /** Amount of search context returned by the provider. */
  searchContextSize?: OpenAICodexSearchContextSize;
  /** Maximum generated tokens returned by the standalone search endpoint. */
  searchMaxOutputTokens?: number;
  /** Allow non-Codex vision models to call imagegen. */
  shareImagegenWithOtherModels?: boolean;
  /** GPT Image backend used by imagegen. */
  imageGenerationModel?: string;
  imageGenerationService?: ImageGenerationService;
  /** Workspace file output (default) or attachment-only delivery for imagegen. */
  imagegenOutput?: ImagegenOutput;
  /** Summary style for new Codex model requests. */
  reasoningSummary?: ReasoningSummary;
  /** Use Codex V2 Responses compaction for Harness compaction calls. */
  useNativeCompaction?: boolean;
  /** Force the priority service tier on every Codex session. */
  fastModeDefault?: boolean;
  /** How this plugin applies its proxy URL. */
  proxyMode?: OpenAICodexProxyMode;
  /** HTTP(S) proxy URL; empty uses the launch environment. */
  proxyUrl?: string;
}
type ModelContextWindows = Record<string, number | null>;
declare const Config: z<Schemastery.ObjectS<NoInfer<{
  credentialFile: z<string | undefined, string | undefined, "plain">;
  credentialRefresh: z<"external" | undefined, "external" | undefined, "plain">;
  searchPolicy: z<"external" | undefined, "external" | undefined, "plain">;
  models: z<NoInfer<string[] | undefined>, NoInfer<string[] | undefined>, "volatile">;
  automaticModelSelection: z<boolean, boolean, "volatile-defined">;
  contextWindow: z<number | null, number | null, "volatile-defined">;
  modelContextWindows: z<ModelContextWindows, ModelContextWindows, "volatile-defined">;
  searchModel: z<string, string, "defined">;
  useCodexSearch: z<boolean, boolean, "volatile-defined">;
  searchMode: z<"cached" | "indexed" | "live", "cached" | "indexed" | "live", "defined">;
  searchContextSize: z<"low" | "medium" | "high", "low" | "medium" | "high", "defined">;
  searchMaxOutputTokens: z<number, number, "defined">;
  shareImagegenWithOtherModels: z<boolean, boolean, "volatile-defined">;
  imageGenerationModel: z<string, string, "volatile-defined">;
  imageGenerationService: z<"subscription" | "api-key", "subscription" | "api-key", "volatile-defined">;
  imagegenOutput: z<"workspace" | "attachment", "workspace" | "attachment", "defined">;
  reasoningSummary: z<"auto" | "concise" | "detailed" | "none", "auto" | "concise" | "detailed" | "none", "volatile-defined">;
  useNativeCompaction: z<boolean, boolean, "volatile-defined">;
  fastModeDefault: z<boolean, boolean, "volatile-defined">;
  proxyMode: z<"off" | "scoped" | "global", "off" | "scoped" | "global", "volatile-defined">;
  proxyUrl: z<string, string, "volatile-defined">;
}>>, Schemastery.ObjectT<NoInfer<{
  credentialFile: z<string | undefined, string | undefined, "plain">;
  credentialRefresh: z<"external" | undefined, "external" | undefined, "plain">;
  searchPolicy: z<"external" | undefined, "external" | undefined, "plain">;
  models: z<NoInfer<string[] | undefined>, NoInfer<string[] | undefined>, "volatile">;
  automaticModelSelection: z<boolean, boolean, "volatile-defined">;
  contextWindow: z<number | null, number | null, "volatile-defined">;
  modelContextWindows: z<ModelContextWindows, ModelContextWindows, "volatile-defined">;
  searchModel: z<string, string, "defined">;
  useCodexSearch: z<boolean, boolean, "volatile-defined">;
  searchMode: z<"cached" | "indexed" | "live", "cached" | "indexed" | "live", "defined">;
  searchContextSize: z<"low" | "medium" | "high", "low" | "medium" | "high", "defined">;
  searchMaxOutputTokens: z<number, number, "defined">;
  shareImagegenWithOtherModels: z<boolean, boolean, "volatile-defined">;
  imageGenerationModel: z<string, string, "volatile-defined">;
  imageGenerationService: z<"subscription" | "api-key", "subscription" | "api-key", "volatile-defined">;
  imagegenOutput: z<"workspace" | "attachment", "workspace" | "attachment", "defined">;
  reasoningSummary: z<"auto" | "concise" | "detailed" | "none", "auto" | "concise" | "detailed" | "none", "volatile-defined">;
  useNativeCompaction: z<boolean, boolean, "volatile-defined">;
  fastModeDefault: z<boolean, boolean, "volatile-defined">;
  proxyMode: z<"off" | "scoped" | "global", "off" | "scoped" | "global", "volatile-defined">;
  proxyUrl: z<string, string, "volatile-defined">;
}>>, "plain">;
declare function apply(ctx: Context, config: Config): void;
export { Config, type ContextWindowPreferences, DEFAULT_CONTEXT_WINDOW_PREFERENCES, DEFAULT_FAST_MODE_PREFERENCES, DEFAULT_IMAGE_TOOL_PREFERENCES, DEFAULT_OPENAI_CODEX_IMAGE_MODEL, DEFAULT_OPENAI_CODEX_SEARCH_CONTEXT_SIZE, DEFAULT_OPENAI_CODEX_SEARCH_MAX_OUTPUT_TOKENS, DEFAULT_OPENAI_CODEX_SEARCH_MODE, DEFAULT_OPENAI_CODEX_SEARCH_MODEL, DEFAULT_PROXY_PREFERENCES, DEFAULT_RESPONSE_API_PREFERENCES, DEFAULT_SEARCH_PREFERENCES, type FastModePreferences, FastModeRegistry, IMAGEGEN_OUTPUT_MODES, IMAGEGEN_TOOL_NAME, ImageToolPolicy, type ImageToolPreferences, type ImagegenOutput, OPENAI_CODEX_AUTH_FILENAME, OPENAI_CODEX_BASE_URL, OPENAI_CODEX_EXTERNAL_REFRESH_CODE, OPENAI_CODEX_EXTERNAL_REFRESH_MESSAGE, OPENAI_CODEX_EXTERNAL_REFRESH_READ_ONLY_MESSAGE, OPENAI_CODEX_EXTERNAL_REFRESH_SIGN_IN_UNAVAILABLE_MESSAGE, OPENAI_CODEX_FAST_MODE_MAX_SESSIONS, OPENAI_CODEX_FAST_MODE_MAX_SESSION_ID_LENGTH, OPENAI_CODEX_FAST_MODE_PATH, OPENAI_CODEX_IMAGE_EDITS_URL, OPENAI_CODEX_IMAGE_GENERATIONS_URL, OPENAI_CODEX_IMAGE_MODEL, OPENAI_CODEX_IMAGE_MODELS, OPENAI_CODEX_PROVIDER, OPENAI_CODEX_REAUTH_REQUIRED_CODE, OPENAI_CODEX_REAUTH_REQUIRED_MESSAGE, OPENAI_CODEX_SEARCH_MODEL_REQUEST_EVENT, OPENAI_CODEX_SEARCH_PROVIDER, OPENAI_CODEX_SEARCH_URL, OPENAI_CODEX_USAGE_URL, type OpenAICodexAuthStatus, type OpenAICodexCredentialRefresh, type OpenAICodexCredentialRefreshResult, OpenAICodexCredentialStore, type OpenAICodexCredentialStoreOptions, type OpenAICodexCredits, type OpenAICodexDiagnosticOptions, type OpenAICodexDiagnosticReport, OpenAICodexExternalRefreshError, OpenAICodexImageClient, type OpenAICodexImageModel, type OpenAICodexIndividualLimit, type OpenAICodexProxyMode, OpenAICodexProxyTransport, type OpenAICodexRateLimit, type OpenAICodexRateLimitWindow, OpenAICodexReauthRequiredError, type OpenAICodexSearchContextSize, type OpenAICodexSearchMode, type OpenAICodexSearchPolicy, OpenAICodexSearchProvider, type OpenAICodexSearchProviderOptions, type OpenAICodexSearchRequestRecord, OpenAICodexService, type OpenAICodexServiceOptions, type OpenAICodexUsage, type ProxyPreferences, type ResponseApiPreferences, type SearchPreferences, WEB_RUN_TOOL_NAME, apply, assertNoOpenAICodexProviderConflict, diagnoseOpenAICodex, inject, installOpenAICodexSearchEvent, isFastModeSessionId, isOpenAICodexExternalRefreshError, isOpenAICodexImageModel, isOpenAICodexReauthRequiredError, loginOpenAICodex, logoutOpenAICodex, mapOpenAICodexSearchResponse, name, normalizeProxyUrl, openAICodexAuthPath, openAICodexAuthStatus, openAICodexConflictMessage, parseOpenAICodexUsage, readOpenAICodexRateLimits, refreshOpenAICodexCredential };