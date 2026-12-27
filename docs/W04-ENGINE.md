# W04 · 3D engine and interaction

**Decision open.** The owner will choose the browser engine in a separate development chat. Three.js powers the research demo only. Blender is the preferred authoring tool. The browser runtime, rendering API and UI integration remain open.

Read [owner requirements](REQUIREMENTS.md), [work boundaries](WORKSTREAMS.md) and the [synthetic room and trip](../contracts/v1/room-trip.json). Work in Russian with the owner. Keep project records in concise English. Desktop browsers only. While PR #1 is open, read these files on its head branch if absent on main.

Find the methods in `rullina/kvartal01` under `.agents/skills/{fundament,research,ai-optimized-english}/SKILL.md`. Use those methods in Sortit. Keep repository workflows separate.

## W04-01 · Choose with the owner

1. Use Foundation and Research. Establish which constraints can change the choice, including target computer and browser, visual priorities and editing needs. Ask one material question at a time. Mark missing details unknown.
2. Shortlist two or three credible options. Three.js, Babylon.js and PlayCanvas Engine are starting points. Consider alternatives on evidence. Distinguish engine features, editor or hosting requirements, optional UI bindings and rendering backends. Check current official docs, licenses and browser support. Link evidence.
3. Compare the same room workflow below. Cover visual fidelity, input and camera control, Blender import and re-export, object picking, transparent surfaces, cable paths, browser UI, load time, memory, maintainability and cost of changing engines. Explain what each option requires us to build.
4. Give the owner a recommendation, the strongest reason to reject it and a cheap test that could reverse it. If a tie depends on a measurement, propose one isolated comparison. Use the same assets, camera path, resolution and quality settings. Report hardware, browser, GPU acceleration, time to interaction and median and p95 frame times. Label unmeasured claims. An offline Blender render cannot establish browser performance.
5. Stop for the owner's engine choice before product implementation. Record the choice, rationale, alternatives and revisit conditions in `scene/DECISION.md` once confirmed.

## W04-02 · First playable room after selection

Own `scene/` and its local tests. Check active branches first. Keep `study/` intact. Use synthetic assets. Start with a cabinet, numbered shelf, bag and detachable head. A proxy can exercise picking while W05 prepares a scale-checked Blender asset.

- Fly from an overhead view to the shelf. Support pan, orbit, zoom, free movement and return to overview. Select the head by ID from the scene or a mock search result.
- Replay obs1 → obs2. Move focus from shelf 03 to cabinet 01. Hide the precise item marker when only the cabinet is known. Never invent a shelf or point.
- At obs4 reveal the front pocket through the translucent bag. At obs5 retain the last known location and show the pending return check supplied by W06. A camera action cannot confirm a return.
- Move furniture in a draft and cancel it. Actual inventory stays unchanged. Verify the W01 fallback can still display a location if 3D fails.

Return a runnable desktop demo, repeatable checks, matching overview and close-up captures, known limitations and next integration steps. Follow up with detailed materials, lighting variants, cable routing and stepwise packing.

## Interfaces

W01 hosts the viewport and exchanges selection IDs. W02 supplies location evidence. W05 supplies visual assets, units and pivots. W06 supplies trip status. W07 supplies placements and order. W08 supplies cable endpoints and routes. Keep engine-specific objects inside W04. Use local examples for missing providers and coordinate shared changes through integration.
