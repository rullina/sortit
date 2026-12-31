# 02.7 · Shape study

**Keep manual identification.** The toy replica triggers a false tripod head suggestion at 100% silhouette overlap. No score can establish the actual item, location, dimensions, readiness or packing. This isolated trial compares generated drawings only. It cannot identify anything in a real photo.

## Run from repository root

```sh
node --test research/02r/07-contours/trial.test.mjs
node --check research/02r/07-contours/ui.mjs
python contracts/v1/check.py
python -m http.server 48277 --bind 127.0.0.1 --directory research/02r/07-contours
```

Open [the local trial](http://127.0.0.1:48277/). No installs, WebGL, model files or remote services. Use a separate loopback origin and a clean browser context. The browser loads static HTML, CSS and JS from the local server. The open tab can run disconnected.

1. Before consent, switch views and samples. No matching should occur. Choose **Reset**, then **Enable local matching**.
2. Sample 1 gives a tentative tripod head. Choose **Recolored**. The outline still favors the head, while color alone says stand. Use **Undo** to restore Original.
3. Press **4** for an unresolved battery/drive pair, **6** for an unfamiliar roll and **7** for a wrong head suggestion. Inspect the false match warning.
4. Press **1**, then choose **Tilted**. All overlaps fall below the cutoff. Press **Esc** or **Revoke & clear**. The panel resets, scores disappear and further comparisons require fresh opt-in. Check reload and back navigation.
5. Record requests during interaction. Expect zero after loading local assets. Check focus, keyboard operation and layout with WebGL disabled. Node tests cover the matcher, state machine and source checks. Browser behavior and screenshots require separate verification.

## Current behavior and boundary

At b02ad84, [item cards](../../../web/views/cards.js) attach a photo to an already chosen item. [Photo storage](../../../web/photos.js) resizes to a 720 px maximum side, re-encodes JPEG, stores via IndexedDB and supports backups. [guess.js](../../../web/guess.js) infers appearance from names. None of these paths classifies this trial's pixels. The current flow avoids speculative visual assignments.

The interface renders the exact generated RGBA array used for comparison. Thumbnails and previews work with matching off. Only explicit consent builds five in-memory templates. Revoke, Reset, Escape and pagehide release them and clear the result panel. There is no persistence, upload, file input, camera, clipboard reader or product adapter. The [CSP connect-src directive](https://www.w3.org/TR/CSP3/#directive-connect-src) restricts script connections. This page sets it to `'none'`, allows only same-origin scripts and CSS, and has no network inference code. Source checks are limited and cannot certify a browser sandbox.

## Experiment

[OpenCV's template matching tutorial](https://github.com/opencv/opencv/blob/4.x/doc/py_tutorials/py_imgproc/py_template_matching/py_template_matching.markdown) compares an image patch against a reference. Here a small original JavaScript matcher assumes a single centered or shifted subject on a known dark mat. No library code imported. [Bendale and Boult](https://arxiv.org/abs/1511.06233) describe how forced-choice classifiers can mislabel unknowns. This trial tests explicit rejection and the counterexample of an unseen object with a familiar outline. It does not implement OpenMax.

Each reference is one upright 128 × 128 raster. The matcher sees bytes only. It extracts opaque pixels with a maximum RGB channel ≥80, rejects masks under 64 pixels or touching the edge, then centers and scales the bounding box onto a 64 × 64 grid preserving aspect ratio. Score = intersection / union. Suggest only if the highest score is ≥75% and leads by ≥8 percentage points before rounding. Otherwise abstain. Thresholds are fixed trial choices. The color baseline always picks the nearest mean foreground RGB by squared distance. Both use the same segmentation. Forced shape rank shows the effect of removing abstention.

### Node 24.24.0 results

Each row has five known and two unknown subjects. Known columns count correct guesses. Shape held counts known abstentions. No known item received an incorrect non-abstained shape suggestion. Unknown errors count false suggestions after rejection. Both forced methods necessarily mislabel both unknowns per row.

| Condition | Shape correct /5 | Shape held /5 | Unknown errors /2 | Forced shape correct /5 | Color correct /5 |
|---|---:|---:|---:|---:|---:|
| Original | 3 | 2 | 1 | 5 | 5 |
| New tint, shift, 86% scale | 3 | 2 | 1 | 5 | 0 |
| Tilt 23°, 92% scale | 0 | 5 | 0 | 2 | 5 |
| Right side obscured | 0 | 5 | 0 | 2 | 5 |
| Extra tint, shift, −6°, 80% scale | 2 | 3 | 1 | 4 | 0 |
| Extra tint, shift, 12°, 107% scale | 1 | 4 | 0 | 4 | 0 |
| Extra tint, shift, partial cover | 0 | 5 | 0 | 2 | 0 |

The 21 extra cases use transforms absent from references and UI presets. All 49 examples share one generator. Original known samples exactly repeat the references. Shifted colors deliberately break the baseline, while tilt favors it. None measures generalization to photos, private inventories or user effort. Shapes miss every tilted UI example. Identical silhouettes defeat even a stricter cutoff.

**Reversal rule.** Retain the demonstration only while recolored shape suggestions beat color on correct guesses and wrong assignments and at least one unfamiliar shape is withheld. Block adoption on any false suggestion, implicit capture or disclosure. That gate fails here. Reconsider only after independent synthetic artwork, additional lookalikes and an explicit human review flow show fewer manual steps without false assignments. Keep all proposals disconnected from the [v1 fixture](../../../contracts/v1/room-trip.json) and the event log.
