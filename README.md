# Codex 模型接入

简体中文 · [English](https://github.com/iBobby-DSH-Plugins/dsh-codex/blob/main/README.en.md)

用 ChatGPT 账号在 DSH 中登录 Codex，使用 GPT 模型、联网搜索和媒体工具。

已验证 DSH 0.3.0-rc.4 的源码、自动化检查及隔离 Web 加载，尚未在该版 Desktop 实测。需要具备 Codex 访问权限的 ChatGPT 账号。

## 安装与使用

在 DSH Desktop 的「插件 → 添加插件 → Git 仓库」中粘贴以下地址，安装后完全退出并重新打开 DSH。

```text
https://github.com/iBobby-DSH-Plugins/dsh-codex.git
```

打开「设置 → OpenAI Codex」，选择浏览器登录或设备码登录。完成授权后，在模型选择器中选择可用的 Codex 模型。

![浏览器登录、设备码登录和搜索开关](https://raw.githubusercontent.com/iBobby-DSH-Plugins/dsh-codex/main/docs/images/sign-in.webp)

## 登录后能做什么？

- 在会话中切换 Fast Mode，查看账户额度。
- 按需开启联网搜索。支持的模型可分析图片、音频或视频画面。
- 使用 GPT Image 生成或编辑图片。默认使用订阅，切换到 API Key 后由 Images API 单独计费。

登录信息默认与 Codex CLI 分开保存。卸载不会清除凭据，如有需要请先退出账号。

[功能与隐私](https://github.com/iBobby-DSH-Plugins/dsh-codex/blob/main/docs/usage.zh.md) · [旧会话修复](https://github.com/iBobby-DSH-Plugins/dsh-codex/blob/main/docs/session-repair.zh.md) · [自动安装](https://github.com/iBobby-DSH-Plugins/dsh-codex/blob/main/INSTALL.md)

## 来源与许可

iBobby 的原创代码和文档采用 [MITNC-1.0](LICENSE)。[Yan-Zero/dsh-codex 的上游内容](https://github.com/iBobby-DSH-Plugins/dsh-codex/blob/main/docs/THIRD_PARTY_NOTICES.md)保留 Apache-2.0 许可，不受 MITNC 附加限制。
