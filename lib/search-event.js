import { createHash, randomBytes } from "node:crypto";
import { WebError } from "@deepseek-ai/dsh-web";
import { ModelsError, createModels } from "@earendil-works/pi-ai";
import { openaiCodexProvider } from "@earendil-works/pi-ai/providers/openai-codex";
import { createServer } from "node:http";
import { lstat, mkdir, readFile, rm, stat } from "node:fs/promises";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { withFileLock, writeFileAtomic } from "@deepseek-ai/dsh-atomic-write";
import { resolveDshHome } from "@deepseek-ai/dsh-home-paths";
import { KNOWN_SESSION_EVENT_TYPES } from "@deepseek-ai/dsh-session";
// src/oauth-device-code.ts
const CLIENT_ID$2 = "app_EMoamEEZ73f0CkXaXp7hrann";
const AUTH_BASE$1 = "https://auth.openai.com";
const DEVICE_CODE_TIMEOUT_MS = 9e5;
const DEVICE_REDIRECT_URI = `${AUTH_BASE$1}/deviceauth/callback`;
function object$1(value) {
	if (value === null || typeof value !== "object" || Array.isArray(value)) throw new Error("OpenAI Codex authorization returned invalid JSON");
	return value;
}
function required(value, name) {
	if (typeof value !== "string" || value.length === 0) throw new Error(`OpenAI Codex authorization returned invalid ${name}`);
	return value;
}
async function postJson(url, body, signal, requestFetch) {
	return requestFetch(url, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(body),
		signal
	});
}
function wait(ms, signal) {
	signal.throwIfAborted();
	return new Promise((resolve, reject) => {
		const timer = setTimeout(() => {
			signal.removeEventListener("abort", abort);
			resolve();
		}, ms);
		const abort = () => {
			clearTimeout(timer);
			reject(signal.reason);
		};
		signal.addEventListener("abort", abort, { once: true });
	});
}
/** Keep device-code requests in the same scoped proxy as other Codex requests. */
async function loginOpenAICodexDeviceCode(interaction, requestFetch) {
	const signal = interaction.signal;
	const codeResponse = await postJson(`${AUTH_BASE$1}/api/accounts/deviceauth/usercode`, { client_id: CLIENT_ID$2 }, signal, requestFetch);
	if (!codeResponse.ok) throw new Error(`OpenAI Codex device code request failed (${codeResponse.status})`);
	const code = object$1(await codeResponse.json());
	const deviceAuthId = required(code.device_auth_id, "device_auth_id");
	const userCode = required(code.user_code, "user_code");
	const rawInterval = typeof code.interval === "string" ? Number(code.interval.trim()) : code.interval;
	if (typeof rawInterval !== "number" || !Number.isFinite(rawInterval) || rawInterval < 0) throw new Error("OpenAI Codex authorization returned invalid interval");
	interaction.notify({
		type: "device_code",
		userCode,
		verificationUri: `${AUTH_BASE$1}/codex/device`,
		intervalSeconds: rawInterval,
		expiresInSeconds: DEVICE_CODE_TIMEOUT_MS / 1e3
	});
	let intervalMs = Math.max(1e3, rawInterval * 1e3);
	const deadline = Date.now() + DEVICE_CODE_TIMEOUT_MS;
	while (Date.now() < deadline) {
		await wait(Math.min(intervalMs, Math.max(0, deadline - Date.now())), signal);
		signal.throwIfAborted();
		const pollResponse = await postJson(`${AUTH_BASE$1}/api/accounts/deviceauth/token`, {
			device_auth_id: deviceAuthId,
			user_code: userCode
		}, signal, requestFetch);
		if (pollResponse.ok) {
			const result = object$1(await pollResponse.json());
			const exchangeResponse = await requestFetch(`${AUTH_BASE$1}/oauth/token`, {
				method: "POST",
				headers: { "Content-Type": "application/x-www-form-urlencoded" },
				body: new URLSearchParams({
					grant_type: "authorization_code",
					client_id: CLIENT_ID$2,
					code: required(result.authorization_code, "authorization_code"),
					code_verifier: required(result.code_verifier, "code_verifier"),
					redirect_uri: DEVICE_REDIRECT_URI
				}),
				signal
			});
			if (!exchangeResponse.ok) throw new Error(`OpenAI Codex token exchange failed (${exchangeResponse.status})`);
			const token = object$1(await exchangeResponse.json());
			const expiresIn = token.expires_in;
			if (typeof expiresIn !== "number" || !Number.isFinite(expiresIn) || expiresIn <= 0) throw new Error("OpenAI Codex token exchange returned invalid expiry");
			return {
				type: "oauth",
				access: required(token.access_token, "access_token"),
				refresh: required(token.refresh_token, "refresh_token"),
				expires: Date.now() + expiresIn * 1e3
			};
		}
		let errorCode;
		try {
			const error = object$1(await pollResponse.json()).error;
			errorCode = typeof error === "string" ? error : error !== null && typeof error === "object" && "code" in error && typeof error.code === "string" ? error.code : void 0;
		} catch {}
		if (errorCode === "slow_down") {
			intervalMs += 5e3;
			continue;
		}
		if (errorCode === "deviceauth_authorization_pending" || errorCode === void 0 && (pollResponse.status === 403 || pollResponse.status === 404)) continue;
		throw new Error(`OpenAI Codex device authorization failed (${pollResponse.status}${errorCode ? `: ${errorCode}` : ""})`);
	}
	throw new Error("OpenAI Codex device code expired");
}
// src/oauth-browser.ts
/** Codex browser authorization with a provider-local fetch transport. */
const CLIENT_ID$1 = "app_EMoamEEZ73f0CkXaXp7hrann";
const AUTH_BASE = "https://auth.openai.com";
const REDIRECT_URI = "http://localhost:1455/auth/callback";
function authorizationCode(input, expectedState) {
	const value = input.trim();
	try {
		const url = new URL(value);
		const state = url.searchParams.get("state");
		if (state !== null && state !== expectedState) throw new Error("OpenAI Codex OAuth state mismatch");
		return url.searchParams.get("code") || "";
	} catch (error) {
		if (error instanceof Error && error.message === "OpenAI Codex OAuth state mismatch") throw error;
	}
	if (value.includes("#")) {
		const [code, state] = value.split("#", 2);
		if (state !== expectedState) throw new Error("OpenAI Codex OAuth state mismatch");
		return code ?? "";
	}
	if (value.includes("code=")) {
		const params = new URLSearchParams(value);
		const state = params.get("state");
		if (state !== null && state !== expectedState) throw new Error("OpenAI Codex OAuth state mismatch");
		return params.get("code") || "";
	}
	return value;
}
/** Preserve pi-ai's callback URI while routing token exchange through Codex fetch. */
async function loginOpenAICodexBrowser(interaction, requestFetch) {
	const signal = interaction.signal;
	signal.throwIfAborted();
	const verifier = randomBytes(32).toString("base64url");
	const challenge = createHash("sha256").update(verifier).digest("base64url");
	const state = randomBytes(16).toString("hex");
	const url = new URL(`${AUTH_BASE}/oauth/authorize`);
	for (const [key, value] of Object.entries({
		response_type: "code",
		client_id: CLIENT_ID$1,
		redirect_uri: REDIRECT_URI,
		scope: "openid profile email offline_access",
		code_challenge: challenge,
		code_challenge_method: "S256",
		state,
		id_token_add_organizations: "true",
		codex_cli_simplified_flow: "true",
		originator: "pi"
	})) url.searchParams.set(key, value);
	let resolveCallback;
	let rejectCallback;
	const callback = new Promise((resolve, reject) => {
		resolveCallback = resolve;
		rejectCallback = reject;
	});
	const server = createServer((req, res) => {
		let received;
		try {
			received = new URL(req.url ?? "/", "http://localhost");
		} catch {
			res.writeHead(400).end();
			return;
		}
		if (received.pathname !== "/auth/callback" || received.searchParams.get("state") !== state || !received.searchParams.get("code")) {
			res.writeHead(400, { "content-type": "text/plain; charset=utf-8" });
			res.end("OpenAI Codex authorization callback was invalid.");
			return;
		}
		res.writeHead(200, { "content-type": "text/plain; charset=utf-8" });
		res.end("OpenAI authentication completed. You can close this window.");
		resolveCallback(received.searchParams.get("code"));
	});
	try {
		await new Promise((resolve, reject) => {
			server.once("error", reject);
			server.listen(1455, process.env.PI_OAUTH_CALLBACK_HOST || "127.0.0.1", () => {
				server.off("error", reject);
				resolve();
			});
		});
		const onAbort = () => rejectCallback(signal.reason);
		signal.addEventListener("abort", onAbort, { once: true });
		const manualAbort = new AbortController();
		try {
			interaction.notify({
				type: "auth_url",
				url: url.href
			});
			const manual = interaction.prompt({
				type: "manual_code",
				message: "Paste the authorization code or redirect URL:",
				placeholder: REDIRECT_URI,
				signal: manualAbort.signal
			}).then((input) => authorizationCode(input, state));
			const code = await Promise.race([callback, manual]);
			if (!code) throw new Error("OpenAI Codex authorization code was missing");
			const response = await requestFetch(`${AUTH_BASE}/oauth/token`, {
				method: "POST",
				headers: { "Content-Type": "application/x-www-form-urlencoded" },
				body: new URLSearchParams({
					grant_type: "authorization_code",
					client_id: CLIENT_ID$1,
					code,
					code_verifier: verifier,
					redirect_uri: REDIRECT_URI
				}),
				signal
			});
			if (!response.ok) throw new Error(`OpenAI Codex token exchange failed (${response.status})`);
			const raw = await response.json();
			if (raw === null || typeof raw !== "object" || Array.isArray(raw)) throw new Error("OpenAI Codex token exchange returned invalid JSON");
			const token = raw;
			if (typeof token.access_token !== "string" || !token.access_token || typeof token.refresh_token !== "string" || !token.refresh_token || typeof token.expires_in !== "number" || !Number.isFinite(token.expires_in) || token.expires_in <= 0) throw new Error("OpenAI Codex token exchange returned invalid fields");
			return {
				type: "oauth",
				access: token.access_token,
				refresh: token.refresh_token,
				expires: Date.now() + token.expires_in * 1e3
			};
		} finally {
			manualAbort.abort();
			signal.removeEventListener("abort", onAbort);
		}
	} finally {
		if (server.listening) server.close();
	}
}
// src/oauth-provider.ts
const TOKEN_URL = "https://auth.openai.com/oauth/token";
const CLIENT_ID = "app_EMoamEEZ73f0CkXaXp7hrann";
function claims$1(token) {
	try {
		const value = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8"));
		if (value && typeof value === "object" && !Array.isArray(value)) return value;
	} catch {}
	return {};
}
/** Full token response, unlike pi-ai's projection which discards id_token. */
async function refreshOpenAICodexCredential(credential, signal, requestFetch = globalThis.fetch) {
	signal.throwIfAborted();
	const response = await requestFetch(TOKEN_URL, {
		method: "POST",
		headers: { "Content-Type": "application/x-www-form-urlencoded" },
		body: new URLSearchParams({
			grant_type: "refresh_token",
			refresh_token: credential.refresh,
			client_id: CLIENT_ID
		}),
		redirect: "error",
		signal
	});
	if (!response.ok) throw new Error(`OpenAI Codex token refresh failed (${response.status})`);
	let raw;
	try {
		raw = await response.json();
	} catch {
		throw new Error("OpenAI Codex token refresh returned invalid JSON");
	}
	if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("OpenAI Codex token refresh returned invalid fields");
	const data = raw;
	for (const key of [
		"access_token",
		"refresh_token",
		"id_token"
	]) if (typeof data[key] !== "string" || !data[key]) throw new Error(`OpenAI Codex token refresh missing ${key}`);
	if (typeof data.expires_in !== "number" || !Number.isFinite(data.expires_in) || data.expires_in <= 0) throw new Error("OpenAI Codex token refresh returned invalid expiry");
	const access = data.access_token;
	const idToken = data.id_token;
	const identity = claims$1(access)["https://api.openai.com/auth"];
	const accountId = identity && typeof identity === "object" ? identity.chatgpt_account_id : void 0;
	const idClaims = claims$1(idToken);
	const idAuth = idClaims["https://api.openai.com/auth"];
	const idAccount = idAuth && typeof idAuth === "object" ? idAuth.chatgpt_account_id : void 0;
	if (typeof accountId !== "string" || !accountId || idAccount !== void 0 && idAccount !== accountId) throw new Error("OpenAI Codex token refresh returned inconsistent account identity");
	return {
		type: "oauth",
		access,
		refresh: data.refresh_token,
		expires: Date.now() + data.expires_in * 1e3,
		accountId,
		idToken,
		...typeof idClaims.email === "string" ? { email: idClaims.email } : {}
	};
}
/** Provider-local OAuth override: no global fetch hook or dependency mutation. */
function openaiCodexProvider$1(requestFetch) {
	const provider = openaiCodexProvider();
	const oauth = provider.auth.oauth;
	return {
		...provider,
		auth: {
			...provider.auth,
			oauth: {
				...oauth,
				refresh: (credential, signal) => refreshOpenAICodexCredential(credential, signal, requestFetch),
				async login(interaction) {
					const transport = requestFetch ?? globalThis.fetch;
					const method = await interaction.prompt({
						type: "select",
						message: "Select OpenAI Codex login method:",
						options: [{
							id: "browser",
							label: "Browser login"
						}, {
							id: "device_code",
							label: "Device code login"
						}]
					});
					let credential;
					if (method === "device_code") credential = await loginOpenAICodexDeviceCode(interaction, transport);
					else if (method === "browser" && requestFetch !== void 0) credential = await loginOpenAICodexBrowser(interaction, transport);
					else if (method === "browser") credential = await oauth.login({
						...interaction,
						prompt: (prompt) => prompt.type === "select" ? Promise.resolve("browser") : interaction.prompt(prompt)
					});
					else throw new Error(`Unknown OpenAI Codex login method: ${method}`);
					return refreshOpenAICodexCredential(credential, AbortSignal.any([interaction.signal, AbortSignal.timeout(15e3)]), requestFetch);
				}
			}
		}
	};
}
// src/credential-document.ts
function isImageApiKey(value) {
	return typeof value === "string" && /^[\x21-\x7e]{10,512}$/u.test(value);
}
function object(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
function claims(token) {
	if (typeof token !== "string") return {};
	try {
		const value = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8"));
		return object(value) ? value : {};
	} catch {
		return {};
	}
}
/** Recognize supported schemas, never arbitrary token-looking fields. */
function decodeCredentialDocument(text, options = {}) {
	let parsed;
	try {
		parsed = JSON.parse(text.replace(/^\uFEFF/, ""));
	} catch {
		throw new Error("openai-codex: credential file is not valid JSON");
	}
	if (!object(parsed)) throw new Error("openai-codex: credential file must contain an object");
	const { imageApiKey, ...root } = parsed;
	if (imageApiKey !== void 0 && !isImageApiKey(imageApiKey)) throw new Error("openai-codex: invalid image API key");
	if (root.version === 1 && root.credential === null && Object.keys(root).length === 2) return {
		credential: void 0,
		imageApiKey,
		update: (credential) => ({
			...parsed,
			credential: credential ?? null
		})
	};
	const matches = [];
	if (root.version === 1 && object(root.credential)) matches.push({
		kind: "dsh",
		key: "credential",
		value: root.credential
	});
	if (object(root.tokens) && ("refresh_token" in root.tokens || root.auth_mode === "chatgpt")) matches.push({
		kind: "codex",
		key: "tokens",
		value: root.tokens
	});
	if (root.type === "codex") matches.push({
		kind: "cpa",
		value: root
	});
	if (root.type === "oauth") matches.push({
		kind: "oauth",
		value: root
	});
	for (const key of ["openai-codex", "openai"]) {
		const value = root[key];
		if (object(value) && value.type === "oauth") matches.push({
			kind: "oauth",
			key,
			value
		});
	}
	if (matches.length !== 1) throw new Error("openai-codex: unsupported or ambiguous credential JSON format");
	const match = matches[0];
	const snake = match.kind === "codex" || match.kind === "cpa";
	const value = match.value;
	const allowed = match.kind === "codex" ? [
		"access_token",
		"refresh_token",
		"account_id",
		"id_token"
	] : match.kind === "cpa" ? [
		"type",
		"access_token",
		"refresh_token",
		"account_id",
		"id_token",
		"expired",
		"last_refresh",
		"email",
		"disabled",
		"proxy_url",
		"prefix"
	] : [
		"type",
		"access",
		"refresh",
		"expires",
		"accountId",
		"idToken",
		"email",
		"enterpriseUrl"
	];
	const rejectUnknown = (fields, names) => {
		const unknown = Object.keys(fields).find((key) => !names.includes(key));
		if (unknown !== void 0) throw new Error(`openai-codex: unsupported credential field ${JSON.stringify(unknown)}`);
	};
	rejectUnknown(value, allowed);
	if (match.kind === "codex") rejectUnknown(root, [
		"auth_mode",
		"OPENAI_API_KEY",
		"tokens",
		"last_refresh"
	]);
	if (match.kind === "dsh") rejectUnknown(root, ["version", "credential"]);
	for (const key of [
		"id_token",
		"idToken",
		"email",
		"enterpriseUrl",
		"proxy_url",
		"prefix",
		"last_refresh",
		"expired"
	]) if (key in value && typeof value[key] !== "string") throw new Error(`openai-codex: invalid credential field ${key}`);
	if ("disabled" in value && typeof value.disabled !== "boolean") throw new Error("openai-codex: invalid credential field disabled");
	if (!snake && value.type !== "oauth") throw new Error("openai-codex: credential type must be oauth");
	const access = value[snake ? "access_token" : "access"];
	const refresh = value[snake ? "refresh_token" : "refresh"];
	const jwt = claims(access);
	const auth = jwt["https://api.openai.com/auth"];
	const accountId = value[snake ? "account_id" : "accountId"] ?? (object(auth) ? auth.chatgpt_account_id : void 0);
	const expires = match.kind === "codex" ? typeof jwt.exp === "number" ? jwt.exp * 1e3 : NaN : match.kind === "cpa" ? Date.parse(String(value.expired)) : value.expires;
	let credential;
	if (!(access === "" && refresh === "")) {
		if (typeof access !== "string" || !access) throw new Error("openai-codex: invalid credential access token");
		if (!(typeof refresh === "string" || refresh === void 0 && options.allowMissingRefresh === true) || refresh === "" && options.allowMissingRefresh !== true) throw new Error("openai-codex: invalid credential refresh token");
		if (typeof accountId !== "string" || !accountId) throw new Error("openai-codex: missing credential accountId");
		if (typeof expires !== "number" || !Number.isFinite(expires) || expires < 0) throw new Error("openai-codex: invalid credential expiry");
		credential = {
			type: "oauth",
			access,
			refresh: typeof refresh === "string" ? refresh : "",
			expires,
			accountId
		};
		const idToken = value[snake ? "id_token" : "idToken"];
		if (typeof idToken === "string" && idToken) credential.idToken = idToken;
		if (typeof value.email === "string" && value.email) credential.email = value.email;
	}
	return {
		credential,
		imageApiKey,
		update(next) {
			if (next && credential && credential.idToken && !next.idToken && next.accountId !== credential.accountId) throw new Error("openai-codex: account change requires a new ID token");
			const updated = { ...value };
			if (snake) {
				updated.access_token = next?.access ?? "";
				updated.refresh_token = next?.refresh ?? "";
				updated.account_id = next?.accountId ?? "";
				if (next?.idToken) updated.id_token = next.idToken;
				else if (!next) updated.id_token = "";
				if ("email" in updated) updated.email = next?.email ?? (next?.accountId === credential?.accountId ? updated.email : "");
				if (match.kind === "cpa") {
					updated.expired = new Date(next?.expires ?? 0).toISOString();
					updated.last_refresh = (/* @__PURE__ */ new Date()).toISOString();
				}
			} else {
				Object.assign(updated, {
					type: "oauth",
					access: next?.access ?? "",
					refresh: next?.refresh ?? "",
					expires: next?.expires ?? 0,
					accountId: next?.accountId ?? ""
				});
				if (next?.idToken) updated.idToken = next.idToken;
				else if (!next) delete updated.idToken;
				if (next?.email) updated.email = next.email;
				else if (!next || next.accountId !== credential?.accountId) delete updated.email;
			}
			const result = match.key ? {
				...root,
				[match.key]: updated
			} : updated;
			if (match.kind === "codex") result.last_refresh = (/* @__PURE__ */ new Date()).toISOString();
			if (imageApiKey !== void 0) result.imageApiKey = imageApiKey;
			return result;
		}
	};
}
// src/store.ts
/**
* Owner-only persistent OAuth credential storage for the OpenAI Codex bundle.
* @module dsh-codex/store
*/
/** Provider route and pi-ai provider id owned by this bundle. */
const OPENAI_CODEX_PROVIDER = "openai-codex";
/** Basename of the OAuth document inside the Harness home. */
const OPENAI_CODEX_AUTH_FILENAME = ".openai-codex-auth.json";
/** Current on-disk format; pre-release readers reject every other version. */
const AUTH_FORMAT_VERSION = 1;
/** Stable reason code for provider auth that requires the external refresher. */
const OPENAI_CODEX_EXTERNAL_REFRESH_CODE = "OPENAI_CODEX_EXTERNAL_REFRESH_REQUIRED";
/** Fixed, secret-free provider-auth failure in external refresh mode. */
const OPENAI_CODEX_EXTERNAL_REFRESH_MESSAGE = "OpenAI Codex access token expired; waiting for the external refresher";
/** Fixed error for a write attempted on an external-mode credential store. */
const OPENAI_CODEX_EXTERNAL_REFRESH_READ_ONLY_MESSAGE = "OpenAI Codex credential store is read-only while credentialRefresh is external";
/** Fixed error for OAuth sign-in or sign-out while another process owns refresh. */
const OPENAI_CODEX_EXTERNAL_REFRESH_SIGN_IN_UNAVAILABLE_MESSAGE = "OpenAI Codex sign-in and sign-out are unavailable while credentialRefresh is external";
/** Raised when provider auth needs an unexpired access token after one external re-read. */
var OpenAICodexExternalRefreshError = class extends ModelsError {
	reason = OPENAI_CODEX_EXTERNAL_REFRESH_CODE;
	constructor() {
		super("oauth", OPENAI_CODEX_EXTERNAL_REFRESH_MESSAGE);
		this.name = "OpenAICodexExternalRefreshError";
	}
};
/** Identify an external-refresh provider-auth failure, including pi-ai's wrapped read error. */
function isOpenAICodexExternalRefreshError(error) {
	let current = error;
	for (let depth = 0; depth < 5; depth++) {
		if (current instanceof OpenAICodexExternalRefreshError) return true;
		if (!(current instanceof Error)) return false;
		if (current.message.includes("OpenAI Codex access token expired; waiting for the external refresher")) return true;
		current = current.cause;
	}
	return false;
}
const pendingWrites = /* @__PURE__ */ new Map();
async function serialize(filename, operation) {
	const next = (pendingWrites.get(filename) ?? Promise.resolve()).catch(() => {}).then(operation);
	pendingWrites.set(filename, next);
	try {
		return await next;
	} finally {
		if (pendingWrites.get(filename) === next) pendingWrites.delete(filename);
	}
}
/** Whether a filesystem error reports an absent path. */
function isENOENT(error) {
	return error?.code === "ENOENT";
}
/** Reject a credential document readable by another POSIX user. */
async function assertOwnerOnly(filename) {
	let mode;
	try {
		mode = (await stat(filename)).mode;
	} catch (error) {
		if (isENOENT(error)) return;
		throw error;
	}
	/* v8 ignore next -- native Windows coverage takes the mode-less branch */
	if (process.platform === "win32") return;
	/* v8 ignore start -- POSIX tests cover this branch; Windows cannot express it */
	if ((mode & 63) !== 0) throw new Error(`openai-codex: ${filename} is readable beyond its owner (mode ${(mode & 511).toString(8)}); run "chmod 600 ${filename}" before starting again`);
	/* v8 ignore stop */
}
/** Validate the strict JSON document without quoting token-bearing input. */
function parseDocument(text, filename, allowMissingRefresh = false) {
	let value;
	try {
		value = JSON.parse(text);
	} catch {
		throw new Error(`openai-codex: ${filename} is not valid JSON`);
	}
	if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error(`openai-codex: ${filename} must contain an object`);
	const document = value;
	if (document["version"] !== AUTH_FORMAT_VERSION) throw new Error(`openai-codex: ${filename} has unsupported auth format version ${String(document["version"])}`);
	if (Object.keys(document).some((key) => ![
		"version",
		"credential",
		"imageApiKey"
	].includes(key))) throw new Error(`openai-codex: ${filename} contains an unknown top-level field`);
	const imageApiKey = document["imageApiKey"];
	if (imageApiKey !== void 0 && !isImageApiKey(imageApiKey)) throw new Error("openai-codex: invalid image API key");
	const extra = imageApiKey === void 0 ? {} : { imageApiKey };
	const raw = document["credential"];
	if (raw === null) return {
		version: AUTH_FORMAT_VERSION,
		credential: null,
		...extra
	};
	if (typeof raw !== "object" || raw === null || Array.isArray(raw)) throw new Error(`openai-codex: ${filename} credential must be an object`);
	const credential = raw;
	if (Object.keys(credential).some((key) => ![
		"type",
		"access",
		"refresh",
		"expires",
		"accountId",
		"idToken",
		"email"
	].includes(key))) throw new Error(`openai-codex: ${filename} credential contains an unknown field`);
	if (credential["type"] !== "oauth") throw new Error(`openai-codex: ${filename} credential type must be oauth`);
	for (const key of [
		"access",
		"refresh",
		"accountId"
	]) {
		const value = credential[key];
		if (key === "refresh" && allowMissingRefresh) {
			if (value !== void 0 && typeof value !== "string") throw new Error(`openai-codex: ${filename} credential refresh must be a non-empty string`);
			continue;
		}
		if (typeof value !== "string" || value.length === 0) throw new Error(`openai-codex: ${filename} credential ${key} must be a non-empty string`);
	}
	if (typeof credential["expires"] !== "number" || !Number.isFinite(credential["expires"]) || credential["expires"] <= 0) throw new Error(`openai-codex: ${filename} credential expires must be a positive finite number`);
	for (const key of ["idToken", "email"]) if (credential[key] !== void 0 && (typeof credential[key] !== "string" || !credential[key])) throw new Error(`openai-codex: invalid credential ${key}`);
	const normalized = allowMissingRefresh && typeof credential["refresh"] !== "string" ? {
		...credential,
		refresh: ""
	} : credential;
	return {
		version: AUTH_FORMAT_VERSION,
		credential: normalized,
		...extra
	};
}
/** Detach a credential from callers that may mutate provider-owned extras. */
function cloneCredential(credential) {
	return structuredClone(credential);
}
/**
* Resolve the default OAuth document path.
* @param dshHome - optional Harness-home override.
* @returns the absolute owner-only document path.
*/
function openAICodexAuthPath(dshHome) {
	return resolve(join(resolveDshHome(dshHome), OPENAI_CODEX_AUTH_FILENAME));
}
/** File-backed pi-ai store scoped to the single OpenAI Codex provider. */
var OpenAICodexCredentialStore = class {
	/** Absolute credential document path. */
	filename;
	/** Configured credential refresh mode. */
	credentialRefresh;
	/**
	* @param filename - explicit document path, defaulting under `$DSH_HOME`.
	*/
	shared;
	constructor(filename, options = {}) {
		this.shared = filename !== void 0;
		this.credentialRefresh = options.credentialRefresh;
		if (filename !== void 0 && !isAbsolute(filename)) throw new Error("openai-codex: credentialFile must be an absolute path");
		this.filename = resolve(filename ?? openAICodexAuthPath());
	}
	get externalRefresh() {
		return this.credentialRefresh === "external";
	}
	async readDocumentText() {
		if (this.shared) try {
			const info = await lstat(this.filename);
			if (!info.isFile() || info.nlink !== 1) throw new Error("openai-codex: shared credential must be a single-link regular file");
		} catch (error) {
			if (!isENOENT(error)) throw error;
		}
		await assertOwnerOnly(this.filename);
		try {
			return await readFile(this.filename, "utf8");
		} catch (error) {
			if (isENOENT(error)) return void 0;
			throw error;
		}
	}
	async readCurrent() {
		const text = await this.readDocumentText();
		if (text === void 0) return void 0;
		const credential = this.shared ? decodeCredentialDocument(text, { allowMissingRefresh: this.externalRefresh }).credential : parseDocument(text, this.filename, this.externalRefresh).credential;
		return credential ? cloneCredential(credential) : void 0;
	}
	async readImageApiKey() {
		const text = await this.readDocumentText();
		if (text === void 0) return void 0;
		return (this.shared ? decodeCredentialDocument(text, { allowMissingRefresh: this.externalRefresh }) : parseDocument(text, this.filename, this.externalRefresh)).imageApiKey;
	}
	async imageApiKeyMask() {
		const key = await this.readImageApiKey();
		return key === void 0 ? null : `${key.slice(0, 5)}**********${key.slice(-4)}`;
	}
	async saveImageApiKey(key) {
		if (!isImageApiKey(key)) throw new Error("openai-codex: invalid image API key");
		if (this.externalRefresh) throw new Error(OPENAI_CODEX_EXTERNAL_REFRESH_READ_ONLY_MESSAGE);
		await mkdir(dirname(this.filename), {
			recursive: true,
			mode: 448
		});
		await (this.shared ? serialize : withFileLock)(this.filename, async () => {
			const text = await this.readDocumentText();
			if (this.shared && text !== void 0) decodeCredentialDocument(text);
			const document = text === void 0 ? {
				version: AUTH_FORMAT_VERSION,
				credential: null
			} : this.shared ? JSON.parse(text.replace(/^\uFEFF/u, "")) : parseDocument(text, this.filename);
			await writeFileAtomic(this.filename, `${JSON.stringify({
				...document,
				imageApiKey: key
			}, null, 2)}\n`, {
				mode: 384,
				dirMode: 448
			});
		});
	}
	/** @inheritdoc */
	async read(providerId) {
		return providerId === "openai-codex" ? this.readCurrent() : void 0;
	}
	/** @inheritdoc */
	async list() {
		return await this.readCurrent() === void 0 ? [] : [{
			providerId: OPENAI_CODEX_PROVIDER,
			type: "oauth"
		}];
	}
	/** @inheritdoc */
	async modify(providerId, fn) {
		if (providerId !== "openai-codex") throw new Error(`openai-codex: credential store does not own provider "${providerId}"`);
		if (this.externalRefresh) {
			const current = await this.readCurrent();
			if (current === void 0 || !(current.expires > Date.now())) throw new OpenAICodexExternalRefreshError();
			return current;
		}
		await mkdir(dirname(this.filename), {
			recursive: true,
			mode: 448
		});
		return (this.shared ? serialize : withFileLock)(this.filename, async () => {
			const current = await this.readCurrent();
			const candidate = await fn(current === void 0 ? void 0 : cloneCredential(current));
			if (candidate === void 0) return current;
			const document = parseDocument(JSON.stringify({
				version: AUTH_FORMAT_VERSION,
				credential: candidate
			}), this.filename);
			const nextCredential = document.credential;
			let output = {
				...document,
				imageApiKey: this.shared ? void 0 : await this.readImageApiKey()
			};
			if (this.shared) {
				await assertOwnerOnly(this.filename);
				try {
					const source = decodeCredentialDocument(await readFile(this.filename, "utf8"));
					if (JSON.stringify(source.credential) !== JSON.stringify(current)) throw new Error("openai-codex: credential changed during update; reload before retrying");
					output = source.update(nextCredential);
					decodeCredentialDocument(JSON.stringify(output));
				} catch (error) {
					if (!isENOENT(error)) throw error;
					if (current !== void 0) throw new Error("openai-codex: credential file was removed during update");
				}
			}
			await writeFileAtomic(this.filename, `${JSON.stringify(output, null, 2)}\n`, {
				mode: 384,
				dirMode: 448
			});
			return cloneCredential(nextCredential);
		});
	}
	/** @inheritdoc */
	async delete(providerId) {
		if (providerId !== "openai-codex") return;
		if (this.externalRefresh) throw new Error(OPENAI_CODEX_EXTERNAL_REFRESH_READ_ONLY_MESSAGE);
		await mkdir(dirname(this.filename), {
			recursive: true,
			mode: 448
		});
		if (!this.shared) {
			await withFileLock(this.filename, async () => {
				const imageApiKey = await this.readImageApiKey();
				if (imageApiKey === void 0) await rm(this.filename, { force: true });
				else await writeFileAtomic(this.filename, `${JSON.stringify({
					version: AUTH_FORMAT_VERSION,
					credential: null,
					imageApiKey
				}, null, 2)}\n`, {
					mode: 384,
					dirMode: 448
				});
			});
			return;
		}
		await serialize(this.filename, async () => {
			await this.readCurrent();
			let text;
			try {
				text = await readFile(this.filename, "utf8");
			} catch (error) {
				if (isENOENT(error)) return;
				throw error;
			}
			const document = decodeCredentialDocument(text);
			await writeFileAtomic(this.filename, `${JSON.stringify(document.update(void 0), null, 2)}\n`, {
				mode: 384,
				dirMode: 448
			});
		});
	}
};
/**
* Credential store for pi-ai provider auth: external mode re-reads the file
* once for a missing or expired access token, then fails without refreshing.
*/
function openAICodexProviderCredentialStore(store) {
	if (store.credentialRefresh !== "external") return store;
	const usable = (credential) => credential?.type === "oauth" && typeof credential.expires === "number" && Number.isFinite(credential.expires) && credential.expires > Date.now();
	const readUsable = async (providerId) => {
		if (providerId !== "openai-codex") return store.read(providerId);
		const first = await store.read(providerId);
		if (usable(first)) return first;
		const second = await store.read(providerId);
		if (usable(second)) return second;
		throw new OpenAICodexExternalRefreshError();
	};
	return {
		read: async (providerId) => readUsable(providerId),
		list: async () => store.list(),
		modify: (providerId, fn) => store.modify(providerId, fn),
		delete: async (providerId) => store.delete(providerId)
	};
}
// src/search.ts
/**
* OpenAI Codex standalone web search over the dsh web provider seam.
* @module dsh-codex/search
*/
/** Stable dsh web-provider id selected by the bundle patch. */
const OPENAI_CODEX_SEARCH_PROVIDER = OPENAI_CODEX_PROVIDER;
/** Trusted first-party Codex base; OAuth credentials never cross to a configured origin. */
const OPENAI_CODEX_BASE_URL = "https://chatgpt.com/backend-api/codex";
/** Standalone search endpoint used by the official Codex client. */
const OPENAI_CODEX_SEARCH_URL = `${OPENAI_CODEX_BASE_URL}/alpha/search`;
/** Default model used by the standalone search endpoint. */
const DEFAULT_OPENAI_CODEX_SEARCH_MODEL = "gpt-5.6-sol";
/** Default search mode, matching the official local Codex client. */
const DEFAULT_OPENAI_CODEX_SEARCH_MODE = "cached";
/** Default provider search-context size. */
const DEFAULT_OPENAI_CODEX_SEARCH_CONTEXT_SIZE = "medium";
/** Default output budget for the standalone search response. */
const DEFAULT_OPENAI_CODEX_SEARCH_MAX_OUTPUT_TOKENS = 1e4;
const MAX_SEARCH_RESPONSE_BYTES = 33554432;
/** Convert the configured mode to the official endpoint field. */
function externalWebAccess(mode) {
	switch (mode) {
		case "cached": return false;
		case "indexed": return "indexed";
		case "live": return true;
	}
}
/** Extract the account id paired with one OAuth access token. */
function accountIdFromToken(access) {
	try {
		const parts = access.split(".");
		if (parts.length !== 3 || parts[1] === void 0) throw new Error("invalid JWT");
		const auth = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"))["https://api.openai.com/auth"];
		if (typeof auth !== "object" || auth === null || Array.isArray(auth)) throw new Error("missing auth claim");
		const accountId = auth["chatgpt_account_id"];
		if (typeof accountId !== "string" || accountId.length === 0) throw new Error("missing account id");
		return accountId;
	} catch (error) {
		throw new WebError("OpenAI Codex search credential has no usable account id; run \"dsh openai-codex login\" again", "WEB_PROVIDER_CREDENTIAL_MISSING", { cause: error });
	}
}
/** Whether an opaque value is a non-array record. */
function isRecord(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
/** Read an optional non-empty string field. */
function optionalString(record, key) {
	const value = record[key];
	return typeof value === "string" && value.length > 0 ? value : void 0;
}
/** Accept only citeable HTTP(S) URLs from opaque result DTOs. */
function citeableUrl(value) {
	if (typeof value !== "string") return void 0;
	try {
		const url = new URL(value);
		return url.protocol === "http:" || url.protocol === "https:" ? value : void 0;
	} catch {
		return;
	}
}
/**
* Map the standalone endpoint's forward-compatible result DTOs into the dsh
* web result. Unknown DTO types and fields are ignored; malformed envelope
* fields fail at the network boundary.
* @param value - parsed response JSON.
* @returns normalized answer and citeable sources.
*/
function mapOpenAICodexSearchResponse(value) {
	if (!isRecord(value) || typeof value["output"] !== "string") throw new WebError("OpenAI Codex returned a search response without string output", "WEB_PROVIDER_ERROR");
	const output = value["output"];
	const rawResults = value["results"];
	if (rawResults !== void 0 && !Array.isArray(rawResults)) throw new WebError("OpenAI Codex returned a search response with non-array results", "WEB_PROVIDER_ERROR");
	const sources = [];
	const seen = /* @__PURE__ */ new Set();
	for (const item of rawResults ?? []) {
		if (!isRecord(item) || item["type"] !== "text_result") continue;
		const url = citeableUrl(item["url"]);
		if (url === void 0 || seen.has(url)) continue;
		seen.add(url);
		const title = optionalString(item, "title");
		const snippet = optionalString(item, "snippet");
		sources.push({
			url,
			...title === void 0 ? {} : { title },
			...snippet === void 0 ? {} : { snippet }
		});
	}
	return {
		...output.length === 0 ? {} : { content: output },
		sources,
		truncated: false
	};
}
/** Stable cancellation error for every provider phase. */
function searchAborted(signal, fallback) {
	return new WebError("OpenAI Codex search aborted", "WEB_ABORTED", { cause: signal?.aborted === true ? signal.reason : fallback });
}
/** Throw the provider's stable cancellation error when the caller already aborted. */
function throwIfSearchAborted(signal) {
	if (signal?.aborted === true) throw searchAborted(signal);
}
/** True for native fetch cancellation. */
function isAbortError(error) {
	return error instanceof DOMException && error.name === "AbortError";
}
/** Race an asynchronous auth refresh against caller cancellation. */
function abortable(operation, signal) {
	if (signal === void 0) return operation;
	if (signal.aborted) return Promise.reject(searchAborted(signal));
	return new Promise((resolve, reject) => {
		const onAbort = () => {
			reject(searchAborted(signal));
		};
		signal.addEventListener("abort", onAbort, { once: true });
		operation.then((value) => {
			signal.removeEventListener("abort", onAbort);
			resolve(value);
		}, (error) => {
			signal.removeEventListener("abort", onAbort);
			reject(error);
		});
	});
}
/** Keep provider diagnostics bounded and remove JWT-like material. */
function providerMessage(value, access) {
	if (!isRecord(value)) return void 0;
	const error = value["error"];
	return (typeof error === "string" ? error : isRecord(error) && typeof error["message"] === "string" ? error["message"] : typeof value["message"] === "string" ? value["message"] : void 0)?.replaceAll(access, "[REDACTED]").replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/gu, "[REDACTED]").slice(0, 1e3);
}
async function readSearchResponse(response, signal) {
	const reader = response.body?.getReader();
	if (reader === void 0) throw new Error("Missing search response body");
	const decoder = new TextDecoder();
	let result = "";
	let received = 0;
	let complete = false;
	try {
		while (true) {
			const chunk = await abortable(reader.read(), signal);
			if (chunk.done) {
				complete = true;
				break;
			}
			received += chunk.value.byteLength;
			if (received > MAX_SEARCH_RESPONSE_BYTES) throw new Error("Search response exceeded the byte limit");
			result += decoder.decode(chunk.value, { stream: true });
		}
		return JSON.parse(result + decoder.decode());
	} finally {
		if (!complete) reader.cancel().catch(() => void 0);
		reader.releaseLock();
	}
}
/** Shared authenticated transport for the two Codex search entry points. */
var OpenAICodexSearchClient = class {
	options;
	models;
	constructor(options) {
		this.options = options;
		const models = createModels({ credentials: openAICodexProviderCredentialStore(options.credentials) });
		models.setProvider(openaiCodexProvider$1(options.fetch));
		this.models = models;
	}
	async request(buildBody, signal) {
		throwIfSearchAborted(signal);
		let auth;
		try {
			auth = await abortable(this.models.getAuth(OPENAI_CODEX_PROVIDER, signal === void 0 ? void 0 : { signal }), signal);
		} catch (error) {
			throwIfSearchAborted(signal);
			if (isAbortError(error)) throw searchAborted(signal, error);
			throw new WebError("OpenAI Codex search credential resolution failed", "WEB_PROVIDER_ERROR", { cause: error });
		}
		const access = auth?.auth.apiKey;
		if (access === void 0 || access.length === 0) throw new WebError("OpenAI Codex search is signed out; run \"dsh openai-codex login\"", "WEB_PROVIDER_CREDENTIAL_MISSING");
		const accountId = accountIdFromToken(access);
		throwIfSearchAborted(signal);
		const body = buildBody();
		throwIfSearchAborted(signal);
		let response;
		try {
			response = await abortable((this.options.fetch ?? globalThis.fetch)(OPENAI_CODEX_SEARCH_URL, {
				method: "POST",
				redirect: "error",
				headers: {
					authorization: `Bearer ${access}`,
					"chatgpt-account-id": accountId,
					"content-type": "application/json",
					accept: "application/json",
					originator: "deepseek-harness"
				},
				body: JSON.stringify(body),
				...signal === void 0 ? {} : { signal }
			}), signal);
		} catch (error) {
			throwIfSearchAborted(signal);
			if (isAbortError(error)) throw searchAborted(signal, error);
			throw new WebError("OpenAI Codex search request failed", "WEB_PROVIDER_ERROR", { cause: error });
		}
		let payload;
		try {
			payload = await readSearchResponse(response, signal);
		} catch (error) {
			throwIfSearchAborted(signal);
			if (isAbortError(error)) throw searchAborted(signal, error);
			if (response.ok) throw new WebError(`OpenAI Codex returned an unprocessable search response (HTTP ${response.status})`, "WEB_PROVIDER_ERROR", { cause: error });
		}
		if (!response.ok) {
			const detail = providerMessage(payload, access);
			const message = detail === void 0 ? `OpenAI Codex search failed (HTTP ${response.status})` : `OpenAI Codex search failed (HTTP ${response.status}): ${detail}`;
			throw new WebError(response.status === 401 || response.status === 403 ? `${message}; run "dsh openai-codex login" again` : message, response.status === 401 || response.status === 403 ? "WEB_PROVIDER_CREDENTIAL_MISSING" : "WEB_PROVIDER_ERROR");
		}
		return payload;
	}
};
/** OpenAI Codex standalone-search provider using the same refreshable OAuth store as the LLM route. */
var OpenAICodexSearchProvider = class {
	options;
	id = OPENAI_CODEX_SEARCH_PROVIDER;
	client;
	constructor(options) {
		this.options = options;
		this.client = new OpenAICodexSearchClient(options);
	}
	/** The local configuration is usable; credential presence is resolved per request. */
	available() {
		return this.options.model.length > 0 && Number.isInteger(this.options.maxOutputTokens) && this.options.maxOutputTokens > 0;
	}
	/** @inheritdoc */
	async search(request, signal) {
		return mapOpenAICodexSearchResponse(await this.client.request(() => {
			const body = {
				id: this.options.resolveRequestId(),
				model: this.options.model,
				input: [{
					type: "message",
					role: "user",
					content: [{
						type: "input_text",
						text: request.query
					}]
				}],
				commands: { search_query: [{ q: request.query }] },
				settings: {
					search_context_size: this.options.contextSize,
					allowed_callers: ["direct"],
					external_web_access: externalWebAccess(this.options.mode)
				},
				max_output_tokens: this.options.maxOutputTokens
			};
			this.options.recordRequest?.({
				endpoint: OPENAI_CODEX_SEARCH_URL,
				body
			});
			return body;
		}, signal));
	}
};
// src/search-event.ts
/** Same-generation read compatibility for the retired Codex search Session event. */
/** Retired log event written by dsh-codex versions before 0.3.0. */
const OPENAI_CODEX_SEARCH_MODEL_REQUEST_EVENT = "web/openai-codex-search-llm-request";
/**
* Register the plugin-owned event in the running Harness vocabulary. The
* public DSH build exports its known-event collection as read-only because
* core code must not mutate it accidentally; the runtime value is the Set
* consulted by current-format reads. Historical formats require the explicit
* `repair-session` command because their build-static migration runs first.
*/
function installOpenAICodexSearchEvent() {
	if (!(KNOWN_SESSION_EVENT_TYPES instanceof Set)) throw new Error("dsh-openai-codex: this Harness build does not expose an extensible session event vocabulary");
	KNOWN_SESSION_EVENT_TYPES.add(OPENAI_CODEX_SEARCH_MODEL_REQUEST_EVENT);
}
export { openAICodexAuthPath as C, refreshOpenAICodexCredential as E, isOpenAICodexExternalRefreshError as S, openaiCodexProvider$1 as T, OPENAI_CODEX_EXTERNAL_REFRESH_READ_ONLY_MESSAGE as _, DEFAULT_OPENAI_CODEX_SEARCH_MODE as a, OpenAICodexCredentialStore as b, OPENAI_CODEX_SEARCH_PROVIDER as c, OpenAICodexSearchProvider as d, externalWebAccess as f, OPENAI_CODEX_EXTERNAL_REFRESH_MESSAGE as g, OPENAI_CODEX_EXTERNAL_REFRESH_CODE as h, DEFAULT_OPENAI_CODEX_SEARCH_MAX_OUTPUT_TOKENS as i, OPENAI_CODEX_SEARCH_URL as l, OPENAI_CODEX_AUTH_FILENAME as m, installOpenAICodexSearchEvent as n, DEFAULT_OPENAI_CODEX_SEARCH_MODEL as o, mapOpenAICodexSearchResponse as p, DEFAULT_OPENAI_CODEX_SEARCH_CONTEXT_SIZE as r, OPENAI_CODEX_BASE_URL as s, OPENAI_CODEX_SEARCH_MODEL_REQUEST_EVENT as t, OpenAICodexSearchClient as u, OPENAI_CODEX_EXTERNAL_REFRESH_SIGN_IN_UNAVAILABLE_MESSAGE as v, openAICodexProviderCredentialStore as w, OpenAICodexExternalRefreshError as x, OPENAI_CODEX_PROVIDER as y };
