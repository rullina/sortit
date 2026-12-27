# Packing integration and research record

## Which model answers which question?

Open the planner, select the tests tab and choose a turn beneath a layout. **Replay pile** opens its most exposed turn. The adjacent lab receives only synthetic catalog IDs, dimensions, mass, initial poses and rotation through a local URL fragment. Treat any changed measurements as local input. The lab also offers a loose kit, a single-shirt control and a restrained camera.

The twelve load diagrams still use the fast envelope model in transport.js. They explain compression and impact for each face. The separate particle replay explains how garments open and what lands together. Its settled positions now affect the recommendation. No simulated result confirms that an item was packed or that equipment will survive.

## Decision rule

1. Keep packing constraints, camera policy, selected items, fold locks and six-face checks. The base solver compares up to 72 layouts and retains up to three alternatives with varied stress profiles. The browser uses rankedPlan. In Node, import planWithPile from ranking.js. The synchronous plan function remains the baseline for the first pass.
2. Simulate each shortlisted layout from its own packed state, clockwise and counterclockwise through 90° and 180°. Use 1.2 s turns and a nominal grip of 0.55. End each run at 3.3 s. The same solver produces both the replay and the frame used in scoring. Reject a comparison with nonfinite positions or penetration above 0.001 cm. If a worker or any candidate fails, the browser labels the fallback and retains the six-face ordering without mixing scores.
3. On the gravity-facing side of the wrapped case, sample a 1 cm grid. Without a camera, sample exposed rigid particle columns. Trace toward the supporting wall. Compute B, the fraction with no intervening textile, and H, the fraction where the nearest support is rigid with less than 0.5 cm gap. With no rigid targets both fractions are zero. D is the mass-weighted distance from initial to final item centres, excluding restraints, divided by the bag diagonal.
4. Give each turn an exposure proxy E = 0.40 B + 0.35 H + 0.25 D. Rank by the worst baseline load index multiplied by 1 + 0.35 max(E) + 0.15 mean(E). Lower is better. Ties retain baseline order. The selected original packing positions, fold choices, mass and height are checked again. The particle cloud is never returned as a loading instruction.

Weights, grip, compliance and sampling are illustrative. These results cannot predict damage, arbitrary six-axis tumbling or an optimum outside the shortlist. The model does not integrate a suitcase impact and continuous garment motion in one physical solve. Browser builds embed the exact two sample comparisons. Custom geometry uses workers and a bounded cache keyed by the dimensions and each placement. Changing only external load or drop height recalculates the baseline and reuses matching gravity poses.

## Recovered findings

| Earlier work | Decision carried forward |
|---|---|
| Geometry audits | Check centered entries, identity, fold locks, top-only metadata and support independently of scoring. A failed search can miss a feasible placement. Keep counterexamples separate from safety policy. |
| Fold study | Small opening changes can reverse a preferred fold. [The paired measurement sheet](notes/T-shirt-fit.html) preserves a historical single-shirt experiment. Compare folded and rolled closures on the same bag, alternate order, release each fold for 30 s and record actual closure separately. No measured trials were supplied. |
| Access and printed guide | Keep loading sequence and clearance visible. Do not reuse the old nine-item handoff guide with the current camera policy. Check access and the route of a loose bottle separately. |
| Viewer accessibility | Name dialogs and expose shell visibility as a toggle. Preserve manual stepping and reduced-motion playback. |
| Case, clothing and external load studies | Retain [camera handling](notes/Camera%20research.md), [case response](notes/Case%20compression.md) and [textile response](notes/Textile%20compression.md). Replace assumptions only after measuring dummy tests. |
| Arrival and portable lists | Keep [arrival order](notes/arrival.md) separate from density. Manifest tests preserve IDs and nesting. A layout preview cannot provide departure or return evidence. |
| Independent release control | [The fixture](../pile/control.md) detects a standing slab, a rigid fall, collapse to a strip, floating material and intermediate boundary failures. [Current results](../pile/checklist.md) include live solver runs. |

Run node ranking.test.cjs for the final-frame comparison, ordering, constraints and invalid-input checks. Run node ../pile/build.cjs and node make.cjs to rebuild both offline entries.
