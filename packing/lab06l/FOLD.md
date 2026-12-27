# 06.8 · Compare measured garment exteriors

Isolated synthetic study at `astra/06l/09-fold`. Only `packing/lab06l` changes. No product input, storage, trip callbacks, saved state, network or garment advice.

## Run offline

From this directory, with Node 24.24.0, run each command separately. Use an unused output path for the last command. Open the resulting file locally with JavaScript enabled. The HTML contains the actual Shelf solver and core, the controls, diagrams and sample data.

```powershell
python -B ../../contracts/v1/check.py
node smoke.cjs
node verify-fold.cjs
node proof.cjs fold.html
```

The source template requires the build step. Tests use an in-memory DOM substitute. They do not verify browser appearance, focus, hardware or real users.

## Walkthrough

The fixed 440 × 320 × 110 mm bag has a centered 420 × 300 mm opening and 1800 g available after tare. Proposed placements use whole mm in width, depth, height order. The 175 g tee and 225 g case containing a 650 g lens accompany the 420 g parka. Both clothing items require unobstructed retrieval. Case and lens already have declared protection. The protected case exterior stays fixed. The case carries the lens once. The seat of the lens inside the case is outside this model.

| Action for parka | Synthetic exterior, mm | Expected result |
|---|---|---|
| Original | 500 × 290 × 95 | Too wide, 1050 g proposed |
| Folded, the starting view | 235 × 180 × 111 | 1 mm too tall, 1050 g proposed |
| Compressed | 240 × 180 × 86 | Candidate, three floor placements plus nested lens, 1470 g |
| Plan as unknown | None | Unresolved, 1050 g proposed. Retain readings for explicit reselection |
| Clear reading in compressed mode | None | Unresolved until a valid reading or a different state is chosen |

Repeat with the tee selector. Selecting a form chooses its recorded exterior. Editing a side retires that form's old reading immediately, even if the editor is then abandoned. Use three whole numbers from 1 to 2000 mm and confirm the actual exterior to apply a replacement. Entering missing, invalid or unconfirmed values clears that reading. Load synthetic reading restores only the selected example. Reset or reload restores the complete original demonstration. No physical measurement was taken.

## Reading sources

Each shape, the editor and each plan row show their own source. **Synthetic** means the bundled example. **Entered · unverified** means a manual replacement, even when identical to the sample. Applying an untouched synthetic example keeps its source. Editing immediately retires the prior value and source. **No reading** in a plan row means no active measurement. Choosing unknown keeps stored readings and their labels for explicit reuse. Clear removes the selected reading. Load synthetic reading and Reset restore example provenance.

The optional `book(input,{synthetic:true})` marks bundled originals. Other originals are supplied and unverified. `record` defaults to an entered value. Its optional fifth argument `'synthetic'` identifies example data. `read(id).origin` is a per-form copy. These labels describe input history only and never enter the solver.

## Boundary

- [PR7](https://github.com/rullina/sortit/tree/b02ad84e156ed08c2378ecfe03654754c925d2fa/packing) uses sample minimum shares in things.js:67–86,127 and searches pressure in solver.js:161. The separate 06 candidate 5a57061 reports replayed volume reduction in web/bag-measure-fold.js and checks one protected exterior in web/bag-measure.js. Neither supplies three independent readings. Keep 02R e7a3504 cloth simulation separate.
- Local trial core 254fa3ae03965cdd7be2546b432f87dce3284f33 and Shelf 50009927ca72d2c9351f41f44ead473c48ff26ac are unchanged. Solver budget 50 ms, seed 7. Check elapsed time around solve separately from geometry. Timeout is inconclusive. Shelf can miss feasible plans. Fixed orientation in the illustration. The generic book preserves supplied turn, first, protection, nesting and mass constraints.
- `book(input)` snapshots a trial manifest. Mark editable items with both `garment:true` and `soft:true`. Fragile, protected, rigid, nested and containing items cannot be reshaped. Only use protected dimensions for declared protected items. `record(id,form,triple,true)` selects an independently measured folded or compressed exterior. `record(id,form,null,false)` removes it. `select(id,'unknown')` retains readings and projects null size. `select(id,'original')` restores the source or unknown. `read(id)` and `project()` return copies. `preview()` returns the projected load, Shelf result and solver elapsed time.
- Same wrapping and measured mass assumed throughout. If either changes, remeasure and rebuild the manifest. No inferred shrink, pressure, compression persistence, support strength, clearance allowance, closure or safety. A 1 mm excess already blocks this folded example. A stale or optimistic compressed measurement could reverse the apparent outcome. Check clearance by hand even at exact equality.
- Withdraw this study on a false candidate, stale reading, lost ID, changed mass, protected-item transformation or persistent write. Retain the separate existing estimates and protected-case check pending independent review. No integration.
