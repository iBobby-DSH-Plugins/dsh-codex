window.__ModuleLoader__.load({
	id: "dsh-codex",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		let react = require("react");
		let _deepseek_ai_dsh_client_ui_primitives = require("@deepseek-ai/dsh-client-ui-primitives");
		let react_jsx_runtime = require("react/jsx-runtime");
		let react_dom = require("react-dom");
		// src/image-model.ts
		/** Presets offered by the image-generation settings. */
		const OPENAI_CODEX_IMAGE_MODELS = [
			{
				id: "gpt-image-2",
				name: "GPT Image 2 (Codex default)"
			},
			{
				id: "gpt-image-2.5-sunburst",
				name: "GPT Image 2.5 Sunburst"
			},
			{
				id: "gpt-image-2.5-flare",
				name: "GPT Image 2.5 Flare"
			},
			{
				id: "gpt-image-2.6-sunburst",
				name: "GPT Image 2.6 Sunburst"
			},
			{
				id: "gpt-image-2.6-flare",
				name: "GPT Image 2.6 Flare"
			}
		];
		const IMAGE_GENERATION_SERVICES = ["subscription", "api-key"];
		const IMAGE_MODEL_SLUG_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/u;
		/** Validate a preset or custom model slug before sending it to the provider. */
		function isImageModelSlug(value) {
			return typeof value === "string" && IMAGE_MODEL_SLUG_PATTERN.test(value);
		}
		// src/auth-paths.ts
		/** Node-free route constants shared by the Host and browser plugin halves. */
		/** Plugin-owned status endpoint consumed by its browser half. */
		const OPENAI_CODEX_AUTH_STATUS_PATH = "/plugins/dsh-openai-codex/auth/status";
		/** Same-origin invalidations for the existing status response. */
		const OPENAI_CODEX_USAGE_EVENTS_PATH = "/plugins/dsh-openai-codex/auth/usage-events";
		/** Live Codex search preference shared with the browser settings page. */
		const OPENAI_CODEX_SEARCH_SETTINGS_PATH = "/plugins/dsh-openai-codex/search-settings";
		// src/reasoning-summary.ts
		const REASONING_SUMMARIES = [
			"auto",
			"concise",
			"detailed",
			"none"
		];
		function isReasoningSummary(value) {
			return REASONING_SUMMARIES.some((summary) => summary === value);
		}
		// src/client/usage-events.ts
		const listeners = /* @__PURE__ */ new Set();
		let events;
		/** Share one same-origin invalidation stream between Settings and all composers. */
		function subscribeOpenAICodexUsage(listener) {
			if (typeof EventSource === "undefined") return () => void 0;
			listeners.add(listener);
			if (events === void 0) {
				events = new EventSource(OPENAI_CODEX_USAGE_EVENTS_PATH);
				events.onmessage = (event) => {
					if (event.data === "changed") for (const notify of listeners) notify();
				};
			}
			return () => {
				listeners.delete(listener);
				if (listeners.size === 0) {
					events?.close();
					events = void 0;
				}
			};
		}
		// src/client/OpenAICodexSettings.tsx
		/** Plugin-owned OpenAI Codex account page inside the dsh Settings shell. */
		const STATUS_PATH = "/plugins/dsh-openai-codex/auth/status";
		const LOGIN_PATH = "/plugins/dsh-openai-codex/auth/login";
		const CANCEL_PATH = "/plugins/dsh-openai-codex/auth/cancel";
		const LOGOUT_PATH = "/plugins/dsh-openai-codex/auth/logout";
		const IMAGE_TOOLS_PATH = "/plugins/dsh-openai-codex/image-tools";
		const RESPONSE_API_PATH = "/plugins/dsh-openai-codex/response-api";
		const MODEL_CATALOG_PATH = "/plugins/dsh-openai-codex/models";
		const FAST_MODE_SETTINGS_PATH = "/plugins/dsh-openai-codex/fast-mode-default";
		const PROXY_PATH = "/plugins/dsh-openai-codex/proxy";
		const POLL_INTERVAL_MS = 1e3;
		const USAGE_POLL_INTERVAL_MS$1 = 6e4;
		const CUSTOM_IMAGE_MODEL = ":custom";
		const pageStyle = {
			display: "flex",
			flexDirection: "column",
			gap: 18,
			maxWidth: 720
		};
		const titleStyle$1 = {
			margin: 0,
			fontSize: 20,
			lineHeight: "28px",
			fontWeight: 600,
			color: "var(--dsw-alias-label-primary)"
		};
		const bodyStyle = {
			margin: 0,
			fontSize: 14,
			lineHeight: "22px",
			color: "var(--dsw-alias-label-secondary)"
		};
		const cardStyle = {
			display: "flex",
			flexDirection: "column",
			gap: 14,
			padding: "18px 20px",
			border: "1px solid var(--dsw-alias-border-l2)",
			borderRadius: 12,
			background: "var(--dsw-alias-bg-module-platform)"
		};
		const rowStyle$1 = {
			display: "flex",
			alignItems: "center",
			justifyContent: "space-between",
			flexWrap: "wrap",
			gap: 12
		};
		const statusStyle = {
			display: "flex",
			alignItems: "center",
			gap: 9,
			fontSize: 15,
			fontWeight: 500,
			color: "var(--dsw-alias-label-primary)"
		};
		const buttonStyle = {
			boxSizing: "border-box",
			minHeight: 34,
			padding: "6px 14px",
			border: "1px solid var(--dsw-alias-border-l2)",
			borderRadius: 18,
			background: "var(--dsw-alias-bg-layer-1)",
			color: "var(--dsw-alias-label-primary)",
			font: "inherit",
			fontSize: 14,
			cursor: "pointer"
		};
		const primaryButtonStyle = {
			...buttonStyle,
			borderColor: "var(--dsw-alias-button-primary-fill)",
			background: "var(--dsw-alias-button-primary-fill)",
			color: "var(--dsw-alias-label-primary-foreground)"
		};
		const errorStyle = {
			...bodyStyle,
			color: "var(--dsw-alias-state-error-primary)"
		};
		const quotaListStyle = {
			display: "flex",
			flexDirection: "column",
			gap: 18,
			paddingTop: 2
		};
		const quotaGroupStyle = {
			display: "flex",
			flexDirection: "column",
			gap: 10
		};
		const quotaTitleStyle = {
			margin: 0,
			fontSize: 14,
			lineHeight: "20px",
			fontWeight: 600,
			color: "var(--dsw-alias-label-primary)"
		};
		const quotaLabelStyle = {
			display: "flex",
			justifyContent: "space-between",
			gap: 12,
			fontSize: 13,
			lineHeight: "20px",
			color: "var(--dsw-alias-label-secondary)"
		};
		const progressTrackStyle = {
			height: 8,
			overflow: "hidden",
			borderRadius: 999,
			background: "var(--dsw-alias-bg-layer-2, rgba(0, 0, 0, 0.08))"
		};
		const toggleRowStyle = {
			...rowStyle$1,
			flexWrap: "nowrap",
			alignItems: "flex-start"
		};
		const toggleCopyStyle = {
			display: "flex",
			flexDirection: "column",
			gap: 3
		};
		const modelTableStyle = {
			width: "100%",
			borderCollapse: "collapse",
			textAlign: "start",
			fontSize: 13
		};
		const modelCellStyle = {
			padding: "8px 10px",
			borderBottom: "1px solid var(--dsw-alias-border-l2)",
			textAlign: "start"
		};
		const modelIdStyle = {
			...modelCellStyle,
			overflowWrap: "anywhere",
			fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace"
		};
		const numberInputStyle = {
			boxSizing: "border-box",
			width: 180,
			minHeight: 36,
			padding: "7px 10px",
			border: "1px solid var(--dsw-alias-border-l2)",
			borderRadius: 8,
			background: "var(--dsw-alias-bg-layer-1)",
			color: "var(--dsw-alias-label-primary)",
			font: "inherit",
			fontSize: 14
		};
		const proxyInputStyle = {
			...numberInputStyle,
			width: "auto",
			flex: "1 1 320px",
			fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
			fontSize: 13
		};
		const commandStyle = {
			margin: 0,
			padding: "10px 12px",
			overflowX: "auto",
			borderRadius: 8,
			background: "var(--dsw-alias-bg-layer-2, rgba(0, 0, 0, 0.06))",
			color: "var(--dsw-alias-label-primary)",
			fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
			fontSize: 13,
			lineHeight: "20px",
			whiteSpace: "pre-wrap",
			overflowWrap: "anywhere"
		};
		function SettingsDropdown({ id, items, selectedId, disabled, describedBy, onSelect }) {
			const [open, setOpen] = (0, react.useState)(false);
			const trigger = (0, react.useRef)(null);
			const shown = open && !disabled;
			const valueId = `${id}-value`;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Menu, {
				open: shown,
				onClose: () => setOpen(false),
				items,
				selectedId,
				onSelect: (id) => {
					trigger.current?.focus({ preventScroll: true });
					setOpen(false);
					if (id !== selectedId) onSelect(id);
				},
				portal: true,
				autoFocus: true,
				minWidthFromAnchor: true,
				anchor: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(_deepseek_ai_dsh_client_ui_primitives.Button, {
					ref: trigger,
					id,
					variant: "outline",
					"aria-haspopup": "menu",
					"aria-expanded": shown,
					"aria-labelledby": `${id}-label ${valueId}`,
					"aria-describedby": describedBy,
					disabled,
					onClick: () => setOpen((value) => !value),
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						id: valueId,
						children: items.find((item) => item.id === selectedId)?.label
					}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconChevronDownOutlineRegular, { "aria-hidden": "true" })]
				})
			});
		}
		function progressFillStyle(percent) {
			return {
				width: `${Math.max(0, Math.min(100, percent))}%`,
				height: "100%",
				borderRadius: "inherit",
				background: "var(--dsw-alias-brand-primary, #1677ff)"
			};
		}
		function windowLabel(seconds, t) {
			if (seconds === 18e3) return t("fiveHourLimit");
			if (seconds === 604800) return t("weeklyLimit");
			const hours = seconds / 3600;
			return Number.isInteger(hours) ? t("hourLimit", { count: hours }) : t("usageWindow");
		}
		function formatPercent$1(percent) {
			return new Intl.NumberFormat(void 0, { maximumFractionDigits: 1 }).format(percent);
		}
		function contextWindowDraft(contextWindow) {
			return contextWindow === null ? "" : String(contextWindow / 1e3);
		}
		function contextWindowTokens(draft) {
			const trimmed = draft.trim();
			if (trimmed.length === 0) return null;
			const match = /^(\d+)(?:\.(\d{1,3}))?$/u.exec(trimmed);
			if (match === null) return void 0;
			const tokens = Number(match[1]) * 1e3 + Number((match[2] ?? "").padEnd(3, "0"));
			return Number.isSafeInteger(tokens) && tokens > 0 ? tokens : void 0;
		}
		function ModelRow({ model, checked, busy, automatic, onChange, onWindowChange, onInvalidWindow, t }) {
			const defaultWindow = model.defaultContextWindow ?? model.contextWindow;
			const initial = contextWindowDraft(model.contextWindow === defaultWindow ? null : model.contextWindow);
			const [draft, setDraft] = (0, react.useState)(initial);
			(0, react.useEffect)(() => setDraft(initial), [initial]);
			const save = () => {
				if (draft === initial || busy) return;
				const tokens = contextWindowTokens(draft);
				if (tokens === void 0) {
					onInvalidWindow();
					setDraft(initial);
					return;
				}
				setDraft(initial);
				onWindowChange(model.id, tokens);
			};
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("tr", { children: [
				/* @__PURE__ */ (0, react_jsx_runtime.jsx)("th", {
					scope: "row",
					style: {
						...modelIdStyle,
						fontWeight: 400
					},
					children: model.id
				}),
				/* @__PURE__ */ (0, react_jsx_runtime.jsx)("td", {
					style: modelCellStyle,
					children: model.name
				}),
				/* @__PURE__ */ (0, react_jsx_runtime.jsx)("td", {
					style: modelCellStyle,
					children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
						type: "text",
						inputMode: "decimal",
						"aria-label": t("modelWindowLabel", { name: model.name }),
						placeholder: contextWindowDraft(defaultWindow),
						value: draft,
						disabled: busy,
						style: {
							...numberInputStyle,
							width: "8ch"
						},
						onChange: (event) => setDraft(event.currentTarget.value),
						onBlur: save,
						onKeyDown: (event) => {
							if (event.key === "Enter") event.currentTarget.blur();
						}
					})
				}),
				/* @__PURE__ */ (0, react_jsx_runtime.jsx)("td", {
					style: modelCellStyle,
					children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Switch, {
						checked,
						disabled: busy || automatic,
						label: t("modelEnableLabel", { name: model.name }),
						onChange
					})
				})
			] });
		}
		/** Format a provider-declared Unix-second reset in the user's local timezone. */
		function formatOpenAICodexResetAt(resetAt) {
			if (resetAt === void 0 || !Number.isSafeInteger(resetAt) || resetAt <= 0) return void 0;
			const date = /* @__PURE__ */ new Date(resetAt * 1e3);
			if (!Number.isFinite(date.getTime())) return void 0;
			return new Intl.DateTimeFormat(void 0, {
				dateStyle: "medium",
				timeStyle: "short"
			}).format(date);
		}
		function QuotaBar({ label, percent, detail, t }) {
			const display = formatPercent$1(percent);
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				style: quotaGroupStyle,
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						style: quotaLabelStyle,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: label }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("percentRemaining", { percent: display }) })]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						style: progressTrackStyle,
						role: "progressbar",
						"aria-label": label,
						"aria-valuemin": 0,
						"aria-valuemax": 100,
						"aria-valuenow": percent,
						"aria-valuetext": t("percentRemaining", { percent: display }),
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", { style: progressFillStyle(percent) })
					}),
					detail === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						style: bodyStyle,
						children: detail
					})
				]
			});
		}
		function UsageLimits({ usage, quotaError, t }) {
			const hasData = usage.rateLimits.length > 0 || usage.credits !== void 0 || usage.individualLimit !== void 0;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				style: quotaListStyle,
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", {
						style: quotaTitleStyle,
						children: t("usageLimits")
					}),
					usage.rateLimits.map((limit) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						style: quotaGroupStyle,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h4", {
							style: quotaTitleStyle,
							children: limit.name ?? limit.id
						}), limit.windows.map((window) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)(QuotaBar, {
							label: windowLabel(window.windowSeconds, t),
							percent: window.remainingPercent,
							detail: t("resetAt", { time: formatOpenAICodexResetAt(window.resetAt) ?? t("resetUnavailable") }),
							t
						}, window.windowSeconds))]
					}, limit.id)),
					usage.individualLimit === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(QuotaBar, {
						label: t("monthlyLimit"),
						percent: usage.individualLimit.remainingPercent,
						detail: t("exactRemaining", {
							remaining: usage.individualLimit.remaining,
							limit: usage.individualLimit.limit
						}),
						t
					}),
					usage.credits === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						style: quotaLabelStyle,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("credits") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: usage.credits.unlimited ? t("unlimited") : usage.credits.balance === void 0 ? t("available") : usage.credits.balance })]
					}),
					!hasData && quotaError === void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						style: bodyStyle,
						children: t("quotaUnavailable")
					}) : null,
					quotaError === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						style: errorStyle,
						children: t("quotaUnavailable")
					})
				]
			});
		}
		function dotStyle(status) {
			return {
				width: 9,
				height: 9,
				borderRadius: "50%",
				flex: "0 0 auto",
				background: status === "signed-in" ? "var(--dsw-alias-state-success-primary, #22a06b)" : status === "error" || status === "reauth-required" || status === "remote-web-origin-not-trusted" ? "var(--dsw-alias-state-error-primary, #d92d20)" : status === "signing-in" || status === "loading" ? "var(--dsw-alias-brand-primary, #1677ff)" : "var(--dsw-alias-label-dimmed, #9aa0a6)"
			};
		}
		var AccountRequestError = class extends Error {
			code;
			constructor(code) {
				super(code);
				this.code = code;
				this.name = "AccountRequestError";
			}
		};
		async function jsonRequest(path, method = "GET", body) {
			const response = await fetch(path, {
				method,
				headers: {
					accept: "application/json",
					...body === void 0 ? {} : { "content-type": "application/json" }
				},
				credentials: "same-origin",
				...body === void 0 ? {} : { body: JSON.stringify(body) }
			});
			const value = await response.json().catch(() => void 0);
			if (!response.ok) throw new AccountRequestError(typeof value === "object" && value !== null && "error" in value && typeof value.error === "string" ? value.error : `HTTP ${response.status}`);
			return value;
		}
		/** OpenAI Codex account status and OAuth actions. */
		function OpenAICodexSettings({ t }) {
			if (t === void 0) throw new Error("OpenAI Codex settings requires its translation function");
			const [status, setStatus] = (0, react.useState)({ status: "loading" });
			const [busy, setBusy] = (0, react.useState)(false);
			const [challenge, setChallenge] = (0, react.useState)();
			const [copied, setCopied] = (0, react.useState)(false);
			const [copyFailed, setCopyFailed] = (0, react.useState)(false);
			const [search, setSearch] = (0, react.useState)();
			const [searchBusy, setSearchBusy] = (0, react.useState)(false);
			const [searchError, setSearchError] = (0, react.useState)();
			const [imageTools, setImageTools] = (0, react.useState)();
			const [imageToolsBusy, setImageToolsBusy] = (0, react.useState)(false);
			const [imageToolsError, setImageToolsError] = (0, react.useState)();
			const [customImageModel, setCustomImageModel] = (0, react.useState)();
			const [imageApiKey, setImageApiKey] = (0, react.useState)("");
			const imageService = imageTools?.imageGenerationService ?? "subscription";
			const imageServiceOptions = IMAGE_GENERATION_SERVICES.map((id) => ({
				id,
				label: t(id === "subscription" ? "imageSubscription" : "imageApiKeyService")
			}));
			const savedImageModel = imageTools?.imageGenerationModel ?? "gpt-image-2";
			const savedPreset = OPENAI_CODEX_IMAGE_MODELS.some((model) => model.id === savedImageModel);
			const imageModelChoice = customImageModel !== void 0 || !savedPreset ? CUSTOM_IMAGE_MODEL : savedImageModel;
			const customImageSlug = (customImageModel ?? (savedPreset ? "" : savedImageModel)).trim();
			const imageSettingsDisabled = imageTools === void 0 || imageToolsBusy;
			const [responseApi, setResponseApi] = (0, react.useState)();
			const [responseApiBusy, setResponseApiBusy] = (0, react.useState)(false);
			const [responseApiError, setResponseApiError] = (0, react.useState)();
			const [modelCatalog, setModelCatalog] = (0, react.useState)();
			const [modelCatalogBusy, setModelCatalogBusy] = (0, react.useState)(false);
			const [modelCatalogError, setModelCatalogError] = (0, react.useState)();
			const [fastMode, setFastMode] = (0, react.useState)();
			const [fastModeBusy, setFastModeBusy] = (0, react.useState)(false);
			const [fastModeError, setFastModeError] = (0, react.useState)();
			const [proxy, setProxy] = (0, react.useState)();
			const [proxyDraft, setProxyDraft] = (0, react.useState)("");
			const [proxyBusy, setProxyBusy] = (0, react.useState)(false);
			const [proxyError, setProxyError] = (0, react.useState)();
			const [proxySaved, setProxySaved] = (0, react.useState)(false);
			const trustedOriginCommand = `dsh plugin --profile web exec dsh-codex trust-origin ${window.location.origin}`;
			const statusRevision = (0, react.useRef)(0);
			const refresh = (0, react.useCallback)(async () => {
				const revision = ++statusRevision.current;
				try {
					const next = await jsonRequest(STATUS_PATH);
					if (statusRevision.current !== revision) return;
					setStatus(next);
					if (next.status !== "signing-in") setChallenge(void 0);
				} catch (error) {
					if (statusRevision.current !== revision) return;
					setStatus(error instanceof AccountRequestError && error.code === "remote-web-origin-not-trusted" ? { status: "remote-web-origin-not-trusted" } : {
						status: "error",
						message: error instanceof Error ? error.message : t("requestFailed")
					});
				}
			}, [t]);
			(0, react.useEffect)(() => {
				refresh();
				const unsubscribe = subscribeOpenAICodexUsage(() => {
					refresh();
				});
				return () => {
					statusRevision.current++;
					unsubscribe();
				};
			}, [refresh]);
			(0, react.useEffect)(() => {
				jsonRequest(OPENAI_CODEX_SEARCH_SETTINGS_PATH).then((preferences) => {
					setSearch(preferences);
					setSearchError(void 0);
				}, () => setSearchError(t("searchSettingsLoadFailed")));
			}, [t]);
			(0, react.useEffect)(() => {
				jsonRequest(IMAGE_TOOLS_PATH).then((value) => {
					setImageTools(value);
					setImageToolsError(void 0);
				}, () => {
					setImageToolsError(t("imageToolSettingsFailed"));
				});
			}, [t]);
			(0, react.useEffect)(() => {
				jsonRequest(RESPONSE_API_PATH).then((value) => {
					setResponseApi(value);
					setResponseApiError(void 0);
				}, () => {
					setResponseApiError(t("responseApiSettingsFailed"));
				});
			}, [t]);
			(0, react.useEffect)(() => {
				if (status.status === "loading" || status.status === "signing-in") return;
				let active = true;
				setModelCatalog(void 0);
				jsonRequest(MODEL_CATALOG_PATH).then((value) => {
					if (!active) return;
					setModelCatalog(value);
					setModelCatalogError(void 0);
				}, () => {
					if (active) setModelCatalogError(t("modelCatalogLoadFailed"));
				});
				return () => {
					active = false;
				};
			}, [t, status.status]);
			(0, react.useEffect)(() => {
				jsonRequest(FAST_MODE_SETTINGS_PATH).then((value) => {
					setFastMode(value);
					setFastModeError(void 0);
				}, () => {
					setFastModeError(t("fastModeSettingsFailed"));
				});
			}, [t]);
			(0, react.useEffect)(() => {
				jsonRequest(PROXY_PATH).then((value) => {
					setProxy(value);
					setProxyDraft(value.proxyUrl);
					setProxyError(void 0);
				}, () => {
					setProxyError(t("proxySettingsFailed"));
				});
			}, [t]);
			(0, react.useEffect)(() => {
				const interval = status.status === "signing-in" ? POLL_INTERVAL_MS : status.status === "signed-in" ? USAGE_POLL_INTERVAL_MS$1 : void 0;
				if (interval === void 0) return;
				const timer = window.setInterval(() => {
					refresh();
				}, interval);
				return () => {
					window.clearInterval(timer);
				};
			}, [refresh, status.status]);
			const signIn = async (method) => {
				statusRevision.current++;
				setBusy(true);
				setChallenge(void 0);
				setStatus({ status: "signing-in" });
				try {
					setChallenge(await jsonRequest(LOGIN_PATH, "POST", { method }));
				} catch (error) {
					setStatus(error instanceof AccountRequestError && error.code === "remote-web-origin-not-trusted" ? { status: "remote-web-origin-not-trusted" } : {
						status: "error",
						message: error instanceof Error ? error.message : t("requestFailed")
					});
				} finally {
					setBusy(false);
				}
			};
			const signOut = async () => {
				setBusy(true);
				setChallenge(void 0);
				try {
					await jsonRequest(LOGOUT_PATH, "POST");
					statusRevision.current++;
					setStatus({ status: "signed-out" });
				} catch (error) {
					setStatus({
						status: "error",
						message: error instanceof Error ? error.message : t("requestFailed")
					});
				} finally {
					setBusy(false);
				}
			};
			const cancelSignIn = async () => {
				setBusy(true);
				try {
					await jsonRequest(CANCEL_PATH, "POST");
					setChallenge(void 0);
					await refresh();
				} catch (error) {
					setStatus({
						status: "error",
						message: error instanceof Error ? error.message : t("requestFailed")
					});
				} finally {
					setBusy(false);
				}
			};
			const updateImageTool = async (patch) => {
				setImageToolsBusy(true);
				setImageToolsError(void 0);
				try {
					setImageTools(await jsonRequest(IMAGE_TOOLS_PATH, "POST", patch));
					return true;
				} catch {
					setImageToolsError(t("imageToolSettingsFailed"));
					return false;
				} finally {
					setImageToolsBusy(false);
				}
			};
			const updateResponseApi = async (patch) => {
				setResponseApiBusy(true);
				setResponseApiError(void 0);
				try {
					setResponseApi(await jsonRequest(RESPONSE_API_PATH, "POST", patch));
				} catch {
					setResponseApiError(t("responseApiSettingsFailed"));
				} finally {
					setResponseApiBusy(false);
				}
			};
			const updateVisibleModel = async (modelId, checked) => {
				if (modelCatalog === void 0 || modelCatalog.automaticModelSelection) return;
				const selected = new Set(modelCatalog.models);
				if (checked) selected.add(modelId);
				else selected.delete(modelId);
				const models = modelCatalog.availableModels.filter((model) => selected.has(model.id)).map((model) => model.id);
				await updateModelCatalog({ models });
			};
			const updateModelCatalog = async (patch) => {
				setModelCatalogBusy(true);
				setModelCatalogError(void 0);
				try {
					setModelCatalog(await jsonRequest(MODEL_CATALOG_PATH, "POST", patch));
				} catch {
					setModelCatalogError(t(patch.modelContextWindow === void 0 ? "modelCatalogSettingsFailed" : "contextWindowSettingsFailed"));
				} finally {
					setModelCatalogBusy(false);
				}
			};
			const updateProxy = async (patch) => {
				setProxyBusy(true);
				setProxyError(void 0);
				setProxySaved(false);
				try {
					const saved = await jsonRequest(PROXY_PATH, "POST", patch);
					setProxy(saved);
					if (patch.proxyUrl !== void 0) setProxyDraft(saved.proxyUrl);
					setProxySaved(patch.proxyUrl !== void 0 || saved.proxyUrl !== "");
				} catch (error) {
					setProxyError(error instanceof Error ? error.message : t("proxySettingsFailed"));
				} finally {
					setProxyBusy(false);
				}
			};
			const updateFastMode = async (patch) => {
				setFastModeBusy(true);
				setFastModeError(void 0);
				try {
					setFastMode(await jsonRequest(FAST_MODE_SETTINGS_PATH, "POST", patch));
				} catch {
					setFastModeError(t("fastModeSettingsFailed"));
				} finally {
					setFastModeBusy(false);
				}
			};
			const updateSearch = async (useCodexSearch) => {
				setSearchBusy(true);
				setSearchError(void 0);
				try {
					setSearch(await jsonRequest(OPENAI_CODEX_SEARCH_SETTINGS_PATH, "POST", { useCodexSearch }));
				} catch {
					setSearchError(t("searchSettingsSaveFailed"));
				} finally {
					setSearchBusy(false);
				}
			};
			const copyTrustedOriginCommand = async () => {
				setCopyFailed(false);
				try {
					if (navigator.clipboard?.writeText === void 0) throw new Error("clipboard unavailable");
					await navigator.clipboard.writeText(trustedOriginCommand);
					setCopied(true);
				} catch {
					setCopyFailed(true);
				}
			};
			const label = status.status === "signed-in" ? t("signedIn") : status.status === "loading" ? t("loadingAccount") : status.status === "signing-in" ? t("signingIn") : status.status === "reauth-required" ? t("reauthRequired") : status.status === "remote-web-origin-not-trusted" ? t("remoteOriginTitle") : status.status === "error" ? t("requestFailed") : t("signedOut");
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
				style: pageStyle,
				"aria-labelledby": "openai-codex-settings-title",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", {
						id: "openai-codex-settings-title",
						style: titleStyle$1,
						children: t("title")
					}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
						style: {
							...bodyStyle,
							marginTop: 6
						},
						children: t("intro")
					})] }),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						style: cardStyle,
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								style: rowStyle$1,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									style: statusStyle,
									role: "status",
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										"aria-hidden": "true",
										style: dotStyle(status.status)
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: label })]
								}), status.status === "loading" || status.status === "remote-web-origin-not-trusted" ? null : status.status === "signed-in" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									style: buttonStyle,
									disabled: busy,
									onClick: () => {
										signOut();
									},
									children: busy ? t("working") : t("logout")
								}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									style: {
										display: "flex",
										flexWrap: "wrap",
										gap: 8
									},
									children: [
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
											type: "button",
											style: primaryButtonStyle,
											disabled: busy || status.status === "signing-in" && challenge?.method === "device_code",
											onClick: () => {
												signIn("browser");
											},
											children: busy ? t("working") : t("loginBrowser")
										}),
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
											type: "button",
											style: buttonStyle,
											disabled: busy || status.status === "signing-in" && challenge?.method === "browser",
											onClick: () => {
												signIn("device_code");
											},
											children: t("loginDeviceCode")
										}),
										status.status === "signing-in" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
											type: "button",
											style: buttonStyle,
											disabled: busy,
											onClick: () => {
												cancelSignIn();
											},
											children: t("cancelLogin")
										}) : null
									]
								})]
							}),
							status.status === "signing-in" && challenge?.method === "browser" ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("p", {
								style: bodyStyle,
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("a", {
										href: challenge.url,
										target: "_blank",
										rel: "noopener noreferrer",
										children: t("openAuthorizationPage")
									}),
									" ",
									t("browserLoginHint")
								]
							}) : null,
							status.status === "signing-in" && challenge?.method === "device_code" ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								style: {
									display: "flex",
									flexDirection: "column",
									gap: 8
								},
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
										style: bodyStyle,
										children: t("deviceCodeInstructions")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("a", {
										href: challenge.verificationUri,
										target: "_blank",
										rel: "noopener noreferrer",
										children: challenge.verificationUri
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", {
										style: commandStyle,
										children: challenge.userCode
									})
								]
							}) : null,
							status.status === "error" || status.status === "reauth-required" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								style: errorStyle,
								children: status.message
							}) : null,
							status.status === "remote-web-origin-not-trusted" ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								style: {
									display: "flex",
									flexDirection: "column",
									gap: 10
								},
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
										style: errorStyle,
										children: t("remoteOriginDescription")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
										style: bodyStyle,
										children: t("remoteOriginCommandHelp")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("code", {
										style: commandStyle,
										children: trustedOriginCommand
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										style: rowStyle$1,
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
											type: "button",
											style: buttonStyle,
											onClick: () => {
												copyTrustedOriginCommand();
											},
											children: copied ? t("remoteOriginCopied") : t("remoteOriginCopy")
										}), copyFailed ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											style: errorStyle,
											children: t("remoteOriginCopyFailed")
										}) : null]
									})
								]
							}) : null,
							status.status === "signed-in" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(UsageLimits, {
								usage: status.usage,
								...status.quotaError === void 0 ? {} : { quotaError: status.quotaError },
								t
							}) : null
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						style: cardStyle,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							style: toggleRowStyle,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
								style: toggleCopyStyle,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									style: statusStyle,
									children: t("useCodexSearch")
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									style: bodyStyle,
									children: t("useCodexSearchHint")
								})]
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Switch, {
								label: t("useCodexSearch"),
								disabled: search === void 0 || searchBusy,
								checked: search?.useCodexSearch ?? false,
								onChange: (checked) => {
									updateSearch(checked);
								}
							})]
						}), searchError === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
							style: errorStyle,
							children: searchError
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						style: cardStyle,
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", {
								style: quotaTitleStyle,
								children: t("proxy")
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								style: {
									...bodyStyle,
									marginTop: 5
								},
								children: t("proxyIntro")
							})] }),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								style: {
									...rowStyle$1,
									justifyContent: "flex-start"
								},
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("label", {
									id: "openai-codex-proxy-mode-label",
									htmlFor: "openai-codex-proxy-mode",
									style: statusStyle,
									children: t("proxyMode")
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SettingsDropdown, {
									id: "openai-codex-proxy-mode",
									items: [
										{
											id: "off",
											label: t("proxyModeOff")
										},
										{
											id: "scoped",
											label: t("proxyModeScoped")
										},
										{
											id: "global",
											label: t("proxyModeGlobal")
										}
									],
									selectedId: proxy?.proxyMode ?? "off",
									disabled: proxy === void 0 || proxyBusy,
									describedBy: "openai-codex-proxy-mode-hint",
									onSelect: (proxyMode) => {
										if (proxyMode === "off" || proxyMode === "scoped" || proxyMode === "global") updateProxy({ proxyMode });
									}
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								id: "openai-codex-proxy-mode-hint",
								style: bodyStyle,
								children: t(proxy?.proxyMode === "scoped" ? "proxyModeScopedHint" : proxy?.proxyMode === "global" ? "proxyModeGlobalHint" : "proxyModeOffHint")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								style: {
									...rowStyle$1,
									justifyContent: "flex-start"
								},
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("label", {
										htmlFor: "openai-codex-proxy-url",
										style: statusStyle,
										children: t("proxyUrl")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
										id: "openai-codex-proxy-url",
										type: "url",
										inputMode: "url",
										spellCheck: false,
										placeholder: t("proxyUrlPlaceholder"),
										value: proxyDraft,
										disabled: proxy === void 0 || proxyBusy,
										style: proxyInputStyle,
										onChange: (event) => {
											setProxyDraft(event.currentTarget.value);
											setProxySaved(false);
										}
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										style: primaryButtonStyle,
										disabled: proxy === void 0 || proxyBusy,
										onClick: () => {
											updateProxy({ proxyUrl: proxyDraft });
										},
										children: proxyBusy ? t("working") : t("proxySave")
									})
								]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								style: bodyStyle,
								children: t("proxyUrlHint")
							}),
							proxyError === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								style: errorStyle,
								children: proxyError
							}),
							proxySaved ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								style: bodyStyle,
								children: t("proxySaved")
							}) : null
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						style: cardStyle,
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", {
								style: quotaTitleStyle,
								children: t("modelCatalog")
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								style: {
									...bodyStyle,
									marginTop: 5
								},
								children: t("modelCatalogIntro")
							})] }),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								style: toggleRowStyle,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
									style: toggleCopyStyle,
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										style: statusStyle,
										children: t("modelCatalogAutomatic")
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										style: bodyStyle,
										children: t("modelCatalogAutomaticHint")
									})]
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Switch, {
									label: t("modelCatalogAutomatic"),
									checked: modelCatalog?.automaticModelSelection ?? false,
									disabled: modelCatalog === void 0 || modelCatalogBusy,
									onChange: (automaticModelSelection) => {
										updateModelCatalog({ automaticModelSelection });
									}
								})]
							}),
							modelCatalog !== void 0 && modelCatalog.availableModels.length > 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								style: { overflowX: "auto" },
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("table", {
									style: modelTableStyle,
									"aria-label": t("modelCatalog"),
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("thead", { children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("tr", { children: [
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("th", {
											scope: "col",
											style: modelCellStyle,
											children: t("modelFieldId")
										}),
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("th", {
											scope: "col",
											style: modelCellStyle,
											children: t("modelFieldName")
										}),
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("th", {
											scope: "col",
											style: modelCellStyle,
											children: t("contextWindowInput")
										}),
										/* @__PURE__ */ (0, react_jsx_runtime.jsx)("th", {
											scope: "col",
											style: modelCellStyle,
											children: t("modelFieldEnabled")
										})
									] }) }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("tbody", { children: modelCatalog.availableModels.map((model) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ModelRow, {
										model,
										checked: modelCatalog.models.includes(model.id),
										busy: modelCatalogBusy,
										automatic: modelCatalog.automaticModelSelection,
										onChange: (checked) => {
											updateVisibleModel(model.id, checked);
										},
										onWindowChange: (id, tokens) => updateModelCatalog({ modelContextWindow: {
											id,
											tokens
										} }),
										onInvalidWindow: () => setModelCatalogError(t("contextWindowInvalid")),
										t
									}, model.id)) })]
								})
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								style: bodyStyle,
								children: t("modelWindowHint")
							})] }) : modelCatalog === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								style: bodyStyle,
								children: t(status.status === "signed-in" ? "modelCatalogEmpty" : "modelCatalogSignIn")
							}),
							modelCatalogError === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								style: errorStyle,
								children: modelCatalogError
							})
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						style: cardStyle,
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", {
								style: quotaTitleStyle,
								children: t("imageTools")
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								style: {
									...bodyStyle,
									marginTop: 5
								},
								children: t("imageToolsIntro")
							})] }),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								style: {
									...rowStyle$1,
									justifyContent: "flex-start"
								},
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("label", {
										id: "openai-codex-image-model-label",
										htmlFor: "openai-codex-image-model",
										style: statusStyle,
										children: t("imageGenerationModel")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)(SettingsDropdown, {
										id: "openai-codex-image-model",
										items: [...OPENAI_CODEX_IMAGE_MODELS.map((model) => ({
											id: model.id,
											label: model.name
										})), {
											id: CUSTOM_IMAGE_MODEL,
											label: t("imageModelCustom")
										}],
										selectedId: imageModelChoice,
										disabled: imageSettingsDisabled,
										onSelect: (model) => {
											if (model === CUSTOM_IMAGE_MODEL) setCustomImageModel(savedPreset ? "" : savedImageModel);
											else updateImageTool({ imageGenerationModel: model }).then((saved) => {
												if (saved) setCustomImageModel(void 0);
											});
										}
									}),
									imageModelChoice === CUSTOM_IMAGE_MODEL && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("form", {
										style: {
											...rowStyle$1,
											justifyContent: "flex-start"
										},
										onSubmit: (event) => {
											event.preventDefault();
											if (!isImageModelSlug(customImageSlug)) return;
											updateImageTool({ imageGenerationModel: customImageSlug }).then((saved) => {
												if (saved) setCustomImageModel(void 0);
											});
										},
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
											type: "text",
											"aria-label": t("imageModelSlug"),
											placeholder: t("imageModelSlug"),
											autoComplete: "off",
											spellCheck: false,
											required: true,
											maxLength: 128,
											style: {
												...numberInputStyle,
												width: "min(30ch, 100%)"
											},
											disabled: imageSettingsDisabled,
											value: customImageModel ?? savedImageModel,
											onChange: (event) => setCustomImageModel(event.currentTarget.value)
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
											type: "submit",
											style: buttonStyle,
											disabled: imageSettingsDisabled || !isImageModelSlug(customImageSlug) || customImageSlug === savedImageModel,
											children: t("imageSave")
										})]
									})
								]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								style: {
									...rowStyle$1,
									justifyContent: "flex-start"
								},
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("label", {
									id: "openai-codex-image-service-label",
									htmlFor: "openai-codex-image-service",
									style: statusStyle,
									children: t("imageGenerationService")
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SettingsDropdown, {
									id: "openai-codex-image-service",
									items: imageServiceOptions,
									selectedId: imageService,
									disabled: imageSettingsDisabled,
									onSelect: (id) => {
										if (id === "subscription" || id === "api-key") {
											setImageApiKey("");
											updateImageTool({ imageGenerationService: id });
										}
									}
								})]
							}),
							imageService === "api-key" && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("form", {
								style: {
									...rowStyle$1,
									justifyContent: "flex-start"
								},
								onSubmit: (event) => {
									event.preventDefault();
									if (imageApiKey.trim().length < 10) return;
									updateImageTool({ imageApiKey: imageApiKey.trim() }).then((saved) => {
										if (saved) setImageApiKey("");
									});
								},
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("label", {
										htmlFor: "openai-codex-image-api-key",
										style: statusStyle,
										children: t("imageApiKeyService")
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("input", {
										id: "openai-codex-image-api-key",
										type: "password",
										autoComplete: "new-password",
										spellCheck: false,
										required: true,
										maxLength: 512,
										placeholder: imageTools?.imageApiKeyMask ?? t("imageApiKeyPlaceholder"),
										style: {
											...numberInputStyle,
											width: "min(32ch, 100%)"
										},
										disabled: imageSettingsDisabled,
										value: imageApiKey,
										onChange: (event) => setImageApiKey(event.currentTarget.value)
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "submit",
										style: buttonStyle,
										disabled: imageSettingsDisabled || imageApiKey.trim().length < 10,
										children: t("imageSave")
									})
								]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								style: toggleRowStyle,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
									style: toggleCopyStyle,
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										style: statusStyle,
										children: t("shareImagegen")
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										style: bodyStyle,
										children: t("shareImagegenHint")
									})]
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Switch, {
									label: t("shareImagegen"),
									disabled: imageTools === void 0 || imageToolsBusy,
									checked: imageTools?.shareImagegenWithOtherModels ?? false,
									onChange: (checked) => {
										updateImageTool({ shareImagegenWithOtherModels: checked });
									}
								})]
							}),
							imageToolsError === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								style: errorStyle,
								children: imageToolsError
							})
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						style: cardStyle,
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", {
								style: quotaTitleStyle,
								children: t("responseApi")
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								style: {
									...bodyStyle,
									marginTop: 5
								},
								children: t("responseApiIntro")
							})] }),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								style: toggleRowStyle,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									style: toggleCopyStyle,
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("label", {
										id: "openai-codex-reasoning-summary-label",
										htmlFor: "openai-codex-reasoning-summary",
										style: statusStyle,
										children: t("reasoningSummary")
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
										id: "openai-codex-reasoning-summary-hint",
										style: bodyStyle,
										children: t("reasoningSummaryHint")
									})]
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(SettingsDropdown, {
									id: "openai-codex-reasoning-summary",
									items: REASONING_SUMMARIES.map((summary) => ({
										id: summary,
										label: t(`reasoningSummary.${summary}`)
									})),
									selectedId: responseApi?.reasoningSummary ?? "auto",
									disabled: responseApi === void 0 || responseApiBusy,
									describedBy: "openai-codex-reasoning-summary-hint",
									onSelect: (reasoningSummary) => {
										if (isReasoningSummary(reasoningSummary)) updateResponseApi({ reasoningSummary });
									}
								})]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								style: toggleRowStyle,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
									style: toggleCopyStyle,
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										style: statusStyle,
										children: t("nativeCompaction")
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										style: bodyStyle,
										children: t("nativeCompactionHint")
									})]
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Switch, {
									label: t("nativeCompaction"),
									disabled: responseApi === void 0 || responseApiBusy,
									checked: responseApi?.useNativeCompaction ?? false,
									onChange: (checked) => {
										updateResponseApi({ useNativeCompaction: checked });
									}
								})]
							}),
							responseApiError === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								style: errorStyle,
								children: responseApiError
							})
						]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						style: cardStyle,
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h3", {
								style: quotaTitleStyle,
								children: t("fastMode")
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								style: {
									...bodyStyle,
									marginTop: 5
								},
								children: t("fastModeIntro")
							})] }),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								style: toggleRowStyle,
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
									style: toggleCopyStyle,
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										style: statusStyle,
										children: t("fastModeDefault")
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										style: bodyStyle,
										children: t("fastModeDefaultHint")
									})]
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.Switch, {
									label: t("fastModeDefault"),
									disabled: fastMode === void 0 || fastModeBusy,
									checked: fastMode?.fastModeDefault ?? false,
									onChange: (checked) => {
										updateFastMode({ fastModeDefault: checked });
									}
								})]
							}),
							fastModeError === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
								style: errorStyle,
								children: fastModeError
							})
						]
					})
				]
			});
		}
		// src/client/ImagegenToolView.tsx
		/** Inline presentation for imagegen results in the conversation tool stream. */
		const rootStyle = {
			display: "flex",
			flexDirection: "column"
		};
		const rowStyle = {
			display: "flex",
			width: "100%",
			alignItems: "center",
			minHeight: 24,
			padding: 0,
			border: 0,
			background: "transparent",
			font: "inherit",
			fontSize: 14,
			lineHeight: "24px",
			textAlign: "left",
			cursor: "pointer"
		};
		const iconStyle = {
			width: 16,
			flex: "0 0 16px",
			color: "var(--dsw-alias-label-secondary)",
			textAlign: "center",
			transition: "transform 100ms ease"
		};
		const titleStyle = {
			marginLeft: 6,
			color: "var(--dsw-alias-label-primary)",
			whiteSpace: "nowrap"
		};
		const separatorStyle = {
			width: 2,
			height: 2,
			flex: "0 0 2px",
			margin: "0 8px",
			borderRadius: 1,
			background: "var(--dsw-alias-label-caption)"
		};
		const summaryStyle = {
			minWidth: 0,
			overflow: "hidden",
			textOverflow: "ellipsis",
			whiteSpace: "nowrap",
			color: "var(--dsw-alias-label-tertiary)"
		};
		const imageWrapStyle = { margin: "6px 0 5px 22px" };
		const ioCardStyle = {
			display: "flex",
			flexDirection: "column",
			margin: "4px 0 4px 22px",
			overflow: "hidden",
			border: "1px solid var(--dsw-alias-border-l1)",
			borderRadius: 12,
			background: "var(--dsw-alias-markdown-code-block)"
		};
		const ioSectionStyle = {
			display: "grid",
			gridTemplateColumns: "max-content minmax(0, 1fr)",
			columnGap: 14,
			alignItems: "start",
			maxHeight: 180,
			padding: "12px 16px",
			overflow: "auto",
			font: "var(--dsw-font-markdown-code-block-small)"
		};
		const ioLabelStyle = {
			position: "sticky",
			top: 0,
			color: "var(--dsw-alias-label-caption)"
		};
		const ioTextStyle = {
			minWidth: 0,
			margin: 0,
			whiteSpace: "pre-wrap",
			overflowWrap: "anywhere",
			color: "var(--dsw-alias-label-secondary)",
			font: "inherit"
		};
		const dividerStyle = {
			height: 1,
			background: "var(--dsw-alias-border-l2)"
		};
		const savedRowStyle = {
			display: "flex",
			alignItems: "center",
			gap: 6,
			margin: "2px 0 4px 22px",
			color: "var(--dsw-alias-label-tertiary)",
			fontSize: 12,
			lineHeight: "18px"
		};
		const savedButtonStyle = {
			padding: 0,
			border: 0,
			background: "transparent",
			color: "var(--dsw-alias-label-secondary)",
			font: "inherit",
			textDecoration: "underline",
			textUnderlineOffset: 3,
			cursor: "pointer"
		};
		const inspectButtonStyle = {
			alignSelf: "flex-start",
			margin: "2px 0 2px 22px",
			padding: "2px 8px",
			border: "1px solid var(--dsw-alias-border-l2)",
			borderRadius: 999,
			background: "var(--dsw-alias-bg-base)",
			color: "var(--dsw-alias-label-secondary)",
			fontSize: 11,
			lineHeight: "16px",
			cursor: "pointer"
		};
		const imageButtonStyle = {
			display: "block",
			padding: 0,
			overflow: "hidden",
			border: "1px solid var(--dsw-alias-border-l1)",
			borderRadius: 12,
			background: "var(--dsw-alias-bg-layer-1)",
			cursor: "zoom-in"
		};
		const imageStyle = {
			display: "block",
			maxWidth: 240,
			maxHeight: 240,
			objectFit: "contain"
		};
		const placeholderStyle = {
			display: "grid",
			placeItems: "center",
			width: 180,
			height: 120,
			color: "var(--dsw-alias-label-tertiary)",
			fontSize: 13
		};
		const backdropStyle = {
			position: "fixed",
			inset: 0,
			zIndex: 1e4,
			display: "grid",
			placeItems: "center",
			padding: 32,
			background: "rgba(0, 0, 0, 0.78)"
		};
		const previewStyle = {
			display: "block",
			maxWidth: "calc(100vw - 64px)",
			maxHeight: "calc(100vh - 64px)",
			objectFit: "contain"
		};
		const closeStyle = {
			position: "fixed",
			top: 18,
			right: 18,
			width: 36,
			height: 36,
			border: 0,
			borderRadius: 18,
			background: "rgba(30, 30, 30, 0.75)",
			color: "white",
			fontSize: 24,
			lineHeight: "34px",
			cursor: "pointer"
		};
		function resultParts(block) {
			if (!("kind" in block) || block.kind !== "tool-result") return {
				running: true,
				failed: false,
				writeFailed: false,
				resultText: ""
			};
			let image;
			let text = "";
			for (const item of block.content) if (item.type === "image" && image === void 0) image = item.attachment;
			else if (item.type === "text") text += item.text;
			const path = text.match(/<output_path\s+operation="(?:create|update)">([^<]+)<\/output_path>/u)?.[1];
			const meta = block.meta;
			let imageMetadata;
			if (typeof meta === "object" && meta !== null && !Array.isArray(meta)) {
				const { sourceMediaType, requestId, generationId, imageMetadata: providerMetadata } = meta;
				imageMetadata = {
					...(sourceMediaType === "image/png" || sourceMediaType === "image/gif") && sourceMediaType !== image?.mediaType ? { sourceMediaType } : {},
					...typeof requestId === "string" ? { requestId } : {},
					...typeof generationId === "string" ? { generationId } : {},
					...typeof providerMetadata === "object" && providerMetadata !== null && !Array.isArray(providerMetadata) ? { imageMetadata: providerMetadata } : {}
				};
			}
			return {
				running: false,
				failed: block.isError,
				...image === void 0 ? {} : { image },
				...path === void 0 ? {} : { path },
				...imageMetadata === void 0 ? {} : { imageMetadata },
				writeFailed: text.includes("<output_error>"),
				resultText: text
			};
		}
		function argsRaw(block) {
			return "kind" in block ? block.call?.argsRaw ?? "{}" : block.argsRaw;
		}
		function prettyJson(raw) {
			try {
				return JSON.stringify(JSON.parse(raw), null, 2);
			} catch {
				return raw;
			}
		}
		function promptSummary(raw) {
			try {
				const value = JSON.parse(raw);
				if (typeof value === "object" && value !== null && "prompt" in value && typeof value.prompt === "string") return value.prompt;
			} catch {}
			return raw;
		}
		function resultOutput(result) {
			if (result.image === void 0) return result.resultText;
			return JSON.stringify({
				attachment: result.image,
				...result.imageMetadata,
				...result.path === void 0 ? {} : { outputPath: result.path },
				...result.writeFailed ? { workspaceSave: "failed" } : {}
			}, null, 2);
		}
		function GeneratedImage({ attachment, load, t }) {
			const [attempt, setAttempt] = (0, react.useState)(0);
			const [src, setSrc] = (0, react.useState)();
			const [failed, setFailed] = (0, react.useState)(false);
			const [open, setOpen] = (0, react.useState)(false);
			const opener = (0, react.useRef)(null);
			const close = (0, react.useCallback)(() => {
				setOpen(false);
			}, []);
			(0, react.useEffect)(() => {
				let live = true;
				setSrc(void 0);
				setFailed(false);
				load(attachment).then((value) => {
					if (live) setSrc(value);
				}, () => {
					if (live) setFailed(true);
				});
				return () => {
					live = false;
				};
			}, [
				attachment,
				attempt,
				load
			]);
			(0, react.useEffect)(() => {
				if (!open) return;
				const keydown = (event) => {
					if (event.key === "Escape") close();
				};
				window.addEventListener("keydown", keydown);
				return () => {
					window.removeEventListener("keydown", keydown);
					opener.current?.focus();
				};
			}, [close, open]);
			const name = attachment.name ?? t("generatedImage");
			if (failed) return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
				type: "button",
				style: {
					...imageButtonStyle,
					...placeholderStyle,
					cursor: "pointer"
				},
				onClick: () => {
					setAttempt((value) => value + 1);
				},
				children: t("imageLoadFailed")
			});
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
				ref: opener,
				type: "button",
				style: imageButtonStyle,
				title: t("imageOpen"),
				"aria-label": t("imageOpenNamed", { name }),
				onClick: () => {
					if (src !== void 0) setOpen(true);
				},
				children: src === void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					style: placeholderStyle,
					children: t("imageLoading")
				}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("img", {
					src,
					alt: name,
					style: imageStyle
				})
			}), open && src !== void 0 ? (0, react_dom.createPortal)(/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				role: "dialog",
				"aria-modal": "true",
				"aria-label": t("imagePreview"),
				style: backdropStyle,
				onMouseDown: close,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("img", {
					src,
					alt: name,
					style: previewStyle,
					onMouseDown: (event) => {
						event.stopPropagation();
					}
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
					type: "button",
					"aria-label": t("imageClose"),
					style: closeStyle,
					onClick: close,
					children: "×"
				})]
			}), document.body) : null] });
		}
		/** A visible imagegen row: its generated attachment stays in the transcript and opens at original size. */
		function ImagegenToolView({ block, toolName, openFile, inspect, loadImage, t }) {
			const [expanded, setExpanded] = (0, react.useState)(false);
			const result = resultParts(block);
			const input = argsRaw(block);
			const summary = promptSummary(input);
			const output = resultOutput(result);
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				style: rootStyle,
				"data-tool": "imagegen",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
						type: "button",
						style: rowStyle,
						"aria-expanded": expanded,
						onClick: () => {
							setExpanded((value) => !value);
						},
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								"aria-hidden": "true",
								style: {
									...iconStyle,
									transform: expanded ? "rotate(90deg)" : void 0
								},
								children: "›"
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								style: titleStyle,
								children: t("toolCallTitle")
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								"aria-hidden": "true",
								style: separatorStyle
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								style: {
									...summaryStyle,
									flex: "0 0 auto",
									maxWidth: "28%"
								},
								children: toolName
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								"aria-hidden": "true",
								style: separatorStyle
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								style: {
									...summaryStyle,
									...result.failed ? { color: "var(--dsw-alias-state-error-primary)" } : {}
								},
								children: result.failed ? t("imageGenerationFailed") : result.running && summary === "" ? t("imageGenerating") : summary
							})
						]
					}),
					expanded ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						style: ioCardStyle,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							style: ioSectionStyle,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								style: ioLabelStyle,
								children: "IN"
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("pre", {
								style: ioTextStyle,
								children: prettyJson(input)
							})]
						}), output !== "" ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							"aria-hidden": "true",
							style: dividerStyle
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							style: ioSectionStyle,
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								style: ioLabelStyle,
								children: "OUT"
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("pre", {
								style: {
									...ioTextStyle,
									...result.failed ? { color: "var(--dsw-alias-state-error-primary)" } : {}
								},
								children: output
							})]
						})] }) : null]
					}), inspect === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
						type: "button",
						style: inspectButtonStyle,
						onClick: inspect,
						children: t("inspectToolCall")
					})] }) : null,
					result.image === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						style: imageWrapStyle,
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(GeneratedImage, {
							attachment: result.image,
							load: loadImage,
							t
						})
					}),
					result.path === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						style: savedRowStyle,
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: t("imageSavedAs") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							style: savedButtonStyle,
							title: result.path,
							onClick: () => {
								openFile(result.path);
							},
							children: result.path
						})]
					}),
					!result.running && result.path === void 0 && result.writeFailed ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						style: savedRowStyle,
						children: t("imageGeneratedAttachmentOnly")
					}) : null
				]
			});
		}
		// src/fast-mode-paths.ts
		/** Node-free Fast Mode route constants shared by Host and browser halves. */
		/** GET/POST endpoint for one conversation's process-local Fast Mode state. */
		const OPENAI_CODEX_FAST_MODE_PATH = "/plugins/dsh-openai-codex/fast-mode";
		// src/client/OpenAICodexFastModeToggle.tsx
		/** Per-conversation OpenAI Codex Fast Mode control for the Composer row. */
		const CODEX_PROVIDER$1 = "openai-codex";
		const FAST_MODE_ACTIVE_COLOR = "#f97316";
		function isRecord$1(value) {
			return typeof value === "object" && value !== null && !Array.isArray(value);
		}
		function readEnabled(value) {
			if (!isRecord$1(value) || typeof value["enabled"] !== "boolean") return void 0;
			return value["enabled"];
		}
		function isEligible(state) {
			const current = state.current;
			return state.status === "ready" && current?.provider === CODEX_PROVIDER$1 && typeof current.model === "string" && current.model.startsWith("gpt-");
		}
		function subscribeDirectory$1(directory, listener) {
			return directory.subscribe(listener);
		}
		function requestUrl(sessionId) {
			return `${OPENAI_CODEX_FAST_MODE_PATH}?sessionId=${encodeURIComponent(sessionId)}`;
		}
		/**
		* Render a real SVG lightning button only for GPT models on the exact Codex
		* provider.  Host state is read and written through the session-addressed
		* route; no global model slot or persistent settings are changed.
		*/
		function OpenAICodexFastModeToggle({ directory, sessionId, t }) {
			const eligible = isEligible((0, react.useSyncExternalStore)((listener) => subscribeDirectory$1(directory, listener), () => directory.getSnapshot(), () => directory.getSnapshot()));
			const [state, setState] = (0, react.useState)({
				status: "loading",
				enabled: false
			});
			const [tooltipVisible, setTooltipVisible] = (0, react.useState)(false);
			const controllerRef = (0, react.useRef)(void 0);
			const tooltipId = (0, react.useId)();
			(0, react.useEffect)(() => () => {
				controllerRef.current?.abort();
			}, []);
			(0, react.useEffect)(() => {
				controllerRef.current?.abort();
				controllerRef.current = void 0;
				if (!eligible) {
					setState({
						status: "loading",
						enabled: false
					});
					return;
				}
				const controller = new AbortController();
				controllerRef.current = controller;
				let disposed = false;
				setState({
					status: "loading",
					enabled: false
				});
				(async () => {
					try {
						const response = await fetch(requestUrl(sessionId), {
							method: "GET",
							credentials: "same-origin",
							headers: { accept: "application/json" },
							signal: controller.signal
						});
						const enabled = response.ok ? readEnabled(await response.json().catch(() => void 0)) : void 0;
						if (!disposed && !controller.signal.aborted) setState(enabled === void 0 ? {
							status: "error",
							enabled: false
						} : {
							status: "ready",
							enabled
						});
					} catch {
						if (!disposed && !controller.signal.aborted) setState({
							status: "error",
							enabled: false
						});
					} finally {
						if (controllerRef.current === controller) controllerRef.current = void 0;
					}
				})();
				return () => {
					disposed = true;
					controller.abort();
					if (controllerRef.current === controller) controllerRef.current = void 0;
				};
			}, [eligible, sessionId]);
			if (!eligible) return null;
			const busy = state.status !== "ready";
			const title = state.status === "loading" ? t("fastModeLoadingTitle") : state.status === "error" ? t("fastModeUnavailableTitle") : state.enabled ? t("fastModeEnabledTitle") : t("fastModeDisabledTitle");
			const toggle = () => {
				if (state.status !== "ready" || busy) return;
				controllerRef.current?.abort();
				const controller = new AbortController();
				controllerRef.current = controller;
				const next = !state.enabled;
				setState((current) => ({
					...current,
					status: "loading"
				}));
				(async () => {
					try {
						const response = await fetch(OPENAI_CODEX_FAST_MODE_PATH, {
							method: "POST",
							credentials: "same-origin",
							headers: {
								accept: "application/json",
								"content-type": "application/json"
							},
							body: JSON.stringify({
								sessionId,
								enabled: next
							}),
							signal: controller.signal
						});
						const enabled = response.ok ? readEnabled(await response.json().catch(() => void 0)) : void 0;
						if (!controller.signal.aborted) setState(enabled === void 0 ? {
							status: "error",
							enabled: state.enabled
						} : {
							status: "ready",
							enabled
						});
					} catch {
						if (!controller.signal.aborted) setState({
							status: "error",
							enabled: state.enabled
						});
					} finally {
						if (controllerRef.current === controller) controllerRef.current = void 0;
					}
				})();
			};
			const active = state.enabled;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
				onMouseEnter: () => {
					setTooltipVisible(true);
				},
				onMouseLeave: () => {
					setTooltipVisible(false);
				},
				onFocus: () => {
					setTooltipVisible(true);
				},
				onBlur: () => {
					setTooltipVisible(false);
				},
				style: {
					display: "inline-flex",
					position: "relative",
					width: 30,
					height: 30
				},
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
					type: "button",
					"data-openai-codex-fast-mode": active ? "on" : "off",
					"aria-label": title,
					"aria-describedby": tooltipVisible ? tooltipId : void 0,
					"aria-pressed": active,
					"aria-busy": busy,
					disabled: busy,
					onClick: toggle,
					style: {
						display: "inline-flex",
						alignItems: "center",
						justifyContent: "center",
						width: 30,
						height: 30,
						padding: 0,
						border: 0,
						borderRadius: 8,
						background: "transparent",
						color: active ? FAST_MODE_ACTIVE_COLOR : "var(--dsw-alias-label-secondary)",
						cursor: busy ? "default" : "pointer",
						opacity: busy ? .6 : 1
					},
					children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
						width: "16",
						height: "16",
						viewBox: "0 0 24 24",
						"aria-hidden": "true",
						focusable: "false",
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
							"data-openai-codex-fast-mode-bolt": active ? "filled" : "outline",
							d: "M13.1 2.75 5.35 13.1h5.8l-.95 8.15 8.45-11.2h-5.9l.35-7.3Z",
							fill: active ? "currentColor" : "none",
							stroke: "currentColor",
							strokeWidth: "1.8",
							strokeLinejoin: "round"
						})
					})
				}), tooltipVisible && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					id: tooltipId,
					role: "tooltip",
					style: {
						position: "absolute",
						left: "50%",
						bottom: "calc(100% + 8px)",
						zIndex: 1e3,
						transform: "translateX(-50%)",
						padding: "4px 8px",
						borderRadius: 6,
						background: "var(--dsw-specific-tip, #1f2329)",
						boxShadow: "var(--dsw-shadow-lv2)",
						color: "var(--dsw-alias-label-primary, #fff)",
						fontSize: 12,
						lineHeight: "18px",
						whiteSpace: "nowrap",
						pointerEvents: "none"
					},
					children: title
				})]
			});
		}
		// src/client/OpenAICodexQuotaIndicator.tsx
		/** Compact weekly Codex quota indicator for the Composer tool row. */
		const WEEK_SECONDS = 604800;
		const USAGE_POLL_INTERVAL_MS = 6e4;
		const CODEX_PROVIDER = "openai-codex";
		function isRecord(value) {
			return typeof value === "object" && value !== null && !Array.isArray(value);
		}
		function isWindow(value) {
			if (!isRecord(value)) return false;
			const remainingPercent = value["remainingPercent"];
			const windowSeconds = value["windowSeconds"];
			const resetAt = value["resetAt"];
			return typeof remainingPercent === "number" && Number.isFinite(remainingPercent) && remainingPercent >= 0 && remainingPercent <= 100 && typeof windowSeconds === "number" && Number.isSafeInteger(windowSeconds) && windowSeconds > 0 && (resetAt === void 0 || typeof resetAt === "number" && Number.isSafeInteger(resetAt) && resetAt > 0 && Number.isFinite((/* @__PURE__ */ new Date(resetAt * 1e3)).getTime()));
		}
		function usageFromStatus(value) {
			if (!isRecord(value) || value["status"] !== "signed-in") return void 0;
			const usage = value["usage"];
			if (!isRecord(usage) || !Array.isArray(usage["rateLimits"])) return void 0;
			const rateLimits = usage["rateLimits"];
			for (const limit of rateLimits) {
				if (!isRecord(limit) || typeof limit["id"] !== "string" || !Array.isArray(limit["windows"])) return void 0;
				if (!limit["windows"].every(isWindow)) return void 0;
			}
			return usage;
		}
		function weeklyQuotaOf(usage) {
			return usage.rateLimits.find((limit) => limit.id === "codex")?.windows.find((window) => window.windowSeconds === WEEK_SECONDS);
		}
		function isGptModel(state) {
			const current = state.current;
			return state.status === "ready" && current?.provider === CODEX_PROVIDER && typeof current.model === "string" && current.model.toLowerCase().startsWith("gpt-");
		}
		function formatPercent(percent) {
			return new Intl.NumberFormat(void 0, { maximumFractionDigits: 1 }).format(percent);
		}
		const QUOTA_PROGRESS_WIDTH_PX = 48;
		const QUOTA_PROGRESS_TRACK_HEIGHT_PX = 6;
		function boundedQuotaPercent(remainingPercent) {
			return Math.min(100, Math.max(0, remainingPercent));
		}
		function quotaProgressColor(remainingPercent) {
			const bounded = boundedQuotaPercent(remainingPercent);
			if (bounded >= 60) return {
				name: "green",
				value: "var(--dsw-alias-state-success-primary, #22c55e)"
			};
			if (bounded >= 40) return {
				name: "yellow",
				value: "var(--dsw-alias-state-warn-primary, #eab308)"
			};
			if (bounded >= 20) return {
				name: "orange",
				value: "#f97316"
			};
			return {
				name: "red",
				value: "var(--dsw-alias-state-error-primary, #ef4444)"
			};
		}
		function subscribeDirectory(directory, listener) {
			return directory.subscribe(listener);
		}
		/** Render nothing until an eligible GPT Codex session has a usable weekly quota. */
		function OpenAICodexQuotaIndicator({ directory, t }) {
			const eligible = isGptModel((0, react.useSyncExternalStore)((listener) => subscribeDirectory(directory, listener), () => directory.getSnapshot(), () => directory.getSnapshot()));
			const [request, setRequest] = (0, react.useState)({ status: "loading" });
			const [isHovered, setIsHovered] = (0, react.useState)(false);
			const [isFocused, setIsFocused] = (0, react.useState)(false);
			const tooltipId = (0, react.useId)();
			(0, react.useEffect)(() => {
				if (!eligible) {
					setRequest({ status: "hidden" });
					return;
				}
				let pending;
				let disposed = false;
				const refresh = async () => {
					if (disposed) return;
					pending?.abort();
					const controller = new AbortController();
					pending = controller;
					try {
						const response = await fetch(OPENAI_CODEX_AUTH_STATUS_PATH, {
							method: "GET",
							credentials: "same-origin",
							headers: { accept: "application/json" },
							signal: controller.signal
						});
						const value = await response.json().catch(() => void 0);
						const usage = response.ok ? usageFromStatus(value) : void 0;
						if (!controller.signal.aborted) setRequest(usage === void 0 ? { status: "hidden" } : {
							status: "ready",
							usage
						});
					} catch {
						if (!controller.signal.aborted) setRequest({ status: "hidden" });
					} finally {
						if (pending === controller) pending = void 0;
					}
				};
				setRequest({ status: "loading" });
				refresh();
				const unsubscribe = subscribeOpenAICodexUsage(() => {
					refresh();
				});
				const timer = window.setInterval(() => {
					refresh();
				}, USAGE_POLL_INTERVAL_MS);
				return () => {
					disposed = true;
					window.clearInterval(timer);
					unsubscribe();
					pending?.abort();
				};
			}, [eligible]);
			if (!eligible || request.status !== "ready" || request.usage === void 0) return null;
			const weekly = weeklyQuotaOf(request.usage);
			if (weekly === void 0) return null;
			const summary = t("composerWeeklyQuotaSummary", {
				percent: formatPercent(weekly.remainingPercent),
				time: formatOpenAICodexResetAt(weekly.resetAt) ?? t("resetUnavailable")
			});
			const boundedPercent = boundedQuotaPercent(weekly.remainingPercent);
			const progressColor = quotaProgressColor(weekly.remainingPercent);
			const tooltipVisible = isHovered || isFocused;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
				role: "status",
				"data-openai-codex-quota": "weekly",
				"aria-label": summary,
				"aria-describedby": tooltipVisible ? tooltipId : void 0,
				tabIndex: 0,
				onMouseEnter: () => {
					setIsHovered(true);
				},
				onMouseLeave: () => {
					setIsHovered(false);
				},
				onFocus: () => {
					setIsFocused(true);
				},
				onBlur: () => {
					setIsFocused(false);
				},
				style: {
					display: "inline-flex",
					width: `${QUOTA_PROGRESS_WIDTH_PX}px`,
					height: "28px",
					position: "relative",
					alignItems: "center",
					justifyContent: "center"
				},
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					"aria-hidden": "true",
					"data-openai-codex-quota-track": "weekly",
					style: {
						display: "block",
						width: `${QUOTA_PROGRESS_WIDTH_PX}px`,
						height: `${QUOTA_PROGRESS_TRACK_HEIGHT_PX}px`,
						borderRadius: "999px",
						backgroundColor: "var(--dsw-alias-border-l2)",
						overflow: "hidden"
					},
					children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
						"aria-hidden": "true",
						"data-openai-codex-quota-progress": "weekly",
						"data-openai-codex-quota-color": progressColor.name,
						style: {
							display: "block",
							width: `${boundedPercent}%`,
							height: "100%",
							borderRadius: "inherit",
							backgroundColor: progressColor.value
						}
					})
				}), tooltipVisible ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
					id: tooltipId,
					role: "tooltip",
					"data-openai-codex-quota-tooltip": "weekly",
					style: {
						position: "absolute",
						bottom: "calc(100% + 6px)",
						left: "50%",
						transform: "translateX(-50%)",
						zIndex: 1e3,
						whiteSpace: "nowrap",
						pointerEvents: "none",
						padding: "4px 8px",
						borderRadius: "6px",
						backgroundColor: "var(--dsw-specific-tip, #1f2329)",
						color: "var(--dsw-alias-label-primary, #ffffff)",
						boxShadow: "var(--dsw-shadow-lv2, 0 4px 12px rgb(0 0 0 / 12%))",
						fontSize: "12px",
						lineHeight: "18px"
					},
					children: summary
				}) : null]
			});
		}
		// src/client/locales.ts
		/** English copy for the OpenAI Codex settings page. */
		const en = {
			nav: "OpenAI Codex",
			title: "OpenAI Codex",
			intro: "Use your ChatGPT subscription in dsh without an API key.",
			loadingAccount: "Loading account…",
			signedOut: "Not signed in",
			signingIn: "Waiting for ChatGPT authorization…",
			signedIn: "Signed in",
			reauthRequired: "Sign in again",
			loginBrowser: "Browser sign-in",
			loginDeviceCode: "Device code",
			cancelLogin: "Cancel sign-in",
			openAuthorizationPage: "Open authorization page",
			browserLoginHint: "Finish signing in there, then return here.",
			deviceCodeInstructions: "Open this page and enter the code below. This page will update after approval.",
			logout: "Sign out",
			working: "Working…",
			retry: "Retry",
			usageLimits: "Usage limits",
			fiveHourLimit: "5-hour limit",
			weeklyLimit: "Weekly limit",
			hourLimit: "{count}-hour limit",
			usageWindow: "Usage window",
			percentRemaining: "{percent}% remaining",
			monthlyLimit: "Monthly credit limit",
			exactRemaining: "{remaining} of {limit} credits remaining",
			credits: "Credits",
			unlimited: "Unlimited",
			available: "Available",
			quotaUnavailable: "Usage limits are temporarily unavailable.",
			resetAt: "Resets {time}",
			resetUnavailable: "Reset time unavailable",
			composerWeeklyQuota: "Codex weekly quota",
			composerWeeklyQuotaSummary: "Codex weekly quota: {percent}% remaining; resets {time}",
			fastModeLoadingTitle: "Fast Mode state is loading for this conversation.",
			fastModeUnavailableTitle: "Fast Mode is unavailable for this conversation.",
			fastModeEnabledTitle: "Current: 1.5× speed, with faster quota consumption. Click to switch to Standard speed.",
			fastModeDisabledTitle: "Current: Standard speed. Click to enable 1.5× speed.",
			fastMode: "Fast Mode",
			fastModeIntro: "Speed up Codex requests with the provider's priority service tier.",
			fastModeDefault: "Force 1.5× speed by default",
			fastModeDefaultHint: "When enabled, every conversation uses 1.5× speed with faster quota consumption, without toggling the per-conversation ⚡ switch.",
			fastModeSettingsFailed: "Fast Mode settings could not be saved.",
			useCodexSearch: "Use Codex search",
			useCodexSearchHint: "With a valid Codex sign-in, web_run replaces web_search and web_fetch starting with the next model call. A failed search restores web_fetch for that turn.",
			searchSettingsLoadFailed: "Could not load search settings.",
			searchSettingsSaveFailed: "Could not save search settings.",
			requestFailed: "The OpenAI Codex account request failed.",
			remoteOriginTitle: "Browser origin is not trusted",
			remoteOriginDescription: "OpenAI Codex accepts browser OAuth requests only from local pages or origins explicitly approved on the device running dsh.",
			remoteOriginCommandHelp: "Run this command on the dsh host, then retry:",
			remoteOriginCopy: "Copy command",
			remoteOriginCopied: "Copied",
			remoteOriginCopyFailed: "Could not copy the command.",
			proxy: "Network proxy",
			proxyIntro: "Choose how this plugin applies a proxy. Changes take effect without restarting dsh.",
			proxyMode: "Proxy scope",
			proxyModeOff: "Follow dsh",
			proxyModeScoped: "Codex only",
			proxyModeGlobal: "All dsh",
			proxyModeOffHint: "The plugin does not override networking. Codex still follows any process-wide proxy configured when dsh started.",
			proxyModeScopedHint: "Codex WebSocket and HTTP requests and sign-in from this page use this proxy. Standalone CLI login follows dsh networking.",
			proxyModeGlobalHint: "Applies this proxy to the whole dsh process, including OAuth. Requests from other plugins are affected too.",
			proxyUrl: "Proxy URL",
			proxyUrlPlaceholder: "Use proxy environment variables",
			proxyUrlHint: "Use an HTTP(S) proxy URL. Leave blank to use DSH_CODEX_PROXY or the standard HTTP_PROXY, HTTPS_PROXY, ALL_PROXY, and NO_PROXY environment variables.",
			proxySave: "Save proxy",
			proxySaved: "Proxy settings saved.",
			proxySettingsFailed: "Proxy settings could not be saved.",
			modelCatalog: "Models shown in the selector",
			modelCatalogIntro: "Choose which Codex models appear in model selectors. Existing conversations can continue using a hidden model.",
			modelCatalogAutomatic: "Automatic",
			modelCatalogAutomaticHint: "Show only the latest GPT model in each Astra, Sol, Terra, and Luna family, plus all other models.",
			modelCatalogSettingsFailed: "Model selector settings could not be saved.",
			modelCatalogLoadFailed: "Could not load the Codex model catalog.",
			modelCatalogEmpty: "No models are available from the Codex catalog.",
			modelCatalogSignIn: "Sign in to load the Codex model catalog.",
			modelWindowLabel: "{name} context window (K tokens)",
			modelWindowHint: "Changes save when you leave a field or press Enter. Clear a field to restore its default. The window controls DSH compaction and token estimates.",
			modelFieldName: "Display name",
			modelFieldId: "Model slug",
			modelFieldEnabled: "Enabled",
			modelEnableLabel: "Show {name} in model selectors",
			contextWindowInput: "Context window (K tokens)",
			contextWindowInvalid: "Enter a positive capacity in K tokens, or leave the field blank.",
			contextWindowSettingsFailed: "Context-window settings could not be saved.",
			imageTools: "Image tools",
			imageToolsIntro: "Configure image generation and share it with other vision models.",
			imageGenerationModel: "Image generation model",
			imageModelCustom: "Custom",
			imageModelSlug: "Model slug",
			imageGenerationService: "Generation service",
			imageSubscription: "ChatGPT subscription",
			imageApiKeyService: "API Key",
			imageApiKeyPlaceholder: "Enter an OpenAI API key",
			imageSave: "Save",
			shareImagegen: "Image generation for other models",
			shareImagegenHint: "Lets non-Codex vision models generate or edit images using the selected service.",
			imageToolSettingsFailed: "Image tool settings could not be saved.",
			responseApi: "Responses API",
			responseApiIntro: "These settings apply to OpenAI Codex requests.",
			reasoningSummary: "Reasoning summary",
			reasoningSummaryHint: "Choose the summary shown in chat for supported models. Changes apply from the next model call, including in open chats.",
			"reasoningSummary.auto": "Auto",
			"reasoningSummary.concise": "Concise",
			"reasoningSummary.detailed": "Detailed",
			"reasoningSummary.none": "None",
			nativeCompaction: "Native Responses compaction",
			nativeCompactionHint: "Uses Codex V2 compaction through /responses with a compaction_trigger item, then carries the encrypted compaction item into later requests. Falls back to Harness compaction when V2 is unavailable.",
			responseApiSettingsFailed: "Responses API settings could not be saved.",
			toolCallTitle: "Tool call",
			imageGenerating: "Generating…",
			imageGenerationFailed: "Generation failed",
			imageGeneratedAttachmentOnly: "Generated; workspace save failed",
			generatedImage: "Generated image",
			imageOpen: "Open original image",
			imageOpenNamed: "Open {name}",
			imageLoading: "Loading image…",
			imageLoadFailed: "Could not load image. Click to retry.",
			imagePreview: "Image preview",
			imageClose: "Close image preview",
			inspectToolCall: "Inspect",
			imageSavedAs: "Saved as"
		};
		/** Chinese copy for the OpenAI Codex settings page. */
		const zh = {
			nav: "OpenAI Codex",
			title: "OpenAI Codex",
			intro: "使用 ChatGPT 订阅在 dsh 中调用模型，无需 API Key。",
			loadingAccount: "正在加载账户信息…",
			signedOut: "尚未登录",
			signingIn: "正在等待 ChatGPT 授权…",
			signedIn: "已登录",
			reauthRequired: "需要重新登录",
			loginBrowser: "浏览器登录",
			loginDeviceCode: "设备码登录",
			cancelLogin: "取消登录",
			openAuthorizationPage: "打开授权页面",
			browserLoginHint: "完成登录后返回此页。",
			deviceCodeInstructions: "打开下方网页并输入设备码；授权后此页会自动更新。",
			logout: "退出登录",
			working: "处理中…",
			retry: "重试",
			usageLimits: "使用额度",
			fiveHourLimit: "5 小时额度",
			weeklyLimit: "每周额度",
			hourLimit: "{count} 小时额度",
			usageWindow: "使用额度",
			percentRemaining: "剩余 {percent}%",
			monthlyLimit: "每月信用额度",
			exactRemaining: "剩余 {remaining} / {limit} credits",
			credits: "Credits",
			unlimited: "无限",
			available: "可用",
			quotaUnavailable: "暂时无法获取使用额度。",
			resetAt: "重置时间：{time}",
			resetUnavailable: "无法获取重置时间",
			composerWeeklyQuota: "Codex 周额度",
			composerWeeklyQuotaSummary: "Codex 周额度：剩余 {percent}%；重置时间 {time}",
			fastModeLoadingTitle: "正在加载此对话的 Fast Mode 状态。",
			fastModeUnavailableTitle: "此对话暂时无法使用 Fast Mode。",
			fastModeEnabledTitle: "当前：1.5 倍速度，额度消耗更快。点击切换到标准速度",
			fastModeDisabledTitle: "当前：标准速度。点击开启 1.5 倍速度",
			fastMode: "Fast Mode",
			fastModeIntro: "通过提供方的 priority service tier 加速 Codex 请求。",
			fastModeDefault: "默认强制开启 1.5 倍速",
			fastModeDefaultHint: "开启后所有会话默认使用 1.5 倍速，额度消耗更快，无需逐会话点击 ⚡ 开关。",
			fastModeSettingsFailed: "无法保存 Fast Mode 设置。",
			useCodexSearch: "使用 Codex 搜索",
			useCodexSearchHint: "Codex 登录有效时，从下一次模型调用起用 web_run 替换 web_search 和 web_fetch。搜索请求失败后，本轮恢复 web_fetch。",
			searchSettingsLoadFailed: "无法加载搜索设置。",
			searchSettingsSaveFailed: "无法保存搜索设置。",
			requestFailed: "OpenAI Codex 账户请求失败。",
			remoteOriginTitle: "浏览器来源尚未受信任",
			remoteOriginDescription: "OpenAI Codex 仅接受本机页面，或已在运行 dsh 的设备上明确授权的浏览器来源发起 OAuth 请求。",
			remoteOriginCommandHelp: "请在 dsh 主机上运行以下命令，然后重试：",
			remoteOriginCopy: "复制命令",
			remoteOriginCopied: "已复制",
			remoteOriginCopyFailed: "无法复制命令。",
			proxy: "网络代理",
			proxyIntro: "选择插件应用代理的范围；修改后无需重启 dsh。",
			proxyMode: "代理范围",
			proxyModeOff: "跟随 dsh",
			proxyModeScoped: "仅 Codex",
			proxyModeGlobal: "整个 dsh",
			proxyModeOffHint: "插件不覆盖网络设置；如果 dsh 启动时已配置进程级代理，Codex 仍会遵循该策略。",
			proxyModeScopedHint: "Codex WebSocket、HTTP 请求与此页面发起的登录使用此代理。独立 CLI 登录遵循 dsh 的网络策略。",
			proxyModeGlobalHint: "把此代理应用到整个 dsh 进程，并覆盖 OAuth；其他插件的请求也会受到影响。",
			proxyUrl: "代理 URL",
			proxyUrlPlaceholder: "使用代理环境变量",
			proxyUrlHint: "请输入 HTTP(S) 代理 URL；留空时读取 DSH_CODEX_PROXY，或标准的 HTTP_PROXY、HTTPS_PROXY、ALL_PROXY 与 NO_PROXY 环境变量。",
			proxySave: "保存代理",
			proxySaved: "代理设置已保存。",
			proxySettingsFailed: "无法保存代理设置。",
			modelCatalog: "模型选择器中显示的模型",
			modelCatalogIntro: "选择要在模型选择器中显示的 Codex 模型；隐藏模型后，已有会话仍可继续使用。",
			modelCatalogAutomatic: "自动",
			modelCatalogAutomaticHint: "Astra、Sol、Terra 和 Luna 系列的 GPT 模型各显示最新版本，其他模型全部显示。",
			modelCatalogSettingsFailed: "无法保存模型选择器设置。",
			modelCatalogLoadFailed: "无法加载 Codex 模型目录。",
			modelCatalogEmpty: "暂时无法从 Codex 目录获取可用模型。",
			modelCatalogSignIn: "登录后加载 Codex 模型目录。",
			modelWindowLabel: "{name} 的上下文窗口（K tokens）",
			modelWindowHint: "离开输入框或按 Enter 保存，留空可恢复默认值。此窗口影响 DSH 的上下文压缩和用量估算。",
			modelFieldName: "显示名",
			modelFieldId: "模型 slug",
			modelFieldEnabled: "启用",
			modelEnableLabel: "在模型选择器中显示 {name}",
			contextWindowInput: "上下文窗口（K tokens）",
			contextWindowInvalid: "请输入以 K tokens 为单位的正数，或留空恢复默认值。",
			contextWindowSettingsFailed: "无法保存上下文窗口设置。",
			imageTools: "图片工具",
			imageToolsIntro: "配置生图功能，并选择是否向其他视觉模型开放。",
			imageGenerationModel: "图片生成模型",
			imageModelCustom: "自定义",
			imageModelSlug: "模型 slug",
			imageGenerationService: "生成服务",
			imageSubscription: "ChatGPT 订阅",
			imageApiKeyService: "API Key",
			imageApiKeyPlaceholder: "输入 OpenAI API Key",
			imageSave: "保存",
			shareImagegen: "允许其他模型使用生图",
			shareImagegenHint: "允许非 Codex 视觉模型通过选定的服务生成或编辑图片。",
			imageToolSettingsFailed: "无法保存图片工具设置。",
			responseApi: "Responses API",
			responseApiIntro: "这些设置适用于 OpenAI Codex 请求。",
			reasoningSummary: "推理摘要",
			reasoningSummaryHint: "选择支持摘要的模型在会话中显示的摘要样式。更改从下一次模型调用生效，包括已有会话。",
			"reasoningSummary.auto": "自动",
			"reasoningSummary.concise": "简短",
			"reasoningSummary.detailed": "详细",
			"reasoningSummary.none": "关闭",
			nativeCompaction: "原生 Responses 压缩",
			nativeCompactionHint: "通过 /responses 发送 compaction_trigger，调用 Codex V2 压缩，并把返回的加密 compaction item 带入后续请求；V2 不可用时自动回退到 Harness 压缩。",
			responseApiSettingsFailed: "无法保存 Responses API 设置。",
			toolCallTitle: "工具调用",
			imageGenerating: "正在生成…",
			imageGenerationFailed: "生成失败",
			imageGeneratedAttachmentOnly: "图片已生成，但保存到工作区失败",
			generatedImage: "生成的图片",
			imageOpen: "查看原图",
			imageOpenNamed: "查看原图：{name}",
			imageLoading: "正在加载图片…",
			imageLoadFailed: "图片加载失败，点击重试。",
			imagePreview: "图片预览",
			imageClose: "关闭图片预览",
			inspectToolCall: "检查",
			imageSavedAs: "已保存到"
		};
		// src/client/index.tsx
		/** Stable browser-plugin name. */
		const name = "dsh-codex-client";
		/** Client services required by the settings contribution. */
		const inject = [
			"slots",
			"locale",
			"sessions",
			"remote",
			"remote.session"
		];
		/** Register account copy and the OpenAI Codex settings page. */
		function apply(ctx) {
			const namespace = "settings.openai-codex";
			ctx.effect(() => ctx.locale.register(namespace, {
				zh,
				en
			}), "dsh-openai-codex: settings copy");
			const t = ctx.locale.bind(namespace);
			const imageUrls = /* @__PURE__ */ new Map();
			const createdUrls = /* @__PURE__ */ new Set();
			const loadImage = (sessionId, attachment) => {
				const key = `${sessionId}:${attachment.attachmentId}`;
				const cached = imageUrls.get(key);
				if (cached !== void 0) return cached;
				const session = ctx.sessions.binding(sessionId)?.session;
				if (session === void 0) return Promise.reject(/* @__PURE__ */ new Error(`unknown session ${sessionId}`));
				const pending = session.readAttachment(attachment).then((result) => {
					if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`);
					const bytes = Uint8Array.from(result.value.data);
					const url = URL.createObjectURL(new Blob([bytes.buffer], { type: result.value.attachment.mediaType }));
					createdUrls.add(url);
					return url;
				}).catch((error) => {
					imageUrls.delete(key);
					throw error;
				});
				imageUrls.set(key, pending);
				return pending;
			};
			ctx.effect(() => () => {
				for (const url of createdUrls) URL.revokeObjectURL(url);
				createdUrls.clear();
				imageUrls.clear();
			}, "dsh-openai-codex: release image URLs");
			ctx.slots.inject("settings.section", () => ctx.slots.register({
				name: "settings.section",
				id: "openai-codex",
				order: 15,
				label: () => t("nav"),
				inject: () => ({ t })
			}, OpenAICodexSettings));
			ctx.slots.inject("tool.call.toolview", () => ctx.slots.register({
				name: "tool.call.toolview",
				key: "imagegen",
				inject: (sessionId) => ({
					loadImage: (attachment) => loadImage(sessionId, attachment),
					t
				})
			}, ImagegenToolView));
			ctx.inject([
				"slots",
				"modelDirectories",
				"remote",
				"remote.session"
			], (scope) => {
				scope.slots.inject("conversation.input.right", () => scope.slots.register({
					name: "conversation.input.right",
					id: "openai-codex-fast-mode",
					order: 10,
					locale: namespace,
					inject: (sessionId) => ({ directory: scope.modelDirectories.directoryFor(sessionId).store })
				}, OpenAICodexFastModeToggle));
				scope.slots.inject("conversation.input.right", () => scope.slots.register({
					name: "conversation.input.right",
					id: "openai-codex-quota",
					order: 20,
					locale: namespace,
					inject: (sessionId) => ({ directory: scope.modelDirectories.directoryFor(sessionId).store })
				}, OpenAICodexQuotaIndicator));
			});
		}
		exports.apply = apply;
		exports.inject = inject;
		exports.name = name;
		return module.exports;
	}
});
