# Transport comparison

Use the result to compare packing layouts. This screen has no measured material constants, camera damage limits or safety ratings. It never overrides handoff, restraint, wrap, orientation, clearance, weight, rolling-path or support checks.

## Selection

The packing search keeps up to 24 distinct finalists per primary shirt fold in legacy priority order, up to 72 total. Manual fold locks restrict eligibility. Recheck each finalist at its actual position under the centered opening. Require the same packed count and camera inclusion. For a partial bag, compare only layouts with the same omitted items as the preferred feasible set.

Evaluate six faces in two scenarios, pressing and dropping. Track the camera when packed. Otherwise track the most stressed rigid item for each test, or the most stressed textile for a soft-only load. Select the minimum worst test score. Keep the previous protection margin and packing objective as tiebreakers. Compare up to three distinct worst scores, then use different test profiles and finally geometric variants to fill ties. This is the first pass. [Pile ranking](INTEGRATION.md) reorders the shortlist before recommending a layout. The search is bounded and does not prove global optimality.

## Mechanics and units

Dimensions are in centimetres, item masses in grams. Front is positive z. Split each projection at every item boundary. Every resulting rectangular cell has a stack of intersected boxes and a known projected area. The camera's outer envelope includes the single sweatshirt wrap, counted once. Its assumed 2 cm per side contributes to the available textile depth.

- **Press.** Start with a level platen, an opposite rigid support and 20 kg by default. Empty lengths in each column close without resistance. Assume 0.3 cm of yielding lining and add all soft thicknesses in series. With total yielding thickness T, extra closure x produces pressure 3.6 x / (0.78 T − x) kPa. Bisect the common stroke until total cell force matches 9.81 N/kg. An unloaded column carries zero. Each item in a loaded series stack transmits the same cell force. Sum forces over parallel cells only. The same settled stacks share a platen solution.
- **Drop.** Default height is 60 cm. Use each item's free-fall energy mgh in joules and distribute it uniformly across its projected area. Towards the landing face, count textile thickness only up to the first hard neighbor or wall. Use 0.3 cm of lining plus 45% of this padding as the stopping travel. For the textile itself include half its own thickness in the padding. Divide each cell's energy by its travel in metres and sum to estimate mean stopping force. Empty space is reported separately and provides no cushioning.
- **Score.** Mean pressure is 10 times force in newtons divided by projected area in square centimetres. Multiply by a heuristic hard-contact factor. Start at one, then for each cell facing a rigid neighbor add its area fraction divided by one plus its padding depth in centimetres. The result is a relative index, not a peak stress, failure probability or damage threshold. Equal scores can represent the same limiting face across different layouts.

Before computing force or energy, [settle the contents](tumble.md) toward the support. Item slides and conservative 90° turns can change neighbors. A secured camera stays in place. Opposite press directions can give different results after settling. The model omits continuous rotation, shear, friction, component clearances, rebound, edge and corner impacts. It cannot establish that a particular camera survives. The dedicated compression demonstration separately illustrates lid deflection. No physical validation was performed.

Cache finalist geometry and contact projections for the last two configurations. Changing only mass on the platen or drop height reuses geometry and recomputes the scores. Check equivalent output with `node speed.test.cjs`.

Run `node transport.test.cjs` for analytical fixtures and ranked layouts. Run `node guard.test.cjs` for the original packing constraints.
