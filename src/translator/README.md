# Translator

Engine implementations plus the dispatch layer behind `usePort('translate')`.

Runtime lifecycle, hook composition and the failure path are owned by
[../../docs/architecture.md](../../docs/architecture.md); coding rules by
[../../docs/conventions.md](../../docs/conventions.md). This file is the module
map and the invariants that live inside this directory.

## File map

| File | Role |
| --- | --- |
| `transWrap.ts` | `wrapTranslator` singleton. Resolves the engine, dispatches by id prefix, and holds the `baidu` instance the other engines use for language detection. |
| `trans_base.ts` | Engine registry (`engines`), `resolveTransEngine()`, engine/provider icons, `languages` display names, per-engine language maps, `langToScript` + `isTargetLangText`. |
| `share.ts` | `BaseTrans`: language-code resolution (`setLangCode`), length guard, error responses, analytics helpers, timing. |
| `bingTrans.ts` | `BingTrans` — `bing__common`. Token refresh, over-length chunking (`BING_MAX_REQ_TEXT`, `BING_SPLIT_PUNCT`), example sentences via `getTexamplev3`. |
| `google.ts` | `GoogleTrans` — `ggTrans__common`. Dispatch entry is `trans()`, not `CTrans()`. Handles tk/client params and exposes a `find()` word lookup. |
| `llmTrans.ts` | `LLMTrans` — `llm__<id>`. Loads the matching config from `llmConfigs`, identity language mapping, 16k char budget. |
| `baiduTrans.ts` | Retired translation engine. `CTrans()` is a fail-fast guard. Still supplies `detectTextLang()` and `getTTSSrc()`. |
| `llmProviders.ts` | pi-ai provider and chat model catalog, plus adapters for saved custom endpoints. |
| `llmTool.ts` | Requests and validates tool-call and direct-text translations through pi-ai. |
| `llmIcons.ts` | Provider artwork and icon lookup for legacy configurations. |
| `batch.ts` | `BATCH_SEP` + `splitBatchResult()` for page-translation batching. |
| `splitLongText.ts` | Default-export splitter used by Bing chunking. |
| `tk.js` | Google `tk` hash (`calcHash`). |
| `tts.ts` | `TTS` playback, `getAudioSrc()`, `getAudioBase64()` (called from `apiWithPort`). |
| `localTTS.ts` | Default-export `speechSynthesis` wrapper. No current importer. |

## Engine ids

Format is `<prefix>__<suffix>`. Built-ins are `bing__common` and `ggTrans__common`;
LLM engines are `llm__<provider>_<uuid>`, with `custom_<uuid>` for custom endpoints.
Legacy `unknown_<uuid>` and bare UUID suffixes remain valid.

- `trans_base.engines` is the registry of built-ins. `src/utils/engineGroups.ts`
  builds the picker from it plus the stored LLM configs.
- `defaultTransEngine` lives in `src/config.ts` and is the single fallback source.
- `resolveTransEngine()` validates the stored `transEngine` against the registry
  and the configs that still exist, and writes the default back when it does not.
  Every reader goes through it: `getTransConf`, `transWrap.trans`,
  `pageTransEngine.resolveDefaultEngine`.

## Ownership of the request

`req.engine` is written only by `transWrap`. Translators resolve language codes
through `BaseTrans` and write `res` / `err` / `dialogMsg` / `toastMsg` onto the
context; they never relabel the engine. Analytics read `req.engine`, so a relabel
inside an engine silently rewrites reporting for every engine that falls back to it.

Language detection is a separate path from translation dispatch: Bing, Google and
LLM all call `wrapTranslator.baidu.detectTextLang`, which does not go through the
engine switch.

Custom LLM endpoints may leave `apiKey` blank for local servers without
authentication. The request adapter suppresses the authorization header in that
case. Catalog providers still require an API key.

## Long text and batching

Google rejects over-length text through `BaseTrans.checkTextLen`; Bing splits it
with `splitLongText`. Machine translation joins page paragraphs with `BATCH_SEP`
and splits the result. A count mismatch falls back to per-paragraph requests.
LLM translation uses the per-model tool-calling switch, which defaults to on
for new and previously saved configurations. When enabled, requests use the
`submit_translation` tool and require one translation per input segment.
With tools off, single paragraphs are sent and returned as plain text. Page
batches use the same separator as machine translation. If the source contains
that marker or a completed translation loses segment boundaries or leaves a
segment blank, the paragraphs are translated individually. Failed, truncated,
or entirely empty responses still go through the normal error and retry path.

## Changing the engine set

Adding an engine: register it in `trans_base.engines`, add its label to all five
locales, add the prefix case in `transWrap`, and give it a language map plus an
icon in `getTransEngineIcon`.

Removing an engine: deleting the code is not enough. The id survives in
`chrome.storage.sync` on every upgraded install and keeps reaching analytics, so
the registry-driven validation in `resolveTransEngine` is what actually retires
it. Before deleting a class, check whether detection or TTS still depends on it —
`BaiduTrans` is the standing example. Cover the removal with a case in
`src/test/transEngine.test.ts`.

## Tests

`src/test/transEngine.test.ts` (engine resolution and migration),
`bingChunk.test.ts`, `llmBatch.test.ts`, `pageTransBatch.test.ts`.
Browser verification procedure: [../../docs/extension-e2e-testing.md](../../docs/extension-e2e-testing.md).
