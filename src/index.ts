// Modified by iBobby from Yan-Zero/dsh-codex (Apache-2.0). See docs/THIRD_PARTY_NOTICES.md.
/**
 * Optional OpenAI Codex subscription bundle with ChatGPT OAuth, Codex models,
 * standalone search, browser settings, and vision-aware image input.
 * @module dsh-codex
 */

import type { Context, Volatile } from "@deepseek-ai/cordis";
import { randomUUID } from "node:crypto";
import { WebError } from "@deepseek-ai/dsh-web";
import z from "@deepseek-ai/schemastery";
import type {} from "@deepseek-ai/dsh-attachment";
import type {} from "@deepseek-ai/dsh-agent";
import type {} from "@deepseek-ai/dsh-session";
import type {} from "@deepseek-ai/dsh-host-webserver";
import type {} from "@deepseek-ai/dsh-tools";
import type {} from "@deepseek-ai/dsh-fs";
import type {} from "@deepseek-ai/dsh-settings";
import type {} from "@deepseek-ai/cordis-plugin-loader";
import type { AdapterRegistrationHandle } from "@deepseek-ai/dsh-llm";
import {
  createOpenAICodexAdapter,
  createOpenAICodexModelProvider,
  openAICodexModelCatalog,
} from "./adapter.ts";
import { registerOpenAICodexAuthRoutes } from "./auth-routes.ts";
import { MediaLibrary } from "./media-library.ts";
import { installMedia } from "./media.ts";
import { installMediaSkills } from "./media-skills.ts";
import { imagegenTool } from "./imagegen.ts";
import { DEFAULT_AUTOMATIC_MODEL_SELECTION, DEFAULT_SEARCH_PREFERENCES, ImageToolPolicy } from "./tool-policy.ts";
import { FastModeRegistry } from "./fast-mode.ts";
import { webRunTool } from "./web-run.ts";
import { installWebRunPolicy } from "./web-run-policy.ts";
import type { OpenAICodexSearchPolicy } from "./web-run-policy.ts";
import { WebRunReadiness } from "./web-run-readiness.ts";
import { ASTRA_MEDIA_MODEL, getOpenAICodexModelCapabilities } from "./model-catalog.ts";
import { installReasoningUpdates } from "./reasoning-updates.ts";
import { DEFAULT_REASONING_SUMMARY, REASONING_SUMMARIES } from "./reasoning-summary.ts";
import type { ReasoningSummary } from "./reasoning-summary.ts";
import { assertNoOpenAICodexProviderConflict } from "./doctor.ts";
import {
  installOpenAICodexSearchEvent,
} from "./search-event.ts";

export {
  IMAGEGEN_TOOL_NAME,
  OPENAI_CODEX_IMAGE_EDITS_URL,
  OPENAI_CODEX_IMAGE_GENERATIONS_URL,
  OPENAI_CODEX_IMAGE_MODEL,
  OpenAICodexImageClient,
} from "./imagegen.ts";
export {
  DEFAULT_CONTEXT_WINDOW_PREFERENCES,
  DEFAULT_FAST_MODE_PREFERENCES,
  DEFAULT_IMAGE_TOOL_PREFERENCES,
  DEFAULT_RESPONSE_API_PREFERENCES,
  DEFAULT_SEARCH_PREFERENCES,
  ImageToolPolicy,
} from "./tool-policy.ts";
export type {
  ContextWindowPreferences,
  FastModePreferences,
  ImageToolPreferences,
  ResponseApiPreferences,
  SearchPreferences,
} from "./tool-policy.ts";
export {
  isOpenAICodexReauthRequiredError,
  OPENAI_CODEX_REAUTH_REQUIRED_CODE,
  OPENAI_CODEX_REAUTH_REQUIRED_MESSAGE,
  OPENAI_CODEX_USAGE_URL,
  OpenAICodexReauthRequiredError,
  parseOpenAICodexUsage,
  readOpenAICodexRateLimits,
} from "./usage.ts";
export type {
  OpenAICodexCredits,
  OpenAICodexIndividualLimit,
  OpenAICodexRateLimit,
  OpenAICodexRateLimitWindow,
  OpenAICodexUsage,
} from "./usage.ts";
export {
  installOpenAICodexSearchEvent,
  OPENAI_CODEX_SEARCH_MODEL_REQUEST_EVENT,
} from "./search-event.ts";
import {
  DEFAULT_OPENAI_CODEX_SEARCH_CONTEXT_SIZE,
  DEFAULT_OPENAI_CODEX_SEARCH_MAX_OUTPUT_TOKENS,
  DEFAULT_OPENAI_CODEX_SEARCH_MODE,
  DEFAULT_OPENAI_CODEX_SEARCH_MODEL,
} from "./search.ts";
import type {
  OpenAICodexSearchContextSize,
  OpenAICodexSearchMode,
} from "./search.ts";
import { OpenAICodexCredentialStore, OPENAI_CODEX_PROVIDER } from "./store.ts";
import { OpenAICodexService } from "./service.ts";
import { DEFAULT_PROXY_PREFERENCES } from "./proxy.ts";
import type { OpenAICodexProxyMode } from "./proxy.ts";
import {
  DEFAULT_OPENAI_CODEX_IMAGE_MODEL,
  IMAGE_GENERATION_SERVICES,
  IMAGEGEN_OUTPUT_MODES,
  IMAGE_MODEL_SLUG_PATTERN,
} from "./image-model.ts";
import type { ImageGenerationService, ImagegenOutput } from "./image-model.ts";

export { OpenAICodexService } from "./service.ts";
export type { OpenAICodexServiceOptions } from "./service.ts";
export {
  DEFAULT_PROXY_PREFERENCES,
  normalizeProxyUrl,
  OpenAICodexProxyTransport,
} from "./proxy.ts";
export type { OpenAICodexProxyMode, ProxyPreferences } from "./proxy.ts";
export {
  DEFAULT_OPENAI_CODEX_IMAGE_MODEL,
  IMAGEGEN_OUTPUT_MODES,
  OPENAI_CODEX_IMAGE_MODELS,
  isOpenAICodexImageModel,
} from "./image-model.ts";
export type { ImagegenOutput, OpenAICodexImageModel } from "./image-model.ts";

export {
  assertNoOpenAICodexProviderConflict,
  diagnoseOpenAICodex,
  openAICodexConflictMessage,
} from "./doctor.ts";
export type {
  OpenAICodexDiagnosticOptions,
  OpenAICodexDiagnosticReport,
} from "./doctor.ts";
export {
  FastModeRegistry,
  isFastModeSessionId,
  OPENAI_CODEX_FAST_MODE_MAX_SESSIONS,
  OPENAI_CODEX_FAST_MODE_MAX_SESSION_ID_LENGTH,
} from "./fast-mode.ts";
export { OPENAI_CODEX_FAST_MODE_PATH } from "./fast-mode-paths.ts";

export {
  loginOpenAICodex,
  logoutOpenAICodex,
  openAICodexAuthStatus,
  refreshOpenAICodexCredential,
} from "./auth.ts";
export type { OpenAICodexAuthStatus, OpenAICodexCredentialRefreshResult } from "./auth.ts";
export {
  OpenAICodexCredentialStore,
  OPENAI_CODEX_AUTH_FILENAME,
  OPENAI_CODEX_EXTERNAL_REFRESH_CODE,
  OPENAI_CODEX_EXTERNAL_REFRESH_MESSAGE,
  OPENAI_CODEX_EXTERNAL_REFRESH_READ_ONLY_MESSAGE,
  OPENAI_CODEX_EXTERNAL_REFRESH_SIGN_IN_UNAVAILABLE_MESSAGE,
  OPENAI_CODEX_PROVIDER,
  OpenAICodexExternalRefreshError,
  isOpenAICodexExternalRefreshError,
  openAICodexAuthPath,
} from "./store.ts";
export type { OpenAICodexCredentialRefresh, OpenAICodexCredentialStoreOptions } from "./store.ts";
export type { OpenAICodexSearchPolicy } from "./web-run-policy.ts";
export {
  DEFAULT_OPENAI_CODEX_SEARCH_CONTEXT_SIZE,
  DEFAULT_OPENAI_CODEX_SEARCH_MAX_OUTPUT_TOKENS,
  DEFAULT_OPENAI_CODEX_SEARCH_MODE,
  DEFAULT_OPENAI_CODEX_SEARCH_MODEL,
  mapOpenAICodexSearchResponse,
  OpenAICodexSearchProvider,
  OPENAI_CODEX_BASE_URL,
  OPENAI_CODEX_SEARCH_PROVIDER,
  OPENAI_CODEX_SEARCH_URL,
} from "./search.ts";
export { WEB_RUN_TOOL_NAME } from "./web-run.ts";
export type {
  OpenAICodexSearchContextSize,
  OpenAICodexSearchMode,
  OpenAICodexSearchProviderOptions,
  OpenAICodexSearchRequestRecord,
} from "./search.ts";

/** Stable Cordis plugin name. */
export const name = "llm-openai-codex";

/** LLM and web registries required by the composite plugin. */
export const inject = ["llm", "web"];

/** Composite model and standalone-search configuration. */
export interface Config {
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
const modelContextWindowsSchema: z<ModelContextWindows, ModelContextWindows, "volatile-defined"> =
  z.dict(z.union([z.const(null), z.number().step(1).min(1).max(Number.MAX_SAFE_INTEGER)]))
    .default({})
    .volatile();

export const Config = z.object({
  credentialFile: z.union([z.const(undefined), z.string()]),
  credentialRefresh: z.union([z.const(undefined), z.const("external")]),
  searchPolicy: z.union([z.const(undefined), z.const("external")]),
  models: z.union([z.const(undefined), z.array(z.string())]).volatile(),
  automaticModelSelection: z.boolean().default(DEFAULT_AUTOMATIC_MODEL_SELECTION).volatile(),
  contextWindow: z.union([
    z.const(null),
    z.number().step(1).min(1).max(Number.MAX_SAFE_INTEGER),
  ]).default(null).volatile(),
  modelContextWindows: modelContextWindowsSchema,
  searchModel: z.string().default(DEFAULT_OPENAI_CODEX_SEARCH_MODEL),
  useCodexSearch: z.boolean().default(DEFAULT_SEARCH_PREFERENCES.useCodexSearch).volatile(),
  searchMode: z
    .union(["cached", "indexed", "live"] as const)
    .default(DEFAULT_OPENAI_CODEX_SEARCH_MODE),
  searchContextSize: z
    .union(["low", "medium", "high"] as const)
    .default(DEFAULT_OPENAI_CODEX_SEARCH_CONTEXT_SIZE),
  searchMaxOutputTokens: z
    .number()
    .step(1)
    .min(1)
    .default(DEFAULT_OPENAI_CODEX_SEARCH_MAX_OUTPUT_TOKENS),
  shareImagegenWithOtherModels: z.boolean().default(true).volatile(),
  imageGenerationModel: z.string().pattern(IMAGE_MODEL_SLUG_PATTERN).default(DEFAULT_OPENAI_CODEX_IMAGE_MODEL).volatile(),
  imageGenerationService: z.union(IMAGE_GENERATION_SERVICES).default("subscription").volatile(),
  imagegenOutput: z.union(IMAGEGEN_OUTPUT_MODES).default("workspace"),
  reasoningSummary: z.union(REASONING_SUMMARIES).default(DEFAULT_REASONING_SUMMARY).volatile(),
  useNativeCompaction: z.boolean().default(false).volatile(),
  fastModeDefault: z.boolean().default(false).volatile(),
  proxyMode: z
    .union(["off", "scoped", "global"] as const)
    .default(DEFAULT_PROXY_PREFERENCES.proxyMode)
    .volatile(),
  proxyUrl: z.string().default(DEFAULT_PROXY_PREFERENCES.proxyUrl).volatile(),
});

/**
 * Register the `openai-codex` LLM route and standalone web-search provider
 * with one provider-native OAuth credential store.
 * @param ctx - plugin context carrying the LLM and web registries plus optional agent and attachment services.
 * @param config - standalone-search model, access mode, context size, and output budget.
 */
function liveValue<T>(value: T | undefined, fallback: T): T {
  const candidate = value as T | Volatile<T> | undefined;
  if (
    typeof candidate === "object" &&
    candidate !== null &&
    "get" in candidate &&
    typeof candidate.get === "function"
  ) {
    return (candidate.get() ?? fallback) as T;
  }
  return (candidate ?? fallback) as T;
}

export function apply(ctx: Context, config: Config): void {
  installOpenAICodexSearchEvent();
  const settingsNamespace = (ctx.fiber as unknown as {
    entry?: { options?: { id?: string } };
  }).entry?.options?.id ?? name;
  const credentials = new OpenAICodexCredentialStore(
    config.credentialFile,
    config.credentialRefresh === "external" ? { credentialRefresh: "external" } : {},
  );
  const localSearchCredentialReady = async (signal?: AbortSignal): Promise<boolean> => {
    signal?.throwIfAborted();
    try {
      const credential = await credentials.read(OPENAI_CODEX_PROVIDER);
      signal?.throwIfAborted();
      return credential?.type === "oauth" && credential.expires > Date.now();
    } catch (error) {
      if (signal?.aborted) throw error;
      return false;
    }
  };
  const modelProvider = createOpenAICodexModelProvider((input, init) => service.proxy.fetch(input, init), credentials);
  let refreshMedia: (() => void) | undefined;
  let refreshMediaSkills: (() => void) | undefined;
  let refreshSearch: (() => void) | undefined;
  const searchReadiness: WebRunReadiness = new WebRunReadiness(credentials, (input, init) => service.proxy.fetch(input, init));
  let registration: AdapterRegistrationHandle | undefined;
  const announceCatalog = (): void => {
    registration?.replace([OPENAI_CODEX_PROVIDER]);
    refreshMedia?.();
    refreshMediaSkills?.();
  };
  const refreshCatalog = async (etag?: string): Promise<void> => {
    if (await modelProvider.refreshCatalog(etag)) announceCatalog();
  };
  const livePreferences = () => ({
    models: liveValue(config.models, undefined),
    automaticModelSelection: liveValue(config.automaticModelSelection, DEFAULT_AUTOMATIC_MODEL_SELECTION),
    contextWindow: liveValue(config.contextWindow, null),
    modelContextWindows: liveValue(config.modelContextWindows, undefined),
    useCodexSearch: liveValue(config.useCodexSearch, DEFAULT_SEARCH_PREFERENCES.useCodexSearch),
    shareImagegenWithOtherModels: liveValue(config.shareImagegenWithOtherModels, true),
    imageGenerationModel: liveValue(config.imageGenerationModel, DEFAULT_OPENAI_CODEX_IMAGE_MODEL),
    imageGenerationService: liveValue(config.imageGenerationService, "subscription"),
    reasoningSummary: liveValue(config.reasoningSummary, DEFAULT_REASONING_SUMMARY),
    useNativeCompaction: liveValue(config.useNativeCompaction, false),
    fastModeDefault: liveValue(config.fastModeDefault, false),
    proxyMode: liveValue(config.proxyMode, DEFAULT_PROXY_PREFERENCES.proxyMode),
    proxyUrl: liveValue(config.proxyUrl, DEFAULT_PROXY_PREFERENCES.proxyUrl),
  });
  const service: OpenAICodexService = new OpenAICodexService({
    credentials,
    searchReadiness,
    onAccountChanged() {
      searchReadiness.reset();
      refreshSearch?.();
      modelProvider.invalidateCatalog();
      if (registration !== undefined) {
        adapter.resetResponses();
        announceCatalog();
      }
      void refreshCatalog();
    },
    settingsNamespace,
    modelCatalog: () => openAICodexModelCatalog(modelProvider),
    ...livePreferences(),
  });
  const imageTools = service.policy;
  const fastMode = new FastModeRegistry();
  assertNoOpenAICodexProviderConflict(
    ctx.llm.listProviders().map((provider) => provider.id)
  );
  ctx.provide("openAICodex", service);
  ctx.effect(
    () => async () => {
      searchReadiness.reset();
      await service.dispose();
    },
    "dsh-openai-codex: proxy transport"
  );
  ctx.inject(["settings"], (settingsCtx) => {
    service.attachSettings(settingsCtx, settingsNamespace, ctx.fiber);
  });
  ctx.on("loader/volatile-update", () => {
    service.refreshSettings(livePreferences());
    announceCatalog();
  });
  const turns = new Map<string, { turn: string; step: string }>();
  ctx.on('agent/pre-step', ({ agent, turn, step, modelSelection }, next) => {
    if (modelSelection.provider === OPENAI_CODEX_PROVIDER) {
      turns.set(String(agent.session.id), { turn: String(turn), step: `${turn}:${step}` });
    }
    return next();
  });
  ctx.on('agent/status', ({ agent, status }) => {
    if (status === 'idle') turns.delete(String(agent.session.id));
  });
  installReasoningUpdates(ctx, name => {
    const model = modelProvider.getModels().find(entry => entry.id === name);
    return getOpenAICodexModelCapabilities(model).supportsReasoningEffortUpdates ? model : undefined;
  });
  const media = new MediaLibrary(() => ctx.get("attachments"));
  const mediaEnabled = () => modelProvider.getModels().some(model => model.id === ASTRA_MEDIA_MODEL
    && model.input.includes("image") && getOpenAICodexModelCapabilities(model).supportsAudio);
  const adapter = createOpenAICodexAdapter(
    credentials,
    () => ctx.get("attachments"),
    () => imageTools.responseApiSnapshot(),
    fastMode,
    () => imageTools.modelCatalogSnapshot().models,
    () => imageTools.contextWindowSnapshot().contextWindow,
    service.proxy.fetch,
    () => imageTools.fastModeSnapshot().fastModeDefault,
    modelProvider,
    {
      refreshCatalog,
      expandMedia: (body, model, session, signal) => mediaEnabled() ? media.expand(body, model, session, signal) : Promise.resolve(body),
      modelContextWindows: () => imageTools.modelContextWindows(),
      readCompactionSelection: sessionId => ctx.get("agents")?.get(sessionId)?.model.current(),
      getTurnId: sessionId => turns.get(sessionId)?.turn,
      getRetryScope: sessionId => turns.get(sessionId)?.step,
      getWebSocketDispatcher: service.proxy.webSocketDispatcher,
      onResponseHeaders: (headers, accountId) => { void service.observeResponseHeaders(headers, accountId); },
      onWebSocketEvent: (event, accountId) => { void service.observeWebSocketEvent(event, accountId); },
      onModelsEtag: (etag, accountId) => {
        void credentials.read(OPENAI_CODEX_PROVIDER).then(credential => {
          if (credential?.type === 'oauth' && credential.accountId === accountId) return refreshCatalog(etag);
        }).catch(() => undefined);
      },
    },
  );
  ctx.on('agent/created', ({ agent, signal }) => {
    const model = agent.model.current();
    if (model?.provider === OPENAI_CODEX_PROVIDER) {
      adapter.startResponseSession(String(agent.session.id), model.model, signal);
    }
    return undefined;
  });
  ctx.on('agent/disposed', ({ agent }) => {
    const sessionId = String(agent.session.id);
    turns.delete(sessionId);
    adapter.endResponseSession(sessionId);
  });
  ctx.on('agent/request-error', ({ agent, provider, turn, step, signal, failure }, next) => {
    if (!signal.aborted && provider === OPENAI_CODEX_PROVIDER &&
        failure.message.includes('Codex WebSocket connection failed:') &&
        adapter.takeResponseRetry(String(agent.session.id), `${turn}:${step}`)) {
      return Promise.resolve({ kind: 'retry' as const });
    }
    return next();
  }, { prepend: true });
  registration = ctx.llm.registerAdapter([OPENAI_CODEX_PROVIDER], adapter);
  ctx.effect(() => () => {
    registration = undefined;
    modelProvider.invalidateCatalog();
    adapter.closeResponses();
  }, 'dsh-openai-codex: Responses runtime');
  ctx.inject(["tools", "agents"], (toolCtx) => {
    const refresh = installWebRunPolicy(toolCtx, {
      enabled: () => service.searchPreferences().useCodexSearch,
      ready: searchReadiness.check,
      localReady: localSearchCredentialReady,
      ...(config.searchPolicy === "external" ? { searchPolicy: "external" as const } : {}),
      createTool: onRequestError => webRunTool({
        credentials,
        fetch: service.proxy.fetch,
        model: config.searchModel ?? DEFAULT_OPENAI_CODEX_SEARCH_MODEL,
        mode: config.searchMode ?? DEFAULT_OPENAI_CODEX_SEARCH_MODE,
        contextSize: config.searchContextSize ?? DEFAULT_OPENAI_CODEX_SEARCH_CONTEXT_SIZE,
        maxOutputTokens: config.searchMaxOutputTokens ?? DEFAULT_OPENAI_CODEX_SEARCH_MAX_OUTPUT_TOKENS,
        resolveRequestId: () => String(toolCtx.agents.currentInitiator()?.session.id ?? randomUUID()),
        onRequestError(execution, error) {
          onRequestError(execution);
          if (error instanceof WebError && error.code === "WEB_PROVIDER_CREDENTIAL_MISSING") searchReadiness.reset();
        },
      }),
    });
    const notify = () => { void refresh().catch(error => toolCtx.logger.warn("Codex search readiness failed", error)); };
    refreshSearch = notify;
    toolCtx.effect(() => {
      const stop = service.policy.watchSearch(notify);
      return () => { stop(); if (refreshSearch === notify) refreshSearch = undefined; };
    }, "dsh-openai-codex: search preferences");
  });
  ctx.inject(["webServer"], (webCtx) =>
    registerOpenAICodexAuthRoutes(
      webCtx,
      credentials,
      undefined,
      fastMode,
      imageTools,
      service,
      service.proxy.fetch,
      () => service.proxy.apply(),
      refreshCatalog,
    )
  );
  ctx.inject(["skills", "agents"], (skillCtx) => {
    refreshMediaSkills = installMediaSkills(skillCtx, mediaEnabled, refreshCatalog);
    skillCtx.effect(() => () => { refreshMediaSkills = undefined; }, "dsh-codex: media skill visibility");
  });
  ctx.inject(["tools", "fs", "attachments", "agents", "workingDirectory"], (mediaCtx) => {
    refreshMedia = installMedia(mediaCtx, mediaEnabled, media, refreshCatalog);
    mediaCtx.effect(() => () => { refreshMedia = undefined; }, "dsh-codex: media visibility");
  });
  ctx.inject(["tools", "fs", "attachments"], (toolCtx) => {
    toolCtx.tools.register(
      imagegenTool(toolCtx, credentials, imageTools, service.proxy.fetch, config.imagegenOutput ?? "workspace")
    );
  });
}
