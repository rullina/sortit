# Apartment at dusk · inspection record

[Open the paired viewer](../index.html) · [Controls and rendering differences](../README.md) · [Source pins](../provenance.json) · [Browser observations](run.json)

**All three independent reviewers passed the paired snapshot for inspection.** Their unchanged [task](taskjudge.md), [visual](visualjudge.md) and [methods](methodsjudge.md) verdicts rate each engine 2 for utility, simplicity and beauty. A 2 meets the review criteria. A question mark means evidence is missing for reliability, speed or integration. This trial establishes no product choice, owner approval or performance ranking.

## What to inspect

| Question | Original paired captures |
|---|---|
| Which room has work? | [One](overview.png) → [None](zero.png) → [One again](one-again.png) → [None again](zero-again.png) · [Studio](studio.png) |
| Can both engines pick G01? | [Shelf](exact.png) · [Click from Three](pick-three.png) · [Click from Babylon](pick-babylon.png) · [Enter from Three](pick-key.png) |
| Does cabinet-only clear the shelf? | [Cabinet](coarse.png) → [Apartment](overview-coarse.png) → [Studio](studio-coarse.png) → [Shelf restored](exact-restored.png) |
| What does a fresh start show? | [Reset](reset.png) · [Reload](reload.png) |
| Does it fit at 1366 × 768? | [Apartment](overview-1366.png) · [Shelf](exact-1366.png) |
| What changes at 1280 × 720? | [Studio](studio-small.png) · [Shelf](exact-small.png) · [Cabinet](coarse-small.png) · [Reset](reset-small.png) |
| What if WebGL is unavailable? | [Simulated denial](no-webgl.png) · [Cabinet-only settings](no-webgl-coarse.png) |

The other captures use 1440 × 900. These are the 23 original full-window PNGs, grouped by question. The browser log orders the observations by capture time.

## Results and limits

- **One local run.** 2026-12-27, 16:10:07.602–16:11:21.454 UTC. Chrome 160.0.8195.44, ANGLE SwiftShader Vulkan, WebGL 2, DPR 1. All 113 checks passed. The 73.852 seconds include capture, reload, simulated denial and cleanup. Software rendering and different material pipelines preclude speed comparisons.
- **Geometry.** The 21 rendered observations used equal CSS and physical square edges of 686, 560 or 512 px. Maximum recorded projection error across 605 repeated landmark pairs was 0.000206 CSS px. Each pane reported 20 maps, a 1024 px moon shadow and 256 px room shadow faces. Matching inputs and landmarks cannot establish identical shading or blending.
- **Location.** Clicks from both panes and Enter from Three returned head 410 in both. Cabinet only removed the marker, hit, shelf and point. The old aim returned cabinet 141. Transparent table 251 and brush 518 matched. The test omits Babylon keyboard initiation and a separate Babylon failure in the browser. Exact edge rays can disagree. See [pick limits](../README.md).
- **Light.** One minus None increased mean studio luma by 21.742 in Three and 26.132 in Babylon on a 0–255 scale. Kitchen had the largest other increase at 2.753 and 3.072. The 1,470 studio samples on a 0.12 m grid include walls and furniture. Sky and moon inputs also increase by 2.27%. These readings cannot separate physical spill. The inactive studio lamp still glows, so use the task selector and footer to confirm None.
- **Appearance.** Babylon shows nearly black metal on the G01 head and refrigerator, banding in shelf shadows and a brighter purple background. Three preserves more blue reflections and a darker surround. Compare the [earlier original Three light test](../reference.png) at fe28fcb with the [original shelf](../reference-exact.png) and [original cabinet](../reference-coarse.png) at 2155444. Both paired views omit the original selection fill and cabinet outline. Product controls, viewport and framing differ.
- **Recovery.** Two deliberate WebGL denials produced the expected unavailable text and retained the location controls. Reload starts fresh. The logged requests stayed local, storage probes saw no app access and the synthetic sentinel survived. This study does not recover saved observations or drafts.

## Separate CPU checks

33 checks passed on Node 24.24.0 using the tested folder. They covered missing inputs, graphics denial, stale picks, rapid camera and size changes, lost contexts, failures, timeouts and retry. The tests used a mock DOM and timers, real libraries for denial and controlled renderers for most faults. Under denial, Babylon left one partially initialized instance and an extra listener in the simulated environment. Fifty resets showed no growth. A timeout cannot cancel a pending library promise. Use full reload for recovery.

**If preparation stalls or panes look unstyled, extract the entire folder again and reopen index.html.** Missing view.js leaves the loading message without Retry. Missing view.css can expose stale canvases. From the Apartment folder, run `node verify.mjs` to check [file hashes](../SHA256SUMS).

## Evidence handling

The [shareable run](run.json) preserves the checks, 23 frame observations, ten browser file hashes, timing, warnings and two expected diagnostics. It removes local memory readings, the slot flag, WebGL context and device identifiers, and Babylon's duplicate local clock strings. UTC timestamps remain. Each frame omits one misleading texture request key. The six-argument texImage2D call supplied RGBA and UNSIGNED_BYTE enum values 6408 and 5121 in place of dimensions. Other request counts are diagnostics only. Shadow sizes come from the adapter records.

Four warnings concerned missing parallel shader compilation support and four concerned ReadPixels stalls. No unexpected script or console errors were recorded. The tested build used Lantern 2155444, export 7d50804, runtime 89ee37c, viewer 71c22de, Three 3d69e80, Babylon eecc77d, pack 1fe7ed0 and capture runner 103f913. All ten browser-loaded files match the shipped files by SHA-256. The pre-evidence SHA-256 of SHA256SUMS was `3139baba0d49bf652bcb98a2072f0938bbd8b87027aef1607beeb11a6511fdc7`. The final manifest also includes this evidence folder.
