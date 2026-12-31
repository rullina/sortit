# Sortit | Catalog validation follow-up
27 December 2026 · Desk 02 · Independent CPU replay

**The isolated fix removed 40 unsupported completion labels.** Both the forced text path and the ordinary render entry now reject the ten malformed catalogs before showing the item heading, enabling Find, publishing a location or starting a renderer. All valid examples kept their original results.

| Six observations per path | Loads per version | Guarded 92d3a2a | Catalog bd856bc |
|---|---:|---|---|
| Unchanged fixture | 12 | 12 valid | 12 identical |
| Ten catalog or asset faults | 120 | 120 locations, 40 completions, 60 renderer starts | 120 unknown, no actions or renderer |
| Two prior negative controls | 24 | Unknown status with G01 heading | Unknown status without heading |

The new host rejected all 144 invalid loads. The valid controls include four legitimate “Both checked” responses across the two paths. All six projections, position and color buffers, five fixed camera matrices and 120 route matrices matched. The independent checker and author ran separately. The shared v1 example check and all 12 Node source tests passed.

## Why the old host accepted a missing item

The guarded host at 92d3a2a accepted a script even when the object it described was missing. Removing head from items left the return trip “Both checked” at observation 6. Find still showed the front pocket. The event list and checklist agreed with each other but contradicted the served inventory.

The independent 09V reproduction used a copy of the fixed v1 fixture. Only a local fetch stub supplied the altered examples. Neither a replay URL nor Find lets a user edit the catalog. No real inventory, saved trip or original fixture changed.

## Controls

The original 09V script produced 78 rows. The follow-up used both the forced text path and the ordinary render entry. It tested all six observations on the unchanged input, ten catalog mutations and two negative controls. Each version therefore has 156 loads across the two paths. The ten mutations were a missing head, a conflicting duplicate head, a missing shelf, a wrong asset owner, a missing depth, zero dimensions, a shelf cycle, a shelf under the bag, a duplicate cabinet and a missing stand link. The other controls used a false synthetic flag and a return event naming the wrong item.

These checks ran in Node with stub fetch and DOM. The ordinary path used a stand-in Three adapter and graphics context to inspect calls, camera inputs and geometry. The checks cannot establish displayed pixels, layout, GPU recovery, performance or product behavior.

## Scope and decision

Validate the decoded fixture before publishing the item name, a location, a confirmation or Find. Require unique IDs for the two items and five places, their expected homes and parents, the head-to-stand relationship, the visual proxy and its pinned dimensions. Keep the prior independent checks of required IDs, outbound snapshot, events and trip checks.

This deliberately limits the demonstration to the synthetic scene. A valid catalog with additional household items or differently sized equipment needs a different contract. Reopen the result if any broken relationship produces a label or starts a renderer, or if any valid observation changes state, geometry or camera input. A browser check would be a separate step before adopting any interface change.

## Evidence for HQ, 09V, 10G and 11R

The local branch astra/02/05-catalog at bd856bc06f2ccde6629196c83ad40a8cfb9679b4 derives from b02ad84 and carries the lab from 92d3a2a with five changed files. The product, renderer adapters, server and recovery logic are unchanged. The original 92 browser cases belong only to 92d3a2a. Their raw result and three existing archives retained their SHA-256 values.

The separate Catalog-evidence.zip contains the 09V reference script and input results, the reproduced failure, author tests, independent before and after traces, boundary review, a source snapshot and the patch relative to 92d3a2a. Start with 02/catalog/replay/bd856bc06f2c.log and compare 92d3a2aa9569.log. Another reviewer tested 32 additional inputs at observations 2 and 6 against each build. The candidate rejected all 16 invalid identity, relationship, trip and size variants at both observations. Reordering the catalogs and changing or omitting unused labels preserved the valid outputs. Unrelated packing, care and alias errors remain outside this check.

For a read-only check after extraction, run node 02/catalog/replay/verify.mjs from the archive root. This needs only Node. It verified the 312 saved rows, all 12 valid snapshot sequences and 48 camera submissions. The 144 candidate negatives share one invalid trace.

To reproduce locally, use a fresh copy of the evidence tree so scripts can save their reports without replacing the originals. The harness reads the existing pinned Git worktrees. It uses Node 24.24.0 and no browser. From the extracted root run the following in PowerShell.

~~~powershell
Set-Location 02/catalog/replay
node --experimental-vm-modules replay.mjs old
node --experimental-vm-modules replay.mjs bd856bc06f2ccde6629196c83ad40a8cfb9679b4
~~~
