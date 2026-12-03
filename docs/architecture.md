# Translator Architecture

Facts about the translator runtime, for orientation before changing it.
Verification procedures live in [extension-e2e-testing.md](extension-e2e-testing.md);
coding rules live in [conventions.md](conventions.md).

## Hook composition

- `src/hook/translatorHook.ts` composes two hooks:
  - `baseTransHook(mode, status)` — shared state: config `C`, dialog/toast/tips,
    edit hook `E`. Created once per entrypoint (popup, content inject, pdf).
  - `transHook(base)` — per-view translator: `find`, `options`, `subTranslator`,
    plus the modules under `src/hook/translator/` (config actions, edit,
    collect, result options/actions, sub translator, trans flow, ui state).
- Components receive the base hook via `inject('baseHook')`; `TransResult.vue`
  lazily creates `baseHook.T` (the trans hook) on first mount.

## Edit trigger and request lifecycle

- `translatorHook.ts` runs a `watchEffect`: while
  `base.findStatus === 'editLoading'` it calls `translateFromEdit()`, which
  calls `trans(base.bridge.editTrans)`. `E.trans()` arms this by writing
  `bridge.editTrans` and setting `findStatus`.
- `transFlow.trans(info)` builds a `Context` payload (`id = ++transID`,
  engine from `options.engine`, `findStatus`, `retried`) and sends it over
  `usePort('translate')`.
- Background `apiWithPort.apiWrap.translate` → `transWrap.trans` dispatches by
  engine prefix: `bing`, `ggTrans`, `llm` (config from `chrome.storage.sync`).
- The response callback discards stale ids, then routes errors through
  `handleWebErr` and success into `find.result` + `options.getData()`.

## Failure path

- Engine failures carry `err` plus `dialogMsg '__transReqErr__'`.
- First hit: the callback re-dispatches the identical payload once with
  `retried: true` on the request body — no state-machine re-entry.
- Second hit: `handleWebErr` fills `hook.fail` (info + show) and the
  `TransFail.vue` panel opens; `fail.choose()` re-translates with the picked
  engine, optionally persisting `transEngine` to storage.
- `sub` translations and non-trans requests keep the plain toast path.

## UI structure

- `Translator.vue` root: `.tool-trans-main` is the positioned container;
  overlays (`TransDialog`, `TransToast`, `TransFail`) must live inside it.
- Result view: `TransResult.vue` + `Options.vue` (language/engine pickers).
- Widget primitives come from the in-repo kit `src/xxui/` (globally installed
  as `x-select`, `x-checkbox`, `x-dialog`, ...); engine lists are built by
  `src/utils/engineGroups.ts` from `trans_base.engines` + stored LLM configs.
