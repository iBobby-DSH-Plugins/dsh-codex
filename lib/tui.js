import { c as OPENAI_CODEX_IMAGE_MODELS, n as REASONING_SUMMARIES } from "./reasoning-summary-BGrmWuPu.js";
// src/codex-command.ts
const CODEX_HELP = [
	"Usage: /codex <status|login|logout|usage|config|set>",
	"  /codex status",
	"  /codex login [browser|device]",
	"  /codex logout",
	"  /codex usage",
	"  /codex config",
	"  /codex set <imagegen-other-models|native-compaction> <on|off>"
].join("\n");
function node(name, en, zh) {
	return {
		name,
		description: en,
		descriptions: {
			en,
			zh
		}
	};
}
const ACTIONS = [
	node("status", "Show the ChatGPT sign-in state", "查看 ChatGPT 登录状态"),
	node("login", "Get a browser URL or device code for ChatGPT sign-in", "获取 ChatGPT 浏览器登录链接或设备码"),
	node("logout", "Remove the dsh Codex credential", "移除 dsh Codex 登录凭据"),
	node("usage", "Show current Codex usage limits", "查看当前 Codex 用量限制"),
	node("config", "Show live Codex settings", "查看 Codex 实时配置"),
	node("set", "Change one live Codex setting", "修改一项 Codex 实时配置")
];
const SETTINGS = [node("imagegen-other-models", "Allow other vision models to call imagegen", "允许其他视觉模型调用 imagegen"), node("native-compaction", "Use Codex V2 Responses compaction", "使用 Codex V2 Responses 压缩")];
const BOOLEAN_VALUES = [node("on", "Enable this setting", "启用此设置"), node("off", "Disable this setting", "关闭此设置")];
const LOGIN_METHODS = [node("browser", "Sign in through a browser callback", "通过浏览器回调登录"), node("device", "Sign in with a device code", "使用设备码登录")];
function codexSubcommands(path) {
	if (path.length === 1 && path[0] === "codex") return ACTIONS;
	if (path.length === 2 && path[0] === "codex" && path[1] === "login") return LOGIN_METHODS;
	if (path.length === 2 && path[0] === "codex" && path[1] === "set") return SETTINGS;
	if (path.length === 3 && path[0] === "codex" && path[1] === "set" && SETTINGS.some((setting) => setting.name === path[2])) return BOOLEAN_VALUES;
	return [];
}
function formatCodexUsage(usage) {
	const lines = [];
	for (const limit of usage.rateLimits) {
		const name = limit.name ?? limit.id;
		for (const window of limit.windows) lines.push(`${name} (${window.windowSeconds}s): ${window.remainingPercent.toFixed(1)}% remaining`);
	}
	if (usage.individualLimit !== void 0) lines.push(`Individual limit: ${usage.individualLimit.remainingPercent.toFixed(1)}% remaining (${usage.individualLimit.remaining}/${usage.individualLimit.limit})`);
	if (usage.credits !== void 0) lines.push(`Credits: ${usage.credits.unlimited ? "unlimited" : usage.credits.balance ?? "available"}`);
	return lines.length === 0 ? "OpenAI Codex usage is currently unavailable." : lines.join("\n");
}
function formatTokenCount(tokens) {
	return tokens % 1e3 === 0 ? `${tokens / 1e3}K tokens` : `${tokens} tokens`;
}
function formatProxyUrl(proxyUrl) {
	if (proxyUrl.length === 0) return "environment";
	try {
		const parsed = new URL(proxyUrl);
		return `${parsed.protocol}//${parsed.host}`;
	} catch {
		return "invalid";
	}
}
function formatCodexConfig(service) {
	const image = service.imagePreferences();
	const responses = service.responsePreferences();
	const contextWindow = service.contextWindowPreferences();
	const catalog = service.modelCatalogSettings();
	const proxy = service.proxyPreferences();
	const enabledModels = new Set(catalog.models);
	const models = catalog.availableModels.flatMap((model) => [
		"",
		`model: ${model.name}`,
		`  id: ${model.id}`,
		`  default-window: ${formatTokenCount(model.contextWindow)}`,
		`  enabled: ${enabledModels.has(model.id) ? "on" : "off"}`
	]);
	return [
		`imagegen-other-models: ${image.shareImagegenWithOtherModels ? "on" : "off"}`,
		`imagegen-model: ${image.imageGenerationModel}`,
		`native-compaction: ${responses.useNativeCompaction ? "on" : "off"}`,
		`context-window: ${contextWindow.contextWindow === null ? "provider-default" : `${contextWindow.contextWindow} tokens`}`,
		`proxy-mode: ${proxy.proxyMode}`,
		`proxy-url: ${formatProxyUrl(proxy.proxyUrl)}`,
		...models
	].join("\n");
}
async function updateCodexBooleanSetting(service, key, enabled) {
	switch (key) {
		case "imagegen-other-models":
			await service.updateImagePreferences({ shareImagegenWithOtherModels: enabled });
			return;
		case "native-compaction":
			await service.updateResponsePreferences({ useNativeCompaction: enabled });
			return;
		default: throw new Error(`unknown setting ${JSON.stringify(key)}`);
	}
}
// src/tui-settings.ts
/** Display metadata for dsh-tui's optional SettingsSection service. */
function field(path, kind, en, zh, group, options) {
	return {
		path: [path],
		kind,
		label: en,
		descriptions: {
			en,
			zh
		},
		group,
		...options === void 0 ? {} : { options }
	};
}
/** Settings remains owned by the main plugin's volatile Config namespace. */
function openAICodexTuiSettingsSection(namespace) {
	return {
		ns: namespace,
		title: "OpenAI Codex",
		descriptions: {
			en: "OpenAI Codex",
			zh: "OpenAI Codex"
		},
		groups: [
			{
				id: "models",
				title: "Models and images",
				descriptions: {
					en: "Models and images",
					zh: "模型与图片"
				}
			},
			{
				id: "responses",
				title: "Responses",
				descriptions: {
					en: "Responses",
					zh: "响应"
				}
			},
			{
				id: "network",
				title: "Network",
				descriptions: {
					en: "Network",
					zh: "网络"
				}
			}
		],
		fields: [
			field("shareImagegenWithOtherModels", "boolean", "Share imagegen with other models", "允许其他模型使用生图", "models"),
			field("imageGenerationModel", "select", "Image generation model", "生图模型", "models", OPENAI_CODEX_IMAGE_MODELS.map((model) => ({
				value: model.id,
				label: model.name
			}))),
			{
				...field("contextWindow", "number", "Context window override", "上下文窗口覆盖", "models"),
				hint: "Leave blank to use the provider default (tokens).",
				hintDescriptions: {
					en: "Leave blank to use the provider default (tokens).",
					zh: "留空时使用提供方默认值（token）。"
				},
				format: (value) => typeof value === "number" ? String(value) : "",
				parse: (text) => {
					const value = text.trim();
					if (value === "") return {
						kind: "set",
						value: null
					};
					const parsed = Number(value);
					return Number.isSafeInteger(parsed) && parsed > 0 ? {
						kind: "set",
						value: parsed
					} : void 0;
				}
			},
			field("fastModeDefault", "boolean", "Fast Mode by default", "默认启用快速模式", "responses"),
			field("reasoningSummary", "select", "Reasoning summary", "推理摘要", "responses", REASONING_SUMMARIES.map((value) => ({
				value,
				label: value[0].toUpperCase() + value.slice(1)
			}))),
			field("useNativeCompaction", "boolean", "Native Codex compaction", "Codex 原生压缩", "responses"),
			{
				...field("proxyMode", "select", "Proxy scope", "代理范围", "network", [
					{
						value: "off",
						label: "Follow dsh",
						descriptions: {
							en: "Follow dsh",
							zh: "跟随 dsh"
						}
					},
					{
						value: "scoped",
						label: "Codex only",
						descriptions: {
							en: "Codex only",
							zh: "仅 Codex"
						}
					},
					{
						value: "global",
						label: "All dsh",
						descriptions: {
							en: "All dsh",
							zh: "整个 dsh"
						}
					}
				]),
				hint: "Global affects every dsh plugin. Set the proxy URL in Web Settings or profile Config.",
				hintDescriptions: {
					en: "Global affects every dsh plugin. Set the proxy URL in Web Settings or profile Config.",
					zh: "整个 dsh 模式会影响所有插件；代理 URL 请在 Web 设置页或 profile Config 中配置。"
				}
			}
		]
	};
}
// src/tui.ts
const name = "dsh-codex-tui";
const inject = ["openAICodex"];
function success(text) {
	return {
		kind: "success",
		text
	};
}
function failure(text) {
	return {
		kind: "error",
		text
	};
}
function safeMessage(error) {
	return (error instanceof Error ? error.message : String(error)).replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/gu, "[redacted token]").replace(/(\b(?:code|token|refresh_token|access_token)=)[^&\s]+/giu, "$1[redacted]").slice(0, 1e3);
}
function waitForPromptAbort(prompt) {
	const signal = prompt.signal;
	if (signal === void 0) return new Promise(() => {});
	if (signal.aborted) return Promise.reject(signal.reason);
	return new Promise((_resolve, reject) => {
		signal.addEventListener("abort", () => {
			reject(signal.reason);
		}, { once: true });
	});
}
/** Own the browser challenge while the command returns control to the TUI immediately. */
var TuiLoginController = class {
	service;
	state = { status: "idle" };
	operation;
	cancellation;
	method;
	challenge;
	resolveChallenge;
	rejectChallenge;
	constructor(service) {
		this.service = service;
	}
	async start(method = "browser") {
		if ((await this.service.authStatus()).authenticated) return "OpenAI Codex is already signed in.";
		if (this.operation === void 0) this.begin(method);
		else if (this.method !== method) throw new Error("Another OpenAI Codex login method is already in progress");
		const challenge = this.challenge;
		if (challenge === void 0) throw new Error("OpenAI Codex sign-in did not create an authorization challenge");
		return await challenge;
	}
	status() {
		return this.state;
	}
	async logout() {
		this.cancellation?.abort(/* @__PURE__ */ new Error("OpenAI Codex sign-in cancelled"));
		await this.operation?.catch(() => void 0);
		await this.service.logout();
		this.state = { status: "idle" };
	}
	async dispose() {
		this.cancellation?.abort(/* @__PURE__ */ new Error("OpenAI Codex TUI adapter disposed"));
		await this.operation?.catch(() => void 0);
	}
	begin(method) {
		const cancellation = new AbortController();
		this.cancellation = cancellation;
		this.method = method;
		this.state = { status: "signing-in" };
		this.challenge = new Promise((resolve, reject) => {
			this.resolveChallenge = resolve;
			this.rejectChallenge = reject;
		});
		this.operation = this.service.login({
			signal: cancellation.signal,
			prompt: (prompt) => prompt.type === "select" ? Promise.resolve(method) : waitForPromptAbort(prompt),
			notify: (event) => {
				this.onEvent(event);
			}
		}).then(() => {
			this.state = { status: "idle" };
		}, (error) => {
			const message = safeMessage(error);
			this.state = {
				status: "error",
				message
			};
			this.rejectChallenge?.(error);
		}).finally(() => {
			this.operation = void 0;
			this.cancellation = void 0;
			this.method = void 0;
			this.resolveChallenge = void 0;
			this.rejectChallenge = void 0;
		});
	}
	onEvent(event) {
		if (event.type === "device_code") {
			try {
				const uri = new URL(event.verificationUri);
				if (uri.protocol !== "https:" || event.userCode.trim() === "") throw new Error("OpenAI returned an invalid device authorization challenge");
				this.resolveChallenge?.(`Open ${uri.href}\nEnter code: ${event.userCode}\nUse /codex status after approval.`);
			} catch (error) {
				this.cancellation?.abort(error);
				this.rejectChallenge?.(error);
			}
			return;
		}
		if (event.type !== "auth_url") return;
		try {
			const url = new URL(event.url);
			if (url.protocol !== "https:" || url.username !== "" || url.password !== "") throw new Error("OpenAI returned an invalid authorization URL");
			this.resolveChallenge?.(`Open this ChatGPT authorization page: ${url.href}\nUse /codex status after approval.`);
		} catch (error) {
			this.cancellation?.abort(error);
			this.rejectChallenge?.(error);
		}
	}
};
function formatExpiry(expiresAt) {
	return expiresAt === void 0 || Number.isNaN(expiresAt.valueOf()) ? "" : ` Access token expires ${expiresAt.toISOString()}; refresh is automatic.`;
}
/** Register executable commands independently from any concrete UI frontend. */
function apply(ctx) {
	ctx.inject(["commands"], registerCodexCommand);
	ctx.inject(["tuiCommandTrees"], registerTuiCommandTree);
	ctx.inject(["tuiSettingsSections"], registerTuiSettingsSection);
}
function registerCodexCommand(ctx) {
	const commandCtx = ctx;
	const service = commandCtx.openAICodex;
	const login = new TuiLoginController(service);
	const disposeCommand = commandCtx.commands.register({
		name: "codex",
		description: "Manage the OpenAI Codex account and provider settings",
		input: { hint: "subcommand" },
		async handler({ rawInput }) {
			const parts = rawInput.trim().split(/\s+/u).filter(Boolean);
			const action = parts[0] ?? "status";
			try {
				switch (action) {
					case "status": {
						const state = login.status();
						const status = await service.authStatus();
						if (status.authenticated) return success(`OpenAI Codex is signed in.${formatExpiry(status.expiresAt)}`);
						if (state.status === "signing-in") return success("OpenAI Codex sign-in is waiting for approval.");
						if (state.status === "error") return failure(`OpenAI Codex sign-in failed: ${state.message}`);
						return failure("OpenAI Codex is signed out. Run /codex login.");
					}
					case "login":
						if (parts.length > 2 || parts[1] !== void 0 && parts[1] !== "browser" && parts[1] !== "device") return failure(CODEX_HELP);
						return success(await login.start(parts[1] === "device" ? "device_code" : "browser"));
					case "logout":
						if (parts.length !== 1) return failure(CODEX_HELP);
						await login.logout();
						return success("OpenAI Codex is signed out.");
					case "usage":
						if (parts.length !== 1) return failure(CODEX_HELP);
						return success(formatCodexUsage(await service.usage()));
					case "config":
						if (parts.length !== 1) return failure(CODEX_HELP);
						return success(formatCodexConfig(service));
					case "set":
						if (parts.length !== 3 || parts[2] !== "on" && parts[2] !== "off") return failure(CODEX_HELP);
						await updateCodexBooleanSetting(service, parts[1], parts[2] === "on");
						return success(formatCodexConfig(service));
					default: return failure(CODEX_HELP);
				}
			} catch (error) {
				return failure(safeMessage(error));
			}
		}
	});
	ctx.effect(() => async () => {
		disposeCommand();
		await login.dispose();
	}, "OpenAI Codex command adapter");
}
function registerTuiCommandTree(ctx) {
	const disposeTree = ctx.tuiCommandTrees.register({
		root: "codex",
		descriptions: {
			en: "Manage the OpenAI Codex account and provider settings",
			zh: "管理 OpenAI Codex 账号与提供方设置"
		},
		children: codexSubcommands
	});
	ctx.provide("openAICodexTui", {});
	ctx.effect(() => disposeTree, "OpenAI Codex TUI completion adapter");
}
function registerTuiSettingsSection(ctx) {
	const tui = ctx;
	const service = ctx.openAICodex;
	if (!/^[a-z][a-z0-9_-]*$/u.test(service.settingsNamespace)) {
		ctx.logger.warn(`OpenAI Codex TUI settings unavailable: Loader ID ${JSON.stringify(service.settingsNamespace)} is not a TUI settings namespace`);
		return;
	}
	const dispose = tui.tuiSettingsSections.register(openAICodexTuiSettingsSection(service.settingsNamespace));
	ctx.effect(() => dispose, "OpenAI Codex TUI settings section");
}
export { apply, apply as default, inject, name };
