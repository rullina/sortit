# Packing studio and fold viewer

**Verified in Node** — Eight calls to `plan(c)` at the default search width of 21 passed `checkPlan`, item accounting, mass, centered opening bounds and nondecreasing placement height. The figures below apply to that width. The solver models rectangular forms and vertical placement with 1.5 cm of clearance. It cannot verify fabric deformation or fold animation. See `solver.js:17–31,67–90,155–194`.

**Device tests pending** — `studio.html:8,57–64` contains style and code placeholders, an empty details rail and an empty dialog. The checks below specify expected behavior. Mark any unavailable action as blocked. Start each device group with the default Weekend bag, 50 × 31 × 21 cm, full opening, 6 kg limit and nine items. See `solver.js:3–16`.

## Eight checks in order

| # | Input and action | Pass condition | Source lines |
|---|---|---|---|
| 1 | **Mouse** · Load the default bag. Hover over the camera, then select Camera in the list. | Loading clears. Hover and list identify the same item. The plan packs all nine items, 3,643 g, with a 16 cm peak and Cotton T-shirt set to Roll. | studio.html 19–29, 45, 60 · solver.js 16, 167–192 |
| 2 | **Mouse** · Drag to orbit, scroll to zoom, choose View from above, then Reset view. Switch X-ray → Layers → X-ray. Move Fabric from 20% to 0%, then 100%. Hide and show the bag. | Reset restores the initial framing. Only the selected mode is pressed. The percentage tracks the slider. The shell disappears and returns without changing the plan or playback step. | studio.html 20–26, 31–45 |
| 3 | **Mouse** · Play packing to the end. Step back once and forward once. Try stepping past both ends. | The counter follows the visible placements and stays in range. Order is jeans → towel → sweatshirt → socks → camera → cotton shirt → bottle → striped shirt → wash bag. Back removes only the wash bag. Forward restores it once. | studio.html 48–53 · solver.js 185–190 |
| 4 | **Keyboard** · Tab to the canvas. Use arrows and +/−. Tab to Fabric and press Right once. Activate Next item with Enter and Previous item with Space. | Focus stays visible and can leave the canvas. Canvas keys orbit and zoom. Fabric moves from 20% to 21% without rotating the bag. Playback advances and reverses once. | studio.html 20, 42–43, 49–53 |
| 5 | **Keyboard** · From the list, open the Cotton T-shirt fold viewer. Select and apply Flat fold, Roll, then Compact fold, reopening as needed. If modal, press Escape after reopening. | The viewer, selection and packed shirt agree after each change. All nine still fit. Form dimensions and plan peaks match the table below. Escape returns focus to the opener. | studio.html 20, 60–64 · solver.js 4, 18–29, 170–192 |
| 6 | **Phone** · In portrait, tap the cotton shirt in the list, open its fold view and select Roll. Rotate to landscape and back. Close the viewer and tap Zoom in, Zoom out and Reset view. | No hover is required. Roll stays selected, the preview remains visible, and the close and camera controls remain reachable without clipping. | studio.html 6, 20, 31–36, 45, 60–64 · solver.js 4 |
| 7 | **Phone** · Keep only the cotton shirt. Clear its lock and set the opening to 21 × 8 cm. Lock Flat fold, then clear the lock again. | Automatic Roll fits exactly at 184 g, centered at x = 14.5, z = 11.5 cm. Locked Flat fold yields zero packed and the shirt missing. No old shirt remains in the scene or playback. Unlocking restores one roll. | studio.html 16, 49–53, 60–62 · solver.js 22–31, 167–192 |
| 8 | **Phone** · Restore the 50 × 31 cm opening. Select only Camera and Striped T-shirt. Inspect the striped shirt, then remove it. | The viewer switches to the striped shirt with three trials and Flat fold selected. Both items total 1,087 g. Camera alone gives 925 g, `main=null` and one plan. No shirt controls or preview remain active. | studio.html 60–64 · solver.js 7, 9, 170–192 |

### Check 5 reference

| Cotton T-shirt form | Catalog size in cm | Packed footprint in cm | Whole plan peak |
|---|---|---|---|
| Flat fold | 23 × 17 × 4 | 23 × 17 | 19 cm |
| Roll | 21 × 8 × 8 | 21 × 8 | 16 cm |
| Compact fold | 15 × 13 × 7 | 13 × 15 | 18 cm |

Compact fold turns 90° on the base. Compare the form and height before flagging swapped width and depth. See `solver.js:4,18–20`.

## Two accessibility improvements

1. **Name the dialog.** Add a visible heading with `id="dialog-title"` inside `#modal` and update its text before each opening. The template references that ID without defining it. Verify that opening the viewer announces the current item and purpose. See `studio.html:62`.
2. **Expose bag visibility.** Give the shell button a stable name such as “Show bag” and set `aria-pressed` to match whether the shell is enabled. Keep it synchronized on every toggle. Verify that the announced state changes while the name stays fixed. See `studio.html:40–43`.
