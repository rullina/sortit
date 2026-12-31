# Sortit · Household experiments

A standalone desktop gallery of twenty synthetic decisions. Change an input, compare the diagram with its finding, then check the stated limit. The trial cannot record a move, prove a fit, certify safety or clear a real departure.

## Run

From the repository root with Python 3.10+ and Node 24, run these commands serially. The last command prints an available local port. Open `http://127.0.0.1:<port>/#01` in a clean desktop browser. Stop the server with Ctrl+C.

```sh
python contracts/v1/check.py
cd research/02r/10-gallery
node --check gallery.mjs
node --test --test-concurrency=1 "*.test.mjs"
python -u -m http.server 0 --bind 127.0.0.1
```

All four modules must be present. **Any skipped gallery test means incomplete coverage.** File URLs can block module imports. No build step, external packages, network services or WebGL are needed. The server serves this folder only.

## Collection

| Links | Decision | Method, PR7 comparison, source and reversal condition |
| --- | --- | --- |
| 01–05 | Find something with incomplete evidence | [Find](find.md) |
| 06–10 | Choose what to carry and how to check it | [Carry](carry.md) |
| 11–15 | Test a route, clearance or layout | [Space](space.md) |
| 16–20 | Budget time, channels or supplies | [Time](time.md) |

At PR7 `b02ad84`, [the illustrated study](../../../study/template.html) uses section links. [The desktop app](../../../web/app.js#L40) selects a tab and reads the shared log. Here a fragment selects one reproducible example. State stays in that tab's memory while browsing. A copied link opens the initial state in a fresh tab. Reload drops changes. Undo retains up to 30 steps per exhibit. Reset clears only the current example and its undo history.

## Design and failure boundary

- Native links use [fragment navigation](https://html.spec.whatwg.org/multipage/nav-history-apis.html#event-hashchange). Left and right arrow keys wrap through the collection. The index highlights one selection. A blank or invalid fragment resolves to `#01`.
- Each experiment uses buttons, with [target size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) and [non-drag input](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html) in mind. Findings use [status semantics](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html). Assistive technology behavior needs manual testing.
- [Content Security Policy](https://www.w3.org/TR/CSP3/) defaults to denial, allowing local scripts and styles plus data images. Only trusted repository code supplies inline SVG. Never feed it user markup. There is no application storage, upload or product adapter. Browser history can retain exhibit links.
- The strongest failure is shared startup. A single missing or invalid static import blocks all twenty examples. The loading message stays visible. Restore the complete folder and reload. Reject this build if any exhibit lacks a distinct decision, reachable counterexample, visible response or keyboard access. Keep PR7 behavior until a useful gain and safe integration are separately demonstrated.

## Verification

1. Require zero failed or skipped tests. The shared fixture checks coherence only. Gallery tests inspect the local entry, schema, initial action, bounded transitions, navigation math and state isolation. The group tests check the underlying mechanisms. No automated Node check proves legibility or usefulness.
2. At 1366 × 768 with WebGL disabled, open `#01`. Confirm a working drawing, readable question and finding. Tab to the first action and press Enter. Both drawing and finding must change. Check visible focus, Undo, repeat and Reset.
3. Press Left to reach `#20`, Right to wrap back, then choose `#06` in the index. Try Back, Forward and an invalid fragment. Check one current link, heading focus and readable results. Try all twenty first actions, a counterexample from each group and reload. Check for clipping, console errors and off-origin requests.
4. Browser hooks are `[data-exhibit="01"]` through `[data-exhibit="20"]`, `[data-action]`, `[data-art]`, `[data-result]` and `[data-reset]`. Compare the SVG contents and finding before and after an action, then expect the original on reset. Record gaps separately from owner acceptance.
