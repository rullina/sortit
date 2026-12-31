# Sortit · Should both viewers move to Babylon?

**Keep Three.js 0.160.1 for now. Harden draft recovery and bag comparison before a full port.** Babylon 9.40.0 deserves a focused editing and recovery trial. The CEO retains the engine decision. Evidence from 27 December 2026, PR 7 at `b02ad84`.

## What the tests changed

| What we found | What to do first |
|---|---|
| With a 20 cm move retained in panel state, a replacement viewer returned no moves to Save. [Replaying the draft recovered it](evidence/Draft.json). | Keep one draft outside the renderer. Restore it before enabling Save, recompute collisions and verify Cancel. |
| When the bag renderer failed to initialize, the [comparison called the solver zero times](evidence/BagFailure.json). A clean start called it once. | Let comparison load the catalog and solver without creating a 3D canvas. Give graphics a separate retry. |
| At 121 displayed items, [the room merged draw geometry](evidence/Boundary.json) but still picked the head. A hidden Babylon proxy needed an explicit filter. Checking identity alone also selected a disabled proxy. | Keep stable placement IDs, active-state checks and hit priority separate from drawing. |

The first two tests ran isolated application functions with simulated failures. They establish how those paths behave under the stated conditions. No browser incident or lost record was observed.

## What a switch buys

Babylon supplies camera controls, ray queries, editing helpers and recoverable graphics resources. The potential saving comes from retiring custom interaction and recovery code. The [source inventory](evidence/Source.html) identifies six directly coupled files, 37 room API keys and 18 bag keys. The live bag uses eight. Porting the room alone keeps Three for the bag. A new [bag-side worker or loader](evidence/Distribution.md) would also need an explicit packaging change. Both still need accurate selection, lighting, draft rules, cloth geometry, separate cameras and a usable flat fallback.

The offline CPU check passed eight queries per engine, including transparent and opaque hits, distinct instances and rebuilding one scene while another remained usable. It did not draw pixels or restore a graphics device. The [64 earlier browser runs](../Matched-64.csv) tied at 13.3 ms median and 13.5 ms p95 on a simplified scene. They used Babylon **7.54.3**. The [current Three files](evidence/Footprint.json) occupy 743,192 bytes. Full Babylon 9.40.0 with notices plus the Three core and license for the bag would occupy 9,799,147 bytes even after pruning old room addons. This excludes application code. A trimmed Babylon build remains unmeasured.

**Run two distinct checks.** Interrupt a cabinet edit in Arrange, then restore and save or cancel. In Trips, keep the apartment and bag live and interrupt only one canvas. [Arrange replaces Trips](evidence/Source.html#web-app-js-116). Also verify that loading Babylon preserves an existing [storage sentinel](evidence/Storage.json).

## Reopen the decision under either condition

1. **Reliability.** After the host fixes, Three still reproducibly loses a draft or blocks comparison when one canvas fails, and Babylon preserves both workflows under the same fault. Require correct shelf and pocket picks, unchanged trip checks, keyboard fallback, offline operation and equivalent visuals.
2. **Maintenance.** A two-viewer Babylon prototype passes those gates and demonstrates removal of a complete custom editing or recovery path. Count the new adapters, build steps, tests and asset dependencies. Require a smaller maintained implementation with no worse first accepted input or frame tail.

[Source ledger and detailed checks](evidence/Ledger.md) · [Replay instructions](evidence/Reproduce.md) · [Archive checksum](evidence/Archive.json)

