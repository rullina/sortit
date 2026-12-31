# Sortit | Guarded replay experiment
27 December 2026 · Desk 02 / 11E · Isolated follow-up

**Keep Three.js provisionally.** The four adapters share the page that interprets replay IDs, schedules and cancels camera motion, handles loss and offers retry. The [frozen experiment](Recovery.md) found a failure in that page across every adapter. The replacement page passed all 92 browser cases on this machine. The product and the [64 matched observations](Comparison.md) are unchanged.

## Live result

**All four adapters recovered on their original canvas with a rebuilt renderer.** The earlier test recorded no verified in-place redraw. The guarded page kept the return warning and restored the requested front-pocket picture. Escape then produced a stationary overview. Enter on head returned to the pocket. The runner explicitly called restoreContext(). After the event, the host rebuilt each renderer without retry or reload. Spontaneous browser recovery remains untested.

During loss · Restored view · Keyboard overview · Fresh canvas after a second loss · Cabinet only · Invalid replay

| Pinned adapter | Same canvas after requested restoration | Delayed old event ignored and second retry works | Invalid IDs and damaged fixtures rejected | Page or console errors |
|---|---|---|---|---|
| Three.js 0.160.1 | Yes | Yes | 11/11 | 0 |
| Babylon.js 7.54.3 | Yes | Yes | 11/11 | 0 |
| PlayCanvas 2.8.0 | Yes | Yes | 11/11 | 0 |
| OGL 1.0.11 | Yes | Yes | 11/11 | 0 |

The frozen test pressed Escape before forcing loss and waited up to 1.5 seconds for a restoration event. The follow-up tested Escape and loss separately and allowed 2.5 seconds for the event. The comparison supports a host regression check. Different sequences and waits prevent attributing the change to a library or measuring a recovery rate.

Seven invalid query cases included obs9, a trailing space, an empty value and repeated or encoded duplicates. Four altered fixtures included a proposed move and a false early clearance. All 44 negative cases showed no inferred location or trip readiness. Denied WebGL was simulated. Both the cabinet and pending-return examples stayed legible, and Retry 3D worked from the keyboard after context creation was allowed. In a separate test, the runner triggered real browser context events with WEBGL_lose_context. This exercise cannot establish recovery after a physical GPU failure.

The main checker passed 92 cases. An independent decoder verified 240 screenshots, including 140 ready states. Of those, 88 ready crops matched frozen references for the obs2 cabinet and overview, obs4 front and obs5 front. The obs1 shelf, obs3 cabinet, obs5 overview and obs6 front accounted for 52 ready crops checked against other frames within the same guarded experiment. No stationary frozen obs5 overview was available because the old route kept moving.

A synthetic pre-existing localStorage key survived all 240 snapshots with no captured writes or storage events. The hidden Babylon frame had one live engine when ready and zero after loss or a failed start. This finding covers the exact library and test scene. It cannot rule out unobserved activity between snapshots.

One isolated headless Chrome 160.0.8195.44 session used WebGL2 on ANGLE NVIDIA GeForce RTX 3060 D3D11. The 1366 × 768 viewport held a 960 × 540 canvas at DPR 1. The run started 17:11:38.961 UTC with 15,140,917,248 bytes free before launch. Chrome closed at 17:13:34.703 and the server at 17:13:34.705 UTC. No request failures, blocked requests, console warnings or page errors appeared. The runner verified that the source fixture and guarded files stayed unchanged. No application data was involved.

The guarded branch is astra/02/05-guarded at 92d3a2aa95698244f475d2828caf6c04c332874c. In Guarded-evidence.zip, guardedqa/1798391501879 contains the raw cases, PNGs, runner and audit. The independent result is guard-methods/audit.json. Keep this evidence separate from Frozen-evidence.zip.

## Two errors a user could see

- Escape updated the controls while the camera kept moving. Dropping the WebGL context while it moved left a queued frame trying to draw through a cleared renderer. Three engines received restoration events without a usable image. OGL received no event. All four preserved the warning and redrew after reload.
- An unknown observation such as obs9 or obs2 with a trailing space could turn an uncertain location into Shelf 03. The first proposed guard passed eight tests but admitted a proposed event and an early return that could clear the warning. That proposal remains an excluded draft.

## What must stay true

Observation 2 locates the head only in Cabinet 01. Observation 5 retains the last front-pocket sighting and still asks for a fresh return check. Looking up the head, changing the camera, losing the context, retrying and reloading cannot add a receipt or clear the warning. A malformed replay must show unknown location and unknown trip status. The experiment validates these six fixed examples. It cannot validate an arbitrary household history.

The new page cancels the old route and ignores stale callbacks. It separates the requested view from what the fixture establishes. The same canvas can return to ready only after the renderer draws the requested view and the framebuffer matches its reference. A missing or failed restoration leaves usable text and a keyboard retry on a fresh canvas. A restored event, new canvas and reload count as different outcomes.

## Source evidence and limits

Ten Node tests and the v1 fixture check passed. All six valid observations and all 120 camera matrices matched the frozen inputs. The first test attempt reported a missing document in a simulated environment. The evidence retains that failure and the passing reruns. These tests use substitutes for the DOM and GL. They cannot establish actual recovery.

The pinned Babylon.js 7.54.3 UMD import wrote and deleted the key test in a synthetic Node VM. An empty profile can conceal this behavior. A child frame with its own unavailable localStorage made that particular probe use memory. Its purpose is narrow. A same-origin frame can still access the parent. The VM checks passed for this Float32 scene, while the library misclassified a parent-frame Uint8Array as FLOAT. Packed attributes require separate validation. No engine or vendor files changed.

Five 960 × 540 RGBA reference buffers alone retain 10,368,000 bytes. Synchronous pixel reads, fresh renderer setup and import isolation add work. These diagnostics cannot establish relative performance, product readiness or persistent recovery of an actual trip.

## Why this stays in the lab

All three independent reviewers recommend retaining this recovery test and keeping the product engine unchanged. The return warning is legible, but observations 4, 5 and 6 share identical pocket pictures. The fallback explicitly labels the location “Last known”. The restored image loses that cue while the side panel still asks for a fresh check. Keep “Last known” beside the pending return after restoration and confirm people can distinguish a sighting from a completed check. Replay numbers and camera keys also need clearer differentiation. Full Tab order and assistive announcements were outside this test.

## When to reconsider

Require correct same-observation pixels, a working keyboard change, no stale route or uncaught draw, an unchanged warning and storage sentinel, and safe rejection of bad observations. Next, interrupt a delayed renderer startup in the browser, retry by keyboard and then release the retired instance. Withdraw the lab recommendation if an old callback changes the active view, warning or stored value. Reopen engine selection only if a comparable offline apartment and bag task shows a durable advantage after matching these behaviors, lighting, editing and picking.

Run guide · [Frozen failures](Recovery.md) · [Measured comparison](Comparison.md)
