# dsh Codex

[English](README.md) | 中文

**[迁移指南：修复 dsh-codex 0.3.0 之前版本写入的历史 Session](docs/session-repair.zh.md)**

通过 OpenAI Codex 登录流程，在 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 中使用 ChatGPT 订阅：无需 OpenAI Platform API Key，也无需修改 dsh 源码。

`dsh-codex` 是一个独立的 dsh bundle，提供：

- 在 dsh 设置面板或独立 CLI 中完成 ChatGPT OAuth 登录，并自动刷新 token
- Codex GPT 模型目录；账号提供视觉模型时自动声明其图片输入能力
- 可实时覆盖 dsh 用于上下文用量显示与压缩策略的客户端窗口容量
- 经标准 LLM 服务运行的流式响应、工具调用、推理回放、提示词缓存与 dsh 压缩
- 可选的 `web_run` 工具，使用 Codex 独立联网搜索
- GPT-6.3 Astra 原生音频理解、视频抽帧分析和三项运行时技能
- 可选择 GPT Image 后端的 `imagegen` 工具，支持工作区／会话参考图和自动工作区输出
- 复用 dsh Web 输入框的粘贴和拖放图片能力
- 在 Web 输入框提供按会话生效的 Fast Mode 开关与紧凑的每周额度指示器
- 可选择仅 Codex 或整个进程范围的三态 HTTP(S) 代理设置

ChatGPT 订阅认证与按量计费的 OpenAI API 是不同产品。本插件只使用 ChatGPT Codex 后端，不会把订阅转换成通用 OpenAI API 凭据。

## 兼容性

已在 DSH 0.3.0-rc.4 完成源码核对、自动化测试和隔离 Web 加载验证。

DSH 0.3.0-rc.1 的 Desktop 已确认插件启用。媒体工具已通过 DSH 运行时、合成片段及已登录的 Codex 订阅实测，新增功能尚未在 Desktop 界面操作。

## 安装

本仓库基于 [Yan-Zero/dsh-codex](https://github.com/Yan-Zero/dsh-codex)。使用本分支的预构建包。

```sh
dsh plugin --profile web add "git+https://github.com/iBobby-DSH-Plugins/dsh-codex.git"
dsh web
```

从 DeepSeek Harness 源码 checkout 运行时，使用 `pnpm dsh plugin --profile web add "git+https://github.com/iBobby-DSH-Plugins/dsh-codex.git"`。开发插件时仍可用 `link:/absolute/path/to/dsh-codex` 安装本地 checkout。

打开 **设置 → OpenAI Codex**，选择 **浏览器登录** 或 **设备码登录**。浏览器登录会给出授权链接；点击后在系统浏览器完成授权。当浏览器和 dsh 宿主位于同一台机器时，localhost 回调会完成登录；远端浏览器可以使用设备码。账号页面会显示实时 Codex 额度进度条与精确剩余百分比；只有账号接口提供信用余额或工作区限额时，才会一并显示精确数值。

回环地址上的 Web 页面会自动受信任。若 dsh 运行在另一台机器上，账号页面会显示需要在 dsh 主机执行的精确 origin 授权命令，例如 `dsh plugin --profile web exec dsh-codex trust-origin http://host:port`。allowlist 按完整 origin 匹配，与 OAuth 凭据分开保存，并可通过 `trusted-origins` 和 `untrust-origin` 查看或撤销。

终端和无界面环境仍可使用 CLI：

```sh
dsh plugin --profile web exec dsh-codex login
dsh plugin --profile web exec dsh-codex login --device-code
dsh plugin --profile web exec dsh-codex status
dsh plugin --profile web exec dsh-codex doctor --json
dsh plugin --profile web exec dsh-codex logout
```

在 `dsh-tui` 中使用时，把 bundle 安装到同一个 profile：

```sh
dsh plugin --profile dsh-tui add "git+https://github.com/iBobby-DSH-Plugins/dsh-codex.git"
```

重新启动 TUI 后，`/model` 会列出 `openai-codex` 的模型。没有显式模型配置或已保存选择时，TUI 会采用 bundle 注册的 `gpt-5.6-sol`。`/codex status|login|logout|usage|config` 用于管理账号与查看配置，可用开关可通过 `/codex set` 查看。`/codex login` 会给出浏览器链接，远端终端可用 `/codex login device` 获取设备码。TUI 的 `/settings` 也通过同一个 dsh 设置命名空间编辑 Codex 的标量设置。模型可见性与代理 URL 在 Web 设置页编辑。两个界面共用凭据和实时偏好。

Codex、Claude Code 及其他自动化 agent 应直接遵循 [INSTALL.md](INSTALL.md)。它是一份完整且可重复执行的 runbook，不要求安装者阅读源码或设计文档。

bundle 会为新建 agent 选择 `openai-codex` / `gpt-5.6-sol`。dsh settings 中已经保存的模型仍然优先；模型选择器可以切换到当前账号可用的其他 Codex 模型。

达到模型额度上限后，可通过模型选择器切换。

## 模型目录

登录后，插件从 Codex 订阅端点获取当前账号的模型目录和能力标记，并用 GitHub 上最新的 Codex CLI 稳定版发布标签生成 `client_version`。最近一次成功获取的目录按账号缓存在内存中。

已保存的模型选择会保留。新增模型可以在下面的设置中启用；缓存暂时不可用不会删除已保存的模型 ID。远端目录不含订阅价格，token 成本估算显示为 0。

默认情况下，模型选择器会展示完整的 `openai-codex` 目录。打开 **设置 → OpenAI Codex**，通过模型复选框选择需要显示的条目。该选择实时生效并持久保存；修改后 dsh 会刷新 Web 与 TUI 的模型目录。

开启 **自动** 后，Astra、Sol、Terra 和 Luna 系列的 GPT 模型各显示最新版本，其他模型全部显示。关闭后恢复原来的手动选择。

也可以在 `llm-openai-codex` 条目上通过 `models` 设置初始子集，并保持提供方原有顺序：

```yaml
- id: llm-openai-codex
  config:
    models:
      - gpt-6-luna
      - gpt-6-sol
```

复选框与 `models` 设置都只控制模型发现。现有会话已经保存或显式指定的隐藏模型仍可解析，因此收窄选择器不会破坏旧记录。省略 `models` 时初始展示完整目录；空列表表示不展示任何模型。

## 上下文窗口

在 **设置 → OpenAI Codex → 模型选择器中显示的模型** 中，可以逐个修改上下文窗口。输入 `512` 表示 512,000 tokens，按 Enter 或离开输入框保存，留空恢复默认。Terra 默认 500K，Luna 默认 300K，Daybreak、Astra、Sol 和其他模型默认 1M。GPT-6.3 Astra 的默认窗口还受目录上限约束，验证时为 872K。已经配置的全局 `contextWindow` 仍是未设置单模型覆盖值时的兜底。

列表先显示各后缀系列的最新模型，接着显示 Daybreak。剩余的 `gpt-数字-单词` 型号按版本降序分组，同组依次显示 Astra、Sol、Terra、Luna，再显示其他后缀。其余型号按 slug 降序排在末尾。

该功能在 Harness 一侧对应 Codex CLI 的 `model_context_window` 概念，不会向 Responses 端点发送上下文窗口字段。解析后的容量会直接控制 dsh 的上下文用量分母、溢出判断、输出 token 收缩和自动压缩阈值；较小的值会更早压缩。较大的值不会提高后端模型的真实容量，模型不支持时仍可能返回上下文溢出错误。

## 网络代理

打开 **设置 → OpenAI Codex → 网络代理**，可以选择三种范围：

- **跟随 dsh** 不由插件覆盖网络设置；Codex 继承 dsh 启动时已经配置的进程级代理。
- **仅 Codex** 把所选代理用于 Codex 模型的 WebSocket 和 HTTP 请求、原生压缩、独立搜索、生图、额度读取，以及从设置页或 TUI 发起的 OAuth 登录和刷新。独立 CLI 登录遵循进程策略。
- **整个 dsh** 把代理应用到整个进程，并覆盖 OAuth；其他插件的请求也会受影响。关闭后会恢复插件覆盖前的宿主策略。

代理 URL 支持 `http://` 与 `https://`。留空时依次使用 `DSH_CODEX_PROXY`，以及标准的 `HTTP_PROXY`、`HTTPS_PROXY`、`ALL_PROXY` 与 `NO_PROXY` 环境变量。默认模式是 **跟随 dsh**，因此安装插件不会静默改变整个进程的 dispatcher。

## 音频与视频

选择 `openai-codex` 下的 GPT-6.3 Astra，上传文件或提供可读路径，然后要求转写、梳理时间线或分析指定片段。插件注册 `audio-understanding`、`video-understanding` 和 `imagegen` 三项运行时技能。`imagegen` 与其工具一样对所有模型可见。音频和视频两项技能及其工具只在会话当前模型为 `openai-codex` 下的 GPT-6.3 Astra、且账号目录为该型号同时声明音频和图片输入时出现；其他 Codex 模型和 DSH 内置模型的技能目录里看不到它们，按名称调用 `skill` 也会失败。

用 `get_metadata` 指定工作区文件 `path` 或会话附件 `recent_file`（1 为最新的用户文件），获得本会话可复用的 `source_ref`。元数据在本机读取。`video_view` 可以指定时间范围、帧率、短边像素上限或精确宽高。比如要看录屏第 42 秒的细节，可以指定 `start: 42, end: 42.2, fps: 1, resolution: 1080`。用 `modalities` 选择画面 `["frames"]`、音轨 `["audio"]`、两者或只查元数据 `[]`。语音识别也可以直接用 `audio_understanding`，支持文件、附件、来源引用和时间范围。

每页最多覆盖 10 分钟、12 帧，短暂事件可能落在采样点之间。续页时把 `next_cursor` 传给 `cursor`，保持来源引用和其他参数不变。PTC 下用 `inspect(result)` 展示所选页面。主模型在工具结果中直接接收原生音频和图片，省去独立分析请求。媒体内容和追问仍消耗模型额度。要求纯离线处理时请勿调用这些工具。

源文件快照和采样结果保存在 DSH 本地附件库，不使用云端文件存储。推理时所选内容会发送给 Codex，后续请求和压缩可能再次携带这些内容。宿主需要支持 fd 的 FFprobe 和 FFmpeg，并支持 Opus 编码。源文件上限为 128 MiB。详见[媒体路由](docs/design.zh.md#媒体路由)。

实测支持 `low`、`medium`、`high`、`xhigh` 和 `max` 五档思考深度。订阅接口拒绝 `off`、`none`、`minimal`、`ultra` 和 `persistent`，其中后两项虽在目录中列出，无法直接作为深度参数发送。

## 图片

图片功能使用 dsh 的持久附件路径：

- 在 Web 输入框中按 <kbd>Ctrl</kbd>+<kbd>V</kbd> 粘贴图片，或把图片拖入输入框；
- 在 Windows 上的适配版 dsh-tui 按 <kbd>Ctrl</kbd>+<kbd>V</kbd> 粘贴剪贴板图片，或输入 `@相对/图片.png`；剪贴板图片直接进入附件库，路径图片由当前 workspace 的文件系统读取；
- 让模型调用 Harness 自带的 `read_image` 读取工作区图片；
- 在当前 dsh 附件限制内支持 PNG、JPEG、WebP 与 GIF；
- 只有明确声明支持图片输入的模型才能接收图片。

任何支持视觉输入的当前对话模型都可以使用 `imagegen`。当前模型只需编写普通提示词，并在 `referenced_image_paths` 与 `num_last_images_to_include` 中选择一种参考图来源；插件从 `ctx.fs` 或附件存储读取字节，再发送给配置的 GPT Image 后端。模型不会输出 base64。可以用 `transparent_background: true` 请求透明背景，或用 `gif` 请求循环动画。`gif.frame_count` 支持 2–16 帧，`gif.frame_duration_ms` 支持 20–2000 毫秒。结果会保留后端提供的请求 ID、生成 ID 和图片元数据。原图写入 `output_path`，省略时在工作区生成唯一的 `.png` 或 `.gif` 文件。DSH 会为 GIF 保存静态附件预览。本地保存能力包含在本插件中；当工作区由 `dsh-remote-ssh` 管理时，远程插件负责 AHP 写入路径。

设置 `imagegenOutput: attachment` 后，非图片输入模型也可以使用 `imagegen`，且不写工作区。该模式跳过视觉模态要求，但 `shareImagegenWithOtherModels` 与 provider 访问检查保持不变。生成的 PNG 或 GIF 仍通过 Harness 附件保存，并在结果中返回图片引用、请求 ID、生成 ID 和图片元数据；结果不含 `file` 或 `writeError`，不调用 `ctx.fs.resolve` 或 `fs/write-intent` waterfall，工作区保持未修改。当前模型支持视觉输入时仍会 defer 图片 user message，纯文本模型则不 defer。默认 `imagegenOutput: workspace` 保持原有写文件行为。

设置页可选择 GPT Image 2（默认）、GPT Image 2.5 Sunburst 或 Flare、GPT Image 2.6 Sunburst 或 Flare，也可以输入自定义模型 slug。生成和编辑默认使用 ChatGPT 订阅。切换到 **API Key** 后会调用 OpenAI Images API，密钥与 OAuth 凭据存放在同一个文件里，设置页只显示掩码。**允许其他模型使用生图** 默认开启。关闭后，只有 Codex 视觉模型可以使用 `imagegen`。

对符合条件的 Codex GPT 会话，Web 输入框还会显示仅对当前会话生效的 Fast Mode 开关。开启后，远端模型目录支持 Fast 的模型会收到 `service_tier: "priority"` 和对应的路由提示。旁边的额度条显示每周额度和重置时间。Responses 的 HTTP 响应头或 WebSocket 事件返回新额度时，界面会即时刷新。设置页另有默认关闭的 **默认强制开启 1.5 倍速** 开关，开启后会为支持 Fast 的模型统一请求该档位，额度消耗更快。

## 搜索

**设置 → OpenAI Codex → 使用 Codex 搜索**默认关闭。开启且 Codex 登录有效时，`web_run` 会替换 DSH 的 `web_search` 和 `web_fetch`，各种对话模型共用同一个工具。内置 Chat 预设不允许 `web_run` 时，保留原生网页搜索和抓取工具。已有会话从下一次模型调用生效。Codex 搜索请求失败后，同一轮隐藏 `web_run` 并恢复 `web_fetch`，下一轮再检查能否使用 Codex 搜索。

`web_run` 支持网页、论文和图片搜索、打开网页、点链接、查找文本、PDF 页面截图，以及金融、天气、体育和时间查询。可以批量发起操作并复用结果引用 ID。如果旧配置显式把 `web.searchProvider` 固定为 `openai-codex`，请清除该覆盖，使关闭开关时沿用 DSH 的原生搜索配置。

若由 host 插件按 agent 决定搜索工具并处理失败回退，请设置 `searchPolicy: external`。此模式下，Codex 搜索已开启且账号验证通过时插件仍会发布 `web_run`，但不会调用 `agent.ctx.tools.restrict`，请求失败后也不会隐藏 `web_run`，包装后的工具不再抛出内置的“本轮不可用”错误。请求错误通知和凭据缺失时的 readiness.reset() 仍然保留。host 可调用 `ctx.openAICodex.searchEnabled()` 与 `ctx.openAICodex.searchReady(signal?)`。省略 `searchPolicy` 时，原有的工具替换和同轮 `web_fetch` 回退行为完全不变。

设置 `credentialRefresh: external` 后，搜索 readiness 只按本地凭据有效期判定，不向 ChatGPT usage 端点发送请求；`reset()` 为空操作。设置 `searchPolicy: external` 后，执行 `web_run` 会直接检查当前本地凭据，而不依赖缓存的 agent mode，因此 agent 创建后才出现的凭据文件在下一轮即可使用；凭据缺失或过期时抛出 external-refresh 错误且不刷新。注册表发布仍只在原有的 `turn/start`、`step/end`、`turn/end`、`agent/status` 和 `agent/created` 边界发生。

在 profile patch 中配置 `llm-openai-codex`：

```yaml
- id: llm-openai-codex
  config:
    searchMode: live
    searchContextSize: medium
```

| 字段 | 默认值 | 可选值 |
|---|---:|---|
| `searchModel` | `gpt-5.6-sol` | Codex 模型 id |
| `searchMode` | `cached` | `cached`、`indexed`、`live` |
| `searchContextSize` | `medium` | `low`、`medium`、`high` |
| `searchMaxOutputTokens` | `10000` | 正整数 |
| `searchPolicy` | 未设置（内置策略） | `external` |

dsh-codex 0.3.0 不再写入已停用的 `web/openai-codex-search-llm-request` 事件。早期版本写入此外部事件时没有可忽略信封标记，后续 Harness 格式迁移可能因此拒绝原本完整的 Session。普通 `web_search` 调用与结果仍通过 Harness 现有的 `tool/call` 和 `tool/result` 事件持久化。

受影响的用户应按**[历史 Session 修复指南](docs/session-repair.zh.md)**操作。命令默认只做 dry-run，保留源 generation，并要求停止 dsh 后显式传入 `--apply`。

## Responses API 设置

设置页的**推理摘要**支持自动（默认）、简短、详细和关闭。已有会话从下一次模型调用生效。摘要样式与思考档位独立设置。

Codex 模型默认使用 WebSocket，保持 `store: false`。当同一连接可以续接上一个响应时，请求携带 `previous_response_id` 并只发送新增输入。新连接或上下文无法续接时发送完整输入。触发传输回退后，该会话继续使用 HTTP/SSE。

**原生 Responses 压缩**默认关闭，此时 `dsh-compaction-basic` 使用文本摘要。开启后按 Codex V2 流程，把现有历史和一个 `compaction_trigger` item 发给 `codex/responses`。近期客户端消息与返回的加密 compaction item 一起保存在 Harness 检查点中，并在后续 Codex 请求发送前还原。关闭开关后，已有检查点仍可读取。V2 压缩不可用或请求失败时，同一次调用会回退到 Harness 模型摘要。

请求推理摘要时启用顺序交付，后端返回路由令牌时在同一轮复用。模型声明支持 Responses Lite 时，插件使用其请求格式。

会话运行时修改模型选择器里的思考档位，会在下一次模型调用生效。支持的 Codex 模型通过 `configuration_update` 保存档位变更，同时保留请求的起始档位以便复用缓存。已在生成中的调用继续使用原档位。

压缩使用当前会话选中的供应商和模型时，文本摘要和原生压缩都使用当前思考档位。即使刚切换档位、还没发送消息，压缩也会使用新档位。

## 凭据与隐私

dsh 登录默认与 Codex CLI／Desktop 相互独立：

- 凭据存储于 `$DSH_HOME/.openai-codex-auth.json`，默认位于 `~/.dsh`；
- 文件原子写入，token 刷新会在本地 dsh 进程之间加锁；
- 浏览器状态和诊断不会返回 token 值；
- 绝不复制或修改 `~/.codex/auth.json`。

分离存储可以避免两个客户端竞争同一个会轮换的 refresh token。移除 bundle 不会删除凭据；需要移除本地账号时，请使用账号页面或 `logout` 命令。

若要共享现有登录，将插件配置 `credentialFile` 设为 JSON 文件的绝对路径，例如 `C:/Users/you/.codex/auth.json`。已有文件按形状识别：Codex 的 `tokens`、CPA/CLIProxyAPI 的 `type: codex`、OpenCode 的 `openai`、Pi 的 `openai-codex`、扁平 OAuth，以及 dsh 原生格式。不认识、有歧义、字段不完整或只有 API key 的文件会明确报错；文件不存在时创建 dsh 原生格式。请使用普通文件而非符号链接或硬链接，POSIX 下要求仅属主可读写。

选中的凭据只允许包含已识别的字段；存在未知字段时，在刷新或写入前拒绝使用，诊断仅指出字段名、不输出字段值。更新保留识别出的布局、已知元数据和其他 provider 的独立条目。provider 专属 OAuth 刷新函数保留并写回新的 access、refresh、ID token，以及可获取的 email，不再使用 pi-ai 丢弃身份字段的 token 投影。登录复用 pi-ai 的交互流程，随后补一次完整刷新再保存。响应缺少 ID token 时明确失败，而非悄悄保留过时身份。退出登录只清空选中的 OAuth 字段，不删除整个共享文件，也会影响使用该登录的其他程序。

显式共享文件仅做进程内串行化，不使用 `.lock` 或刷新意图协议。写入前重新读取文件，检测到同一凭据被其他写入者更新则报错。同目录临时文件替换可在支持该语义的本地文件系统上避免本插件写出半截 JSON，但不保证断电持久性或与其他程序互斥。同时刷新仍可能竞争，写后读回校验也无法解决这一点。默认独立 dsh 存储继续保留原有跨进程锁。

### 外部刷新模式

若另一个进程持有 refresh token，并只发布 access token 供只读消费者使用，可显式启用：

```yaml
- id: llm-openai-codex
  config:
    credentialFile: /absolute/path/to/.openai-codex-auth.json
    credentialRefresh: external
```

外部刷新模式下，选中的凭据文档可以省略 `refresh`，或将其设为空字符串；其余文档校验不变。插件不写凭据或图片密钥文件，不调用 OAuth 刷新，也不会从设置页或 Web 路由发起登录、登出。access token 缺失或过期时，provider auth 会重读文件一次以获取外部更新后的 token；仍不可用则以 `OpenAI Codex access token expired; waiting for the external refresher` 失败，不清除凭据，也不把状态改成需要重新登录。Web 登录和登出路由会返回明确错误。

持有 refresh token 的进程可执行 `dsh-codex refresh --json`，或调用导出的 `refreshOpenAICodexCredential(store, fetch?)`，在原文件上刷新一次；两者只输出/返回 `{ expiresAt, accountId }`，不包含任何 token。外部刷新模式刻意不与该所有者增加锁或同步机制，因此只应由所有者持有并轮换 refresh token。未设置 `credentialRefresh` 时保持原有本地刷新与共享文件写入语义。

## 兼容性说明

- 当前源码面向 DSH `0.3.0-rc.4` 和 `@earendil-works/pi-ai` `1.9.0`、`1.10.0` 或 `1.11.0`。目标 DSH CLI 需要 Node.js `^24.22.3 || >=26.13.1`。适配器仍在读取时迁移旧版 pi-ai 历史回放数据。
- 插件只使用已发布的 dsh 插件表层，不要求修改版 Harness checkout。单独安装时即可生成附件并保存本地输出。
- ChatGPT 套餐资格、模型权限、配额及后端行为由 OpenAI 控制，可能发生变化。
- Codex 端点不执行普通 Responses 的 `max_output_tokens` 字段。压缩可以工作，但该路由无法在服务端落实配置的摘要上限。
- 文件系统、shell、skills、MCP、subagents、权限、附件、压缩和 `web_search` 工具本身仍来自当前 dsh profile。
- 独立搜索端点不是公开的 OpenAI Platform API；兼容性取决于固定版本的 Codex／pi-ai 实现。

协议、持久化与生命周期细节见[设计文档](docs/design.zh.md)。

## 开发

```sh
pnpm install
pnpm run check
```

该检查会执行严格的 Host 与浏览器 TypeScript 检查、聚焦测试以及两个运行时 bundle 的构建。

长静态提示词保存在 `prompts/*.md`，按 80 列折行编辑。修改后执行 `pnpm prompts:format`；`pnpm build` 与 Vitest 使用同一份 `promptDefines()` 输出。需要一个保留的单个换行时，在行末加 `\`；构建会去掉软换行。

## 许可证

iBobby 的原创代码、修改、提示词和文档采用 [MITNC-1.0](LICENSE)。[上游 Yan-Zero/dsh-codex](docs/THIRD_PARTY_NOTICES.md) 的代码保留 Apache-2.0 许可，不受 MITNC 附加限制。
