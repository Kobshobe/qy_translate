# QY Translate — Agent Instructions

## 🌐 Language

- **Default language: English**. All code, comments, docs, commit messages, and agent responses should be in English.
- i18n user-facing strings are the only exception — those go in `src/_locales/`.

## ✅ Task Completion Checklist

After completing a task, always:

1. **Build** — run `pnpm build` to ensure the project compiles without errors.
2. **Unit tests** — run `pnpm test`; the transFlow regression suite guards the
   failure/retry invariants.
3. **Test** — if the change affects the extension's UI or behavior, verify it in the browser with ego-browser. See [docs/extension-e2e-testing.md](docs/extension-e2e-testing.md).

## Docs

- [docs/architecture.md](docs/architecture.md) — translator runtime facts.
- [docs/conventions.md](docs/conventions.md) — development and UI rules.

## Preview the Extension

Use the project skill at `.agents/skills/ego-browser/` for all browser work.

Open `chrome://extensions/` and locate the extension by name: **"轻氧翻译" (QY
Translate)**. If it is not loaded, prompt the user to load it manually.

Keep the preview browser open after your actions for manual visual review.
