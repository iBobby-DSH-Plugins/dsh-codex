# Codex Models

[简体中文](README.md) · English

Sign in with ChatGPT to use Codex models, web search and media tools in DSH.

DSH 0.3.0-rc.4 verified by source review, automated checks and isolated Web loading. Desktop testing on this version is pending. Requires a ChatGPT account with Codex access.

## Install and use

In DSH Desktop, open Plugins → Add plugin → Git repository and paste this URL. Quit and reopen DSH after installation.

```text
https://github.com/iBobby-DSH-Plugins/dsh-codex.git
```

Open Settings → OpenAI Codex and sign in with your browser or a device code. Select an available Codex model in the model picker.

![Browser sign-in, device code and search settings](https://raw.githubusercontent.com/iBobby-DSH-Plugins/dsh-codex/main/docs/images/sign-in.webp)

## After sign-in

- Toggle Fast Mode in chat and check your quota.
- Enable web search when needed. Supported models can analyze images, audio or video frames.
- Generate or edit images with GPT Image. The subscription is used by default. Selecting API Key uses separately billed Images API requests.

DSH stores credentials separately from the Codex CLI by default. Sign out before uninstalling if you want to remove them.

[Features and privacy](https://github.com/iBobby-DSH-Plugins/dsh-codex/blob/main/docs/usage.en.md) · [Repair older sessions](https://github.com/iBobby-DSH-Plugins/dsh-codex/blob/main/docs/session-repair.md) · [Automated setup](https://github.com/iBobby-DSH-Plugins/dsh-codex/blob/main/INSTALL.md)

## Sources and licensing

Original code and documentation by iBobby use [MITNC-1.0](LICENSE). [Upstream material from Yan-Zero/dsh-codex](https://github.com/iBobby-DSH-Plugins/dsh-codex/blob/main/docs/THIRD_PARTY_NOTICES.md) remains under Apache-2.0, exempt from MITNC restrictions.
