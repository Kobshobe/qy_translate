# QY Translate — Agent Instructions

## 🌐 Language

- **Default language: English**. All code, comments, docs, commit messages, and agent responses should be in English.
- i18n user-facing strings are the only exception — those go in `src/_locales/`.

## ✅ Task Completion Checklist

After completing a task, always:

1. **Build** — run `pnpm build:dev` during development to ensure the project
   compiles without errors. Run `pnpm build` for release checks or when a change
   specifically needs production-build verification.
2. **Unit tests** — run `pnpm test`; the transFlow regression suite guards the
   failure/retry invariants.
3. **Test** — if the change affects the extension's UI or behavior, verify it on
   the installed extension with ego-browser. Report any blocker and describe
   mocked preview coverage separately. See [docs/extension-e2e-testing.md](docs/extension-e2e-testing.md).
4. **Screenshots** — for UI changes, capture the key states in the installed
   extension after verification. Save them under `tmp/ui-review/` and link
   them in the handoff. See the E2E guide for screenshot details.

## Docs

- [docs/architecture.md](docs/architecture.md) — translator runtime facts.
- [docs/conventions.md](docs/conventions.md) — development and UI rules.

## Preview the Extension

Use the project skill at `.agents/skills/ego-browser/` for all browser work.

Use the installed dev build of **"轻氧翻译" (QY Translate)** for routine checks.
Use `pnpm build:dev` and reload the installed copy for a one-off check.
Follow the E2E guide for watch mode and leave the extension page open for visual
review.
