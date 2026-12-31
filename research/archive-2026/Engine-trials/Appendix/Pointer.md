# Which pointer owns the drag?

**Only the pointer that began an edit may move or finish it.** In a synthetic replay, a second pointer's release ended the original cabinet and camera-rig drags 15 cm early. A small host filter and Babylon's native drag observer both rejected the unrelated input.

[Comparison](index.html) · [All 15 traces](data/pointer.csv) · [Source handlers, lines 300–311](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/scene/viewer.js#L300-L311)

## Reproduce the witness

Use an empty synthetic room. Run the cabinet and camera rig separately. Use two synthetic touch pointer IDs, A = 11 and B = 22. X is a floor coordinate in centimetres. Reset before each route.

1. Press A on the target at 0 cm. Move A to 3 cm. The 5 cm grid gives 5 cm.
2. Run one of three routes. For the control, inject nothing. For a foreign release, deliver B's pointerup at 0 cm outside the canvas to the window. For a foreign move, deliver B's pointermove over the canvas at 40 cm. B never owns the drag. Its initial press is outside this replay.
3. Move A to 20 cm and release A. Record each intermediate position and which event ended the drag. The expected position is 5 cm throughout the foreign event and 20 cm after A finishes.

| Implementation | Control, final | B releases, final | B moves, transient → final |
|---|---:|---:|---:|
| Original cabinet | 20 | 5 | 40 → 20 |
| Original rig | 20 | 5 | 40 → 20 |
| Guarded cabinet | 20 | 20 | 5 → 20 |
| Guarded rig | 20 | 20 | 5 → 20 |
| Babylon generic drag | 20 | 20 | 5 → 20 |

The original cabinet callback reported 5 cm after B released. It never reported 20 cm. A final-position assertion alone misses B's temporary 40 cm displacement. No Save or persisted move was tested.

## What changed

The control wrapped the original listeners and ignored other pointer IDs while a drag existed. It cleared ownership when the accepted gesture finished. The Babylon 9.40.0 comparison used a generic box, a floor plane, primary button, manual movement and the same grid. The application still has to provide its obstacle, room, collision, cancellation and save rules.

The [original revision](https://github.com/rullina/sortit/tree/b02ad84e156ed08c2378ecfe03654754c925d2fa) and offline rehearsal 814d21da03540d65eb44ef5daa3eefd5fd6186b4 share viewer blob ac90b6b70f21ab11791767225a060a4b9029af85. The 15 traces cover unchanged original handlers, a simulated host filter and the Babylon observer. They do not represent a browser replay of the offline file.

## Separate check of a guarded candidate

The [12 additional traces](data/guard.csv) repeat the same two objects and three routes on each of two revisions. They are separate from the original 15. The test executed each revision’s room listeners in a CPU harness. It did not open either application.

| Revision | Cabinet and rig |
|---|---|
| 814d21da03540d65eb44ef5daa3eefd5fd6186b4, viewer lines 300–311 | The control ended at 20 cm. B’s release ended the drag at 5 cm. B’s movement temporarily set X to 40 cm and reached the rig callback. |
| 6738984a4d16bbbf5c787a33882fb738e4a9221f, viewer lines 372–438 | The guarded candidate ignored B’s movement and release. All six routes ended at 20 cm on A. |

The candidate’s cabinet handler requested and released capture through a stub. The rig did not. The simulation cannot establish which browser events reach either listener. Retest both objects on the combined revision before relying on these protections.

## Required before adoption

Repeat through actual browser input. Check foreign release, movement and cancellation. Then check owner cancellation, capture loss, window blur, graphics loss, disposal, a second clean drag, and Save versus Cancel after recovery. Cancel must leave the event history intact. Save must persist exactly one intended change after reload. Reject a stale callback, a duplicate event or a change in another item.

The CPU test used Three 0.160.1 floor rays, simulated hit identity and callbacks, and Babylon NullEngine. It bypassed browser capture, device routing, rendering and storage. It establishes a handler failure mode. It cannot estimate how often users encounter it.