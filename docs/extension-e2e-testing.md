# Extension E2E Testing

How to verify popup, translation-request, failure-handling and engine-switch
behavior in a real browser. Designed for the ego-browser tooling (see
`.agents/skills/ego-browser/`); the page facts apply to any automation.

## Prerequisites

- Run `pnpm dev` before testing. The extension loaded in the browser points at
  `.output/chrome-mv3-dev`, whose pages reference `localhost:3000`. Without the
  dev server the popup renders an empty DOM and logs nothing — easy to misread
  as a code bug.
- Background dev servers are killed at the session timeout. A zombie process
  can keep port 3000 answering 404 while serving nothing, which also produces a
  blank popup. Confirm by loading the popup, and kill the port holder before
  restarting the dev server.
- `pnpm build` output lives in `.output/chrome-mv3` — a separate, self-contained
  copy. Code edits reach the loaded extension only through the dev server;
  after code changes, reload the extension (see below).

## Opening the popup

Open `chrome-extension://<EXT_ID>/popup.html` in a tab. Find `<EXT_ID>` on
`chrome://extensions/` by the name "轻氧翻译" (several instances may exist —
use the newest enabled one). The tab title showing raw `__MSG_title__` is
normal.

## Reloading the extension

The reload button sits three shadow-DOM levels deep; ordinary selectors miss
it. Use evaluate:

```js
const mgr = document.querySelector('extensions-manager').shadowRoot;
const item = mgr.querySelector('extensions-item-list').shadowRoot
  .querySelector("extensions-item[id='<EXT_ID>']");
item.shadowRoot.querySelector('#dev-reload-button').click();
```

Reloading destroys every open extension page handle: close stale popup tabs
and open fresh ones afterwards.

## Injecting a translation failure

Point the default engine at a non-existent LLM config to get a deterministic,
zero-network `__transReqErr__`:

```js
chrome.storage.sync.set({ transEngine: 'llm__nonexistent_test' });
```

Reload the popup so the config is picked up, then type text and translate.

Manual variant: open the popup, right-click inside it → Inspect, run the
`chrome.storage.sync.set` line in the popup DevTools console, then close and
reopen the popup. Restore with `transEngine: 'bing__common'` afterwards.

UI-only variant: add an LLM engine in the options page with a real API URL but
an invalid key (server returns 401 → same failure path). A non-resolvable URL
takes the fetch-exception branch (toast only) and does not open the fail panel.

## Observing and containing requests

Wrap `chrome.runtime.connect` in the page and log `postMessage` on ports named
`translate` (request id, retried flag). When reproducing suspected retry
issues, add a request-count circuit breaker (swallow `postMessage` past the
cap) so a request storm cannot hang the page before you can inspect it.

## transFlow changes

After touching transFlow, verify in the browser: the number of translate
requests triggered by one Enter press stays finite, and the fail panel shows
and hides correctly.

## Automation gotchas

- `page.press()` targets an element; use `page.keyboard.press()` for global
  keys such as Enter in the editor.
- Assert results after an observable condition (`waitForFunction`), not a
  fixed delay — translation latency varies and early checks read stale state.
