# QY Translate

A minimalistic, efficient translation extension for Chrome.

**Documentation:** [English](docs/Instructions/Instructions(English).md) | [简体中文](docs/Instructions/使用说明(简体中文).md) | [繁體中文](docs/Instructions/使用說明(繁体中文).md)

## Install

| Store | Link |
|-------|------|
| Chrome Web Store | [Download](https://chrome.google.com/webstore/detail/fjldhjdclpmehigldnbgbllchcjdgccc) |
| Edge Add-ons | [Download](https://microsoftedge.microsoft.com/addons/detail/%E8%BD%BB%E6%B0%A7%E7%BF%BB%E8%AF%91/gldjnohpkhoipopkgkoepimoaoekhioo) |

## Features

- Web page translation with bilingual display
- Select-to-translate on any web page
- Quick word query via popup or shortcut (`Alt + K` / `⌘ + K`)
- Multiple translation engines (Baidu, Google, etc.)
- AI large model translation (DeepSeek, OpenAI, Claude, MiniMax, GLM, Qwen, etc.) with custom API endpoints, models, and prompts
- PDF translation support
- Vocabulary collection

## Development

Built with **Vue 3**, **TypeScript** and **[WXT](https://wxt.dev)**.

### Setup

```bash
pnpm install
```

### Development mode

```bash
pnpm dev
```

WXT starts a dev server and opens a browser with the extension loaded, with hot reload.

### Build for production

```bash
pnpm build
```

Then load the `.output/chrome-mv3` folder as an unpacked extension in `chrome://extensions`.

### Store packages

```bash
pnpm build:chrome   # builds and zips to tmp/qy-chrome-{version}.zip
pnpm build:edge     # builds and zips to tmp/qy-edge-{version}.zip
```

## Contact

Email: phraseanywhere@outlook.com
