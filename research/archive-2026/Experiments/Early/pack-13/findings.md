# Roll or fold? One-shirt fit test

[Offline checklist](T-shirt-fit.html) · One-page print copy

Use three paired trials as a small repeatability check. One dry shirt, one operator, one empty undivided soft bag. No physical measurements were available. The example is synthetic. Neither form has an established advantage.

## Checklist

- [ ] Fully unzip the bag on a level table. Use the same external supports if needed. Record inside base width × depth and minimum lining-to-zip height to the nearest 0.5 cm. At a fixed card width, find the largest depth that clears the centered opening vertically without stretching it. Record both spans together.
- [ ] Start face down with sleeves and sides folded to one marked width. Fold in thirds from the hem or turn up 2 cm and roll to the collar without pulling. Release for 30 seconds. Measure maximum width, depth and height without pressing. Keep the roll axis along the width.
- [ ] Fold first in pairs 1 and 3, roll first in pair 2. Unfold and reset before each try. Use one bag reading per pair, remeasuring between pairs. If the bag cannot return to that setup, restart the pair and note why. Try straight insertion and a quarter turn. Record entry failure, zipper failure or full closure without force.
- [ ] Open the checklist, select **Start blank**, enter dimensions in cm separated by spaces and select the two actual outcomes per row. Print before closing. Recheck mismatches and note the contact point. Keep the original result and log any retry separately.

## Empirical uncertainty

Give each complete row weight 1/n. Replay the whole row so the bag, opening and two shapes stay paired. Report predicted fits per form, actual closures separately and the number of disagreements. Compare only the same completed rows. One pair changes a three-pair share by 1/3. These counts describe the tested setups only. They give no material constants, future odds or guarantee.

**Invented example in cm.** Bag 25 × 19 × 9.5, opening 23 × 17, fold 23 × 17 × 4, roll 21 × 8 × 8. Both fit at equality. In pair 2 reduce opening depth to 16.5 and only the roll fits. In pair 3 restore the opening and raise roll height to 8.5 and only the fold fits. Each scores 2/3 with one exclusive success each. Actual outcomes remain blank.

## Prototype verification

- The HTML embeds an unchanged copy of [solver.js](../../../../../packing/transport/solver.js). Each row temporarily replaces only the two tee dimension triples in memory and restores them after calling `plan` with `active: ['tee']`, `first: 'tee'`, default mass limit and the row's bag fields. Score `trials[0]` and `trials[1]` by empty `miss`. A valid partial plan can omit the shirt. Ignore the compact fold and overall winner.
- The solver caps each base axis at the corresponding opening span, allows a quarter turn and reserves 1.5 cm vertically. The roll cannot support other items. This test excludes stacking, loaded deformation and other contents. [studio.html](../../../../../packing/transport/studio.html) is a template. Fabric changes opacity. No Studio custom-input workflow is assumed.
- Independent review checked measurement pairing, the solver boundaries and separate closure evidence. Offline Chrome verified the example, invalid input, incomplete observations, a simulated disagreement, rotation and resets. Example and blank prints each fit one A4 page. No physical trials or source edits.
