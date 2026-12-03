# Development Conventions

Rules distilled from past regressions. Architecture facts:
[architecture.md](architecture.md); test procedures:
[extension-e2e-testing.md](extension-e2e-testing.md).

## Translator flow

- Re-issued requests (retries, engine switches) re-dispatch the request payload
  with a `retried` flag; they must not re-enter `trans()`, whose `findStatus` /
  `options.engine` writes interleave with the `editLoading` watchEffect and
  produce request storms.
- Error-UI branches must not be gated on state that the same handler assigns
  earlier — the legacy engine-switch dialog died exactly this way.
- Inside the `editLoading` watchEffect call chain, do not write reactive state
  the effect reads (including `++` on tracked counters): self-invalidation
  re-runs the effect and duplicates requests. Use local values, or `toRaw`
  for unavoidable writes.
- After changing transFlow, verify request counts and fail-panel show/hide in
  the browser (see the testing doc).

## UI

- Absolute-positioned overlays go inside `.tool-trans-main`, the only
  positioned container in `Translator.vue`; elsewhere they anchor to the
  viewport and escape the panel in tab previews and injected windows.
- The xxui select popper flips based on window space, which equals the panel
  only in the real popup. For pickers inside small panels prefer an in-card
  list over a popper.
- Scrollbars: webkit pseudo-elements only, thumb hidden until hover
  (`SelectPopper.vue` pattern). Setting `scrollbar-width` / `scrollbar-color`
  makes Chrome ignore the pseudo-element rules.
- Reuse `src/xxui/` primitives and existing translator components; do not
  hand-roll widget equivalents.

## Code and content

- Keep test-only styles and branches out of production entrypoints: inject
  temporarily during automation, or gate behind dev-only builds.
- i18n strings exist in all five locales (`en`, `fr`, `ja`, `zh_CN`, `zh_TW`);
  add and remove keys in every file and keep the JSON valid.
- Agent-facing instructions stay single-sourced: AGENTS.md holds pointers and
  repo facts, skills hold workflows, docs hold architecture and conventions.
