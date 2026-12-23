# Extension E2E Testing

Use the [project ego-browser skill](../.agents/skills/ego-browser/SKILL.md) for
browser checks. For routine development, run `pnpm test` and `pnpm build:dev`
as separate checks. Use `pnpm build` for release checks or when production-build
behavior specifically needs verification.

## Choose the test environment

| Environment | Use it for | What it verifies |
| --- | --- | --- |
| Installed dev build, `.output/chrome-mv3-dev` | Everyday UI and behavior checks | The real extension origin, Chrome APIs, and background worker. Use a one-off build by default. Watch mode supports repeated visual iteration. |
| Installed production build, `.output/chrome-mv3` | Release smoke tests and changes to permissions, the manifest, CSP, bundled assets, or production-only behavior | The packaged extension without the dev server or WXT's extra dev permissions. Build it again and reload it after code changes. |
| Local HTTP preview with mocked Chrome APIs | Quick layout, scrolling, and responsive checks while extension access is blocked | The rendered components and their local interactions. A mock response only verifies the UI's handling of that response. |

Only label a check as extension E2E when it ran in the installed extension.
When a production check is needed, load the applicable build unpacked and
confirm its directory and enabled state. For a store release, use the build
command for that store (`pnpm build:chrome` or `pnpm build:edge`).

## Open the installed dev extension

1. Run `pnpm build:dev` after the edits are ready to test. It writes a
   self-contained build to `.output/chrome-mv3-dev` and exits. The page scripts
   are bundled locally, so the extension runs without a dev server.
2. In `chrome://extensions/`, find the enabled unpacked **轻氧翻译
   (QY Translate)** whose path points to this checkout's
   `.output/chrome-mv3-dev`. Click **Reload** on its Details page to pick up
   the build. Reusing the same installed directory keeps the extension ID
   and stored settings. If the extension is missing, ask the user to install
   the directory with **Load unpacked**.
3. On the extension's Details page, click **Extension options**. This opens
   the real options tab without looking up the ID. Select **AI Large Model**
   for LLM settings. For direct URLs or a popup tab, use the ID from the
   same Details page.

| View | Direct URL |
| --- | --- |
| Options | `chrome-extension://<EXT_ID>/options.html` |
| LLM settings | `chrome-extension://<EXT_ID>/options.html#/llm` |
| Popup content in a tab | `chrome-extension://<EXT_ID>/popup.html` |

To test the popup's toolbar dimensions and open/close behavior, open it from
the toolbar. The tab URL is useful for testing the popup content.

### Watch mode for repeated edits

Use `pnpm dev:manual` to watch the same directory in an existing browser.
`pnpm dev` uses WXT's browser launcher. Both the watcher and the one-off build
write to `.output/chrome-mv3-dev`. Keep one running workflow per checkout.
Stop the watcher before running `pnpm build:dev`. If someone is using the
watcher, keep testing against it and let WXT apply the edits.

After switching workflows, reload the installed extension and reopen its
pages. In watch mode, the server origin is in the terminal and the script URLs
in the generated HTML. It defaults to `http://localhost:3000`.

The extension's Google Analytics event sender is disabled in development mode,
including both the one-off dev build and watch mode.

### Ego Browser extension access

The **Extension options** link can open the installed page even when Ego
Browser blocks its automation API from inspecting extension tabs. If Ego
reports that it blocks CDP access to extensions, the supported opt-in for
automated extension development is
`ego://flags/#allow-ego-node-cdp-extension-targets`, followed by a browser
relaunch. Leave that browser-wide setting and restart to the user.

When automation is blocked, leave the real page open for manual review and
report the blocker. If a mocked HTTP preview was tested, state which layout or
interaction checks passed there. Real storage persistence, background
messaging, extension permissions and CSP, and provider requests require
separate verification.

### Refresh and troubleshoot

- After a one-off build, reload the extension, reopen its pages, and refresh
  the webpage being translated if the change affects a content script.
- In watch mode, wait for WXT's update and check the visible result. Refresh
  the extension tab if the UI is stale. After a background, manifest, or
  content script change, use **Reload** and reopen the relevant tabs if WXT's
  update has not reached them.
- For a blank page in watch mode, compare the script origins in the generated
  HTML with the generated manifest's `content_security_policy.extension_pages`.
  Restart WXT and reload the extension if those origins disagree. Check the
  exact script URLs in the generated
  `options.html` or `popup.html`. At the default origin,
  `curl -fsS -o /dev/null http://localhost:3000/@vite/client` and
  `curl -fsS -o /dev/null http://localhost:3000/src/entrypoints/options/main.ts`
  should both succeed for the Options page. A listener on the port can be a
  stale process or a server for another checkout. Identify it before
  restarting WXT.

For a scripted reload, use the matching unpacked card on
`chrome://extensions/`:

```js
const mgr = document.querySelector('extensions-manager').shadowRoot;
const item = mgr.querySelector('extensions-item-list').shadowRoot
  .querySelector("extensions-item[id='<EXT_ID>']");
item.shadowRoot.querySelector('#dev-reload-button').click();
```

Reloading invalidates open pages for that extension. Open fresh test tabs
afterward. Leave the real extension page open at the end of the check.

## UI screenshots for review

For a UI change, capture the key states in Ego Browser as you verify each one
on the installed extension. For layout changes that depend on scrolling or
viewport size, capture the relevant before-and-after states. Use scratch
inputs and keep credentials and personal data out of the images.

Create a per-task subdirectory under the git-ignored `tmp/ui-review/` and pass
an absolute path to `page.screenshot({ path })`. Use descriptive PNG filenames
and link the images in the final report. If extension access is blocked, label
any screenshots from a mocked preview as such.

## LLM settings smoke test

On the installed Options page, open the add or edit drawer and shorten the
viewport. Scroll the form and confirm that **Test Connection**, **Cancel**,
and **Confirm** stay visible at the bottom. For a save check, use a scratch
configuration, reopen the drawer after refreshing the page, then remove the
scratch item. For a connection check, use a configured test provider and
verify the actual result. Layout checks do not need a provider request.

## Injecting a translation failure

Save the current engine before temporarily setting a non-existent LLM config.
This produces `__transReqErr__` without a provider request:

```js
const { transEngine: previousEngine } = await chrome.storage.sync.get('transEngine');
await chrome.storage.sync.set({ transEngine: 'llm__nonexistent_test' });
```

Reload the popup so the config is picked up, then type text and translate.
Record `previousEngine` outside the popup before reloading, since the page
context will be replaced. Restore that value afterward. If it was absent,
remove the temporary `transEngine` key. In a manual run, execute the commands
from the popup's DevTools console.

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
