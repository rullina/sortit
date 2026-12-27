# Packing research handoff

Start in [the interactive report](report.html). Open the planner with #roll for an inversion. Run the [offline checks](README.md) before and after changes. The three bag shapes in the parent directory use another solver. Their positions and scores are independent.

## Current decision

Rebuild contacts after each change of orientation. The 54 × 34 × 24 cm handoff fixture compares 72 layouts across six press directions and six drops. At 60 cm onto the top, all eight items move, the wash bag tips once and the longest cumulative path is 39 cm. Replaying another test starts from the original layout. Camera carry requires a secured, wrapped case. The handoff layout excludes it. A demonstration cannot predict damage.

## Open experiments

1. **W07-A · Reorientation.** Begin with tumble.js and tumble.test.cjs. Replay the same loosely packed synthetic bag along left-first and right-first paths. Record changed neighbors and worst scores. Check swept clearance, stable item IDs, fixed restraints, no overlaps, and repeatable results for each path. Keep the current deterministic path as the control. Compare with video of inert substitutes before introducing friction coefficients.
2. **W07-B · Compression.** Follow the [case](notes/Case%20compression.md) and [textile](notes/Textile%20compression.md) protocols with a dummy. Measure local lid intrusion separately from total compression for a wheel and a broad plate. Preserve raw readings, setup, units and uncertainty. Withhold a trial to test the fitted response. Do not infer survivability from a color or a score.
3. **W07-C · Response time.** Start with speed.test.cjs. Log input-to-first-painted-frame p50 and p95 for a scrub, load change and inventory edit. Compare each cached answer to a fresh solve. Move cold planning off the main thread if it blocks interaction. Test stale response rejection during rapid input.
4. **W04 / W06 · Round trip.** Use the [shared fixture](../../contracts/v1/room-trip.json) and manifest/test.mjs. Connect one item to a room selection, departure and return. Verify that departure evidence never satisfies return and that missing objects stay visible after reload. Keep preview clicks separate from inventory events.

The report bookmark is local to its browser when storage is available. It selects a reading path only. No background job or inventory update follows. Track cross-team dependencies in [workstreams](../../docs/WORKSTREAMS.md).
