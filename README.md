# dsh Codex

English | [中文](README.zh.md)

**[Migration guide: repair Sessions created by dsh-codex versions before 0.3.0](docs/session-repair.md)**

Use a ChatGPT subscription in [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) through OpenAI's Codex sign-in flow—no OpenAI Platform API key required and no dsh source patch required.

`dsh-codex` is an independent dsh bundle. It adds:

- ChatGPT OAuth from the dsh Settings panel or a standalone CLI, with automatic token refresh
- the Codex GPT catalog, including vision-capable models when the account offers them
- a live client-side context-window capacity override for dsh's token meter and compaction policy
- streaming, tool calls, reasoning replay, prompt caching, and dsh compaction through the normal LLM service
- an optional `web_run` tool using Codex standalone search
- native audio and sampled video analysis for GPT-6.3 Astra, plus three runtime skills
- an `imagegen` tool with a selectable GPT Image backend, workspace or conversation reference images, and automatic workspace output
- browser image input through dsh's existing paste and drop controls
- a per-conversation Fast Mode switch and compact weekly quota indicator in the Web composer
- a three-scope HTTP(S) proxy control for Codex-only or process-wide routing

ChatGPT subscription authentication and usage-based OpenAI API access are different products. This plugin uses the ChatGPT Codex backend only; it does not turn a subscription into a general-purpose OpenAI API credential.

## Compatibility

Verified with DSH 0.3.0-rc.4 through source review, automated tests and isolated Web loading.

Verified with DSH 0.3.0-rc.1 through source review, automated checks and an isolated Web session. Desktop startup confirmed activation. The media tools were verified with synthetic clips and a signed-in Codex subscription through the DSH runtime. The new features have not been exercised in Desktop.

## Install

This fork is based on [Yan-Zero/dsh-codex](https://github.com/Yan-Zero/dsh-codex). Install the prebuilt fork from its Git repository.

```sh
dsh plugin --profile web add "git+https://github.com/iBobby-DSH-Plugins/dsh-codex.git"
dsh web
```

From a DeepSeek Harness source checkout, use `pnpm dsh plugin --profile web add "git+https://github.com/iBobby-DSH-Plugins/dsh-codex.git"`. A local plugin checkout can still be installed with `link:/absolute/path/to/dsh-codex` for development.

Open **Settings → OpenAI Codex** and choose **Browser sign-in** or **Device code**. Browser sign-in shows an authorization link; click it to open the system browser, which returns to the dsh host's localhost callback when both run on the same machine. Device code works when the browser is on another machine. The account page shows live Codex quota bars and exact remaining percentages; exact credit balances or workspace limits appear only when the account API supplies them.

Loopback Web pages are trusted automatically. If dsh runs on another machine, the account page shows the exact origin command that must be approved on the dsh host, for example `dsh plugin --profile web exec dsh-codex trust-origin http://host:port`. The allowlist is exact-origin, stored separately from OAuth credentials, and can be inspected or revoked with `trusted-origins` and `untrust-origin`.

The CLI remains available for terminal and headless installations:

```sh
dsh plugin --profile web exec dsh-codex login
dsh plugin --profile web exec dsh-codex login --device-code
dsh plugin --profile web exec dsh-codex status
dsh plugin --profile web exec dsh-codex doctor --json
dsh plugin --profile web exec dsh-codex logout
```

For `dsh-tui`, install the bundle into the same profile:

```sh
dsh plugin --profile dsh-tui add "git+https://github.com/iBobby-DSH-Plugins/dsh-codex.git"
```

After restarting the TUI, `/model` lists the `openai-codex` catalog. With no explicit route or saved selection, the TUI adopts the bundle's `gpt-5.6-sol` default. Use `/codex status|login|logout|usage|config` for the account and live settings, and `/codex set` to list available switches. `/codex login` shows a browser URL, and `/codex login device` shows a device code for remote terminals. The TUI's `/settings` also exposes Codex's scalar controls through the same dsh settings namespace. Model visibility and the proxy URL remain editable in Web Settings. Both front doors share credentials and live preferences.

Codex, Claude Code, and other automation agents should follow [INSTALL.md](INSTALL.md). It is a complete, idempotent runbook and does not require reading this repository's source or design notes.

The bundle selects `openai-codex` / `gpt-5.6-sol` for new agents. A model already saved in dsh settings still takes precedence; the model picker can select any other Codex model visible to the signed-in account.

If a model reaches its usage limit, use the model picker to switch models.

## Model catalog

When signed in, the plugin fetches the account’s catalog from the Codex subscription endpoint. It reads the latest stable Codex CLI release tag from GitHub to set `client_version`. Models and capabilities come from that endpoint. The last successful catalog is cached in memory for the active account.

Saved model selections are preserved through temporary catalog failures. Subscription model prices are unavailable from this endpoint, so the token-cost estimate is zero.

By default, the model picker advertises the complete `openai-codex` catalog. Open **Settings → OpenAI Codex** and use the model checkboxes to choose which entries remain visible. The selection is live and durable; dsh refreshes the Web and TUI model directories after it changes.

**Automatic** shows the latest version in each GPT Astra, Sol, Terra, and Luna family, along with all other models. Turn it off to restore your manual selection.

The same initial subset can be seeded through `models` on the `llm-openai-codex` entry while preserving provider order:

```yaml
- id: llm-openai-codex
  config:
    models:
      - gpt-6-luna
      - gpt-6-sol
```

The checkboxes and `models` setting control discovery only. A hidden model already stored in an existing session or supplied explicitly remains resolvable, so narrowing the picker does not invalidate older records. Omit `models` to start with the full catalog; an empty list advertises no models.

## Context window

Edit the context window in each row of **Settings → OpenAI Codex → Models shown in the selector**. Enter `512` for 512,000 tokens. Press Enter or leave the field to save. Clear it to restore the default. Terra defaults to 500K, Luna to 300K, and Daybreak, Astra, Sol, and other models to 1M. For GPT-6.3 Astra the default also respects the catalog maximum (872K at verification). Existing global `contextWindow` values remain a fallback for rows without a manual override.

The first group contains the newest model in each suffix family, followed by Daybreak models. Remaining `gpt-version-family` models are grouped by descending version, with Astra, Sol, Terra, and Luna first within each group. Other slugs appear last in descending order.

This mirrors Codex CLI's `model_context_window` concept on the Harness side; no context-window field is sent to the Responses endpoint. The resolved capacity drives dsh's context meter, overflow classification, output-token clamping, and automatic-compaction threshold. A smaller value compacts earlier. A larger value does not increase the backend model's real capacity, so unsupported values can still end in a provider overflow error.

## Network proxy

Open **Settings → OpenAI Codex → Network proxy** to select one of three scopes:

- **Follow dsh** leaves networking untouched. Codex inherits any process-wide proxy configured when dsh started.
- **Codex only** applies the selected proxy to Codex model requests over WebSocket and HTTP, native compaction, standalone search, image generation, quota reads, and OAuth login and refresh started from Settings or TUI. Standalone CLI login follows the process policy.
- **All dsh** applies the proxy process-wide, including OAuth; requests from other plugins are affected too. Turning it off restores the policy that was active before this plugin overrode it.

The URL accepts `http://` and `https://` proxies. Leave it blank to use `DSH_CODEX_PROXY`, then the standard `HTTP_PROXY`, `HTTPS_PROXY`, `ALL_PROXY`, and `NO_PROXY` environment variables. The default mode is **Follow dsh**, so installing the plugin never silently changes the process dispatcher.

## Audio and video

Select GPT-6.3 Astra on `openai-codex` and attach a recording or specify a readable file path. Ask for a transcript, a timeline, or a description of a particular interval. The runtime skills are `audio-understanding`, `video-understanding`, and `imagegen`. `imagegen` is listed for every model like its tool. The audio and video skills and their tools exist only while the session's current model is GPT-6.3 Astra on `openai-codex` and the account catalog advertises both audio and image input for it; other Codex models and DSH's built-in models never see them in the skill catalog, and a `skill` load by name fails.

Use `get_metadata` with a workspace `path` or `recent_file` (1 selects the latest user file). Reuse the returned `source_ref` in this session. The metadata step runs locally. `video_view` accepts a time window in seconds, an optional frame rate and a maximum short side in pixels or exact dimensions. For example, to inspect a screen recording at 42 seconds, request `start: 42, end: 42.2, fps: 1, resolution: 1080`. Choose `modalities: ["frames"]`, `["audio"]`, both, or `[]` for metadata alone. For speech, `audio_understanding` accepts the same source choices and time window.

Each page covers up to ten minutes and 12 frames. Pass `next_cursor` as `cursor` with the same source reference and options to continue. Sampling can miss brief events. In PTC, use `inspect(result)` to expose the selected page. The main Astra request receives native audio and images in the tool result. There is no separate analysis request. Media and follow-ups consume model quota. Avoid these tools for offline-only work.

DSH stores source snapshots and samples locally. The plugin does not use a cloud file store. Selected media is transmitted to Codex during inference and may be replayed in subsequent requests and compaction. The Host needs FFprobe and FFmpeg with fd support and Opus encoding. Source files are limited to 128 MiB. See [media routing](docs/design.md#media-routing) for replay limits.

Verified reasoning levels are `low`, `medium`, `high`, `xhigh` and `max`. The subscription endpoint rejected `off`, `none`, `minimal`, `ultra` and `persistent`, even though the last two appear in the catalog.

## Images

Image support uses dsh's durable attachment path:

- paste an image into the Web composer with <kbd>Ctrl</kbd>+<kbd>V</kbd>, or drag and drop it;
- on Windows, paste a clipboard image with <kbd>Ctrl</kbd>+<kbd>V</kbd> in the adapted dsh-tui, or enter `@relative/image.png`; clipboard images go straight to the attachment store, while path images use the active workspace filesystem;
- ask the model to read a workspace image with Harness's built-in `read_image` tool;
- PNG, JPEG, WebP, and GIF are accepted within the active dsh attachment limits;
- only a model that explicitly advertises image input may receive an image.

`imagegen` is available to any vision-capable conversation model. The current model writes an ordinary prompt and may select either `referenced_image_paths` or `num_last_images_to_include`; the plugin reads the bytes from `ctx.fs` or the attachment store and sends them to the configured GPT Image backend. The model never emits base64. Set `transparent_background: true` for transparency or `gif` for a looping animation. `gif` accepts `frame_count` from 2 to 16 and `frame_duration_ms` from 20 to 2,000. Results retain the available request ID, generation ID, and image metadata. The original is written to `output_path` or a unique `generated-<timestamp>-<id>.png` or `.gif` in the active workspace. Harness stores a static inline preview of generated GIFs. Local saving is included in this plugin, while `dsh-remote-ssh` supplies the remote AHP write path when that plugin owns the workspace.

Set `imagegenOutput: attachment` to use `imagegen` from models without image input and avoid workspace writes. This mode skips the vision-modality requirement while keeping `shareImagegenWithOtherModels` and provider access checks unchanged. The generated PNG or GIF is still saved as a Harness attachment and returned with its request, generation, and image metadata, but the result has no `file` or `writeError`; the plugin does not call `ctx.fs.resolve` or the `fs/write-intent` waterfall and leaves the workspace untouched. A vision-capable current model keeps receiving the deferred image user message, while a text-only model does not. The default `imagegenOutput: workspace` preserves the existing file-writing behavior.

In Settings, choose GPT Image 2 (default), GPT Image 2.5 Sunburst or Flare, GPT Image 2.6 Sunburst or Flare, or enter a custom model slug. Generation and editing use your ChatGPT subscription by default. Choose **API Key** to use the OpenAI Images API with a separate key saved alongside the OAuth credentials. The settings page displays only a masked key. **Image generation for other models** defaults on. Turning it off limits `imagegen` to Codex vision models.

For an eligible Codex GPT conversation, the Web composer also exposes a session-local Fast Mode switch. For models that advertise Fast in the remote catalog, the switch sends `service_tier: "priority"` with the matching routing hint. A neighboring quota bar shows the weekly limit and reset time, and refreshes when Responses HTTP headers or WebSocket events deliver updated limits. The **Force 1.5× speed by default** setting is off by default. When enabled, requests for supported models use Fast Mode and consume quota faster.

## Search

**Settings → OpenAI Codex → Use Codex search** is off by default. Enable it with a valid Codex login to replace DSH's `web_search` and `web_fetch` with one `web_run` tool for any conversation model. Chat retains native web tools when its preset excludes `web_run`. Existing conversations apply the change at the next model step. If a Codex search request fails, the current turn loses `web_run` and regains `web_fetch`. The next turn checks whether it can use Codex search again.

`web_run` uses Codex's standalone search endpoint for web, scientific literature and image queries, opening pages and following links, finding text, PDF page screenshots, and finance, weather, sports and time lookups. You can batch operations and reuse reference IDs. If your profile explicitly pins `web.searchProvider` to `openai-codex` from an older setup, clear that override so the disabled switch uses your native DSH selection.

Set `searchPolicy: external` when a host plugin owns per-agent search selection and failure fallback. In this mode the plugin still publishes `web_run` while Codex search is enabled and account-verified, but it never calls `agent.ctx.tools.restrict`, never hides `web_run` after a failed request, and the wrapped tool no longer throws the built-in "unavailable for this turn" error. Request-error notification and readiness reset on missing credentials remain active. The host can query `ctx.openAICodex.searchEnabled()` and `ctx.openAICodex.searchReady(signal?)`. With `searchPolicy` omitted, the default replacement and same-turn `web_fetch` fallback are unchanged.

With `credentialRefresh: external`, search readiness uses only the local credential expiry and sends no ChatGPT usage request; `reset()` is a no-op. With `searchPolicy: external`, executing `web_run` checks the current local credential directly instead of cached agent mode, so a credential file that appears after the agent was created works on the next turn; a missing or expired token throws the external-refresh error without refreshing. Registry publication stays on the existing `turn/start`, `step/end`, `turn/end`, `agent/status`, and `agent/created` boundaries.

Configure the `llm-openai-codex` row in a profile patch:

```yaml
- id: llm-openai-codex
  config:
    searchMode: live
    searchContextSize: medium
```

| Field | Default | Values |
|---|---:|---|
| `searchModel` | `gpt-5.6-sol` | a Codex model id |
| `searchMode` | `cached` | `cached`, `indexed`, `live` |
| `searchContextSize` | `medium` | `low`, `medium`, `high` |
| `searchMaxOutputTokens` | `10000` | positive integer |
| `searchPolicy` | undefined (built in) | `external` |

dsh-codex 0.3.0 no longer writes the retired `web/openai-codex-search-llm-request` event. Earlier releases wrote that external event without an ignorable envelope marker, so a later Harness format migration can refuse the otherwise intact Session. Ordinary `web_search` calls and results remain durable through Harness's existing `tool/call` and `tool/result` events.

Affected users should follow the **[historical Session repair guide](docs/session-repair.md)**. The command is dry-run by default, preserves the source generation, and requires explicit `--apply` after dsh is stopped.

## Responses API settings

The Settings page offers **Reasoning summary** with Auto (default), Concise, Detailed, and None. Changes apply on the next model call in existing chats. Summary style is independent of reasoning effort.

Codex model requests start on WebSocket with `store: false`. When the same connection can continue the previous response, the request sends `previous_response_id` and only the new input. A new connection or incompatible context sends the full input. If the WebSocket transport falls back to HTTP/SSE, that session continues on HTTP/SSE.

**Native Responses compaction** is off by default, so `dsh-compaction-basic` uses a text summary. Enabling it follows the Codex V2 flow. It sends the existing history plus a `compaction_trigger` item through `codex/responses`, retains recent client messages with the returned encrypted compaction item inside the Harness checkpoint, and restores those native items on later requests. Existing checkpoints remain readable after the switch is disabled. If V2 compaction is unavailable or fails, the same call falls back to the existing Harness model summary.

Responses requests ask for sequential delivery when requesting reasoning summaries and reuse the routing token within a turn when the backend supplies one. Models that advertise Responses Lite use its request format.

In a running conversation, the Harness model picker applies changes to the next model step. On supported Codex models, effort changes are recorded as `configuration_update` input items while the request retains the original effort for cache reuse. A generation already in progress completes at its existing effort.

When compaction uses the session's selected provider and model, both text summaries and native compaction use the current reasoning effort, including a selection made just before compacting.

## Credentials and privacy

dsh keeps this login separate from Codex CLI/Desktop by default:

- credentials are stored at `$DSH_HOME/.openai-codex-auth.json` (`~/.dsh` by default);
- writes are atomic and token refresh is locked across local dsh processes;
- browser status and diagnostics never return token values;
- `~/.codex/auth.json` is never copied or modified.

Keeping the stores separate prevents two clients from racing the same rotating refresh token. Removing the bundle does not delete the credential; use the account page or `logout` command when the local account should be removed.

To share an existing login, set the plugin's `credentialFile` to an absolute JSON file path, for example `C:/Users/you/.codex/auth.json`. Existing documents are recognized by shape: Codex `tokens`, CPA/CLIProxyAPI `type: codex`, OpenCode `openai`, Pi `openai-codex`, flat OAuth, or native dsh. Unknown, ambiguous, incomplete, and API-key-only documents fail explicitly; a missing file is created in native dsh format. Use a regular file, not a symlink or hard link, with owner-only permissions on POSIX.

The selected credential must contain only recognized fields; unknown fields are rejected before refresh or writing, with field names but not values in diagnostics. Updates preserve the detected layout, recognized metadata, and other providers' independent entries. A provider-local OAuth refresh handler retains and writes the new access, refresh, and ID tokens, plus email when available, instead of pi-ai's reduced token projection. Login reuses pi-ai's interaction flow followed by one full refresh before saving. A response without an ID token fails explicitly rather than silently retaining stale identity. Logout clears the selected OAuth fields rather than deleting the shared document, and affects other consumers of that login.

Explicit shared files use in-process serialization, with no `.lock` or refresh-intent protocol. Before writing, the plugin re-reads the document and rejects a detected competing credential change. Same-directory temporary-file replacement prevents partial JSON from this writer on supported local filesystems, but does not guarantee crash durability or mutual exclusion with other programs. Simultaneous refreshes can still race; read-back validation cannot solve that. Default separate dsh storage retains its existing cross-process lock.

### External refresh mode

When another process owns the refresh token and publishes access-token-only credentials for read-only consumers, opt in with:

```yaml
- id: llm-openai-codex
  config:
    credentialFile: /absolute/path/to/.openai-codex-auth.json
    credentialRefresh: external
```

In external mode the selected credential document may omit `refresh` or set it to an empty string; every other document validation is unchanged. The plugin never writes credential or image-key files, never calls OAuth refresh, and never starts login or logout from Settings or the Web routes. When the access token is missing or expired, provider auth re-reads the file once for an externally updated token; if none is usable it fails with `OpenAI Codex access token expired; waiting for the external refresher` without clearing the credential or changing status to reauthorization-required. The Web sign-in and sign-out routes return an explicit error.

The refresh-token owner can update the file once with `dsh-codex refresh --json`, or call the exported `refreshOpenAICodexCredential(store, fetch?)`; both print/return only `{ expiresAt, accountId }` and no token. External mode deliberately adds no lock or synchronization with that owner, so only the owner should hold and rotate the refresh token. The default `credentialRefresh` value keeps the existing local refresh and shared-file behavior unchanged.

## Compatibility notes

- Current source targets DSH `0.3.0-rc.4` with `@earendil-works/pi-ai` `1.9.0`, `1.10.0` or `1.11.0`. The target DSH CLI requires Node.js `^24.22.3 || >=26.13.1`. The adapter continues to migrate earlier pi-ai replay envelopes at read time.
- The plugin runs on released dsh plugin surfaces and does not require a modified Harness checkout. It can generate attachments and save local output when installed alone.
- ChatGPT plan eligibility, model access, quotas, and backend behavior are controlled by OpenAI and may change.
- The Codex endpoint does not enforce the ordinary Responses `max_output_tokens` field. Compaction works, but its configured summary cap cannot be imposed server-side on this route.
- Filesystem, shell, skills, MCP, subagents, permissions, attachments, compaction, and the `web_search` tool itself still come from the active dsh profile.
- The standalone search endpoint is not a public OpenAI Platform API. Compatibility follows the pinned Codex/pi-ai implementation.

See [the design document](docs/design.md) for protocol, persistence, and lifecycle details.

## Development

```sh
pnpm install
pnpm run check
```

The check performs strict Host and browser TypeScript checking, focused tests, and both runtime bundles.

Long static prompts are editable Markdown in `prompts/*.md`, wrapped at 80 columns. Edit them there and run `pnpm prompts:format`; `pnpm build` and Vitest use the same `promptDefines()` output. A trailing `\` preserves an intentional single line break when the build removes soft wraps.

## License

Original code, modifications, prompts and documentation by iBobby use [MITNC-1.0](LICENSE). [Upstream material from Yan-Zero/dsh-codex](docs/THIRD_PARTY_NOTICES.md) retains its Apache-2.0 license without MITNC restrictions.
