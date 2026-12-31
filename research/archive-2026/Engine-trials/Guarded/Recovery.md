# Sortit | What the four engines recovered
27 December 2026 · Synthetic WebGL2 room · Frozen comparison

**The room lost its picture while the return warning stayed correct.** In all four trials the shared page continued its scripted camera path after Escape. When WebGL was interrupted, the page cleared its renderer and then tried to draw another frame with it. No trial recovered a verified live picture without reloading. All four drew the correct pocket after reload. The product viewer has a different recovery path. This experiment provides no reason to switch its engine.

Camera after Escape · After restoration notification · After reload · Simulated denial

| Observation | Three.js 0.160.1 | Babylon.js 7.54.3 | PlayCanvas 2.8.0 | OGL 1.0.11 |
|---|---|---|---|---|
| Camera stopped at requested overview | No | No | No | No |
| Pending head warning remained readable | Yes | Yes | Yes | Yes |
| Browser restoration event observed | Yes | Yes | Yes | No¹ |
| Correct redraw in place | No | No | No | No |
| Correct pocket and pending check after reload | Yes | Yes | Yes | Yes |
| Cabinet-only text and pending return with WebGL denied | Yes | Yes | Yes | Yes |

¹ OGL did not prevent the loss event in this integration. WebGL rejected restoration. No restore event was observed within the 1,500 ms wait. The other three received notifications but displayed a solid canvas. A notification alone does not establish a working picture.

## What the page knew

Observation 2 says only Cabinet 01. The head has no precise marker. Observation 5 keeps the last known front pocket while requiring another head check for the return trip. Text and keyboard lookup retained these distinctions in all eight cases. No new storage keys appeared. Reload reconstructs the synthetic example from its URL. This cannot establish persistence of a real trip.

An independent review found a second host defect. Unknown replay IDs such as obs9 and a trailing space in obs2 were treated as the first observation, falsely restoring Shelf 03. The lab must reject ambiguous or invalid IDs before showing any location. The frozen trials remain available for reproducing both failures.

## Evidence and correction

A single isolated Chrome 160.0.8195.44 session ran eight serial contexts from 15:03:54.830 to 15:04:30.784 UTC. Free physical memory was 7,984,271,360 bytes at launch. Four cases forced loss using WEBGL_lose_context during the scripted path. Four simulated unavailable WebGL by returning null for WebGL context requests. These functional checks provide no performance ranking.

Two independent checkers examined all 52 screenshots. One initially compared the cabinet-only overview with a packed-room reference. That comparison was invalid. All four cabinet-only frames agree and differ from the packed reference in 713 pixels. Correcting this control did not change the interruption or loss findings.

Frozen source commits are 1d5b9f0, 02586c9, ef6db78 and 6afbc27 in table order. Keep them separate from the follow-up. The raw evidence is in faults/1798383835983 inside the evidence archive. The original verification.log is retained beside the corrected verified-controls.log.

## How this conclusion could change

A separate host must cancel pending draws on the first interruption, retain the user's last requested view and keep text available. On a restore event, require the correct image and a working keyboard change. Without an event, show a keyboard-accessible retry. Verify recovery on the same observation, including the pending head and a malformed replay URL. Compare native engine behavior only after the common page passes those controls. Never treat reload or an engine notification as a successful in-place restore.

[Guarded replay experiment](Guarded.md) · Separate source and browser checks. The frozen evidence above stays unchanged.
