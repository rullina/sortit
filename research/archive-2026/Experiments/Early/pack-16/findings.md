# Sortit paper guide

Delivered [Pack guide.html](Pack-guide.html), a static, single-file companion to the default Weekend bag. Open locally and print on A4 portrait at 100% with browser headers and footers off. No scripts, external resources, server or install required.

## Sample and interpretation

- Used only `solver.js` and `studio.html` in `packing/transport/`. Left both unchanged.
- Ran `plan(initial)` at default width 21 with the low-height goal and no locks. All nine items fit in the model. The 50 × 31 × 21 cm interior has a 50 × 31 cm opening. Contents weigh 3.643 kg against a 6 kg limit. The 16 cm peak leaves 5 cm to the nominal top, including the 1.5 cm closure allowance.
- Each map groups items by bottom height. Steps 1–5 start on the lining, 6–7 on the jeans at 7 cm and 8–9 on the sweatshirt at 8 cm. Gray shows earlier placements. Each SVG uses 10 drawing units per cm. The paper convention puts the origin at the back left with X right, Z toward the reader and Y up. The two sources do not specify a physical front marking.
- Shirt instructions target the solver’s roll sizes. Fabric thickness, curved walls, zipper shape, movement, camera protection and actual fit require a physical check. An edited bag or kit needs a fresh plan.

## Verification

- `checkPlan` passed. Every placement has full modeled support and the camera has zero blockers. Parsed the finished HTML and matched every row’s order, name, form, long axis, dimensions and X/Z/Y coordinates, plus every active SVG footprint and layer, against a new solver run. No external references found.
- One independent reviewer confirmed all nine rows, the three maps, colors, prior placements and solver totals. No corrections requested.
- Chrome 160 printed one A4 page (594.96 × 841.92 pt). Inspected the 115 dpi raster for legibility, alignment and clipping. All content fits. No physical printer or bag test.
- HTML SHA-256 `C3F597F5C77B24EDF0107F73365276CBA0FB41CBE093B763523CA13973009E55`.
