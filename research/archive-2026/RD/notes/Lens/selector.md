# Lens selector checks

Local staging only. The parent controls one normalized rectangle. Reset restores the first rectangle supplied for the current preview on mount or source change. Arrows move it by 1% of the image. Shift with arrows adjusts the right or bottom edge. The cropper checks the minimum pixel size against the original.

Passed with Node 24.24.0

- `node --check site/web/views/lens-selector.js`
- In-memory DOM simulation using the staged Preact, htm and UI modules. Synthetic image dimensions covered portrait and landscape letterboxing, reverse drawing, scroll, resize, all four grips, pointer cancellation and capture loss, keyboard controls, reset focus, source changes and disabled input.
- 1,000 pointer and 1,000 keyboard changes checked for positive dimensions and image bounds. With a 1200 × 300 source the simulated drag mapped through `pixelRect` to x 120, y 60, width 600 and height 150.

No browser session, real photos, model calls or deployment. Native hit testing, CSS rendering, touch hardware and screen reader behavior remain unverified.
