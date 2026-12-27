# W08 · Shake and tilt

Open [Shake](index.html#shake) to compare hand carry, a car ride and a baggage toss. Each has light, normal and hard settings. Presets restart from the packed layout. Replay repeats the saved frames. **Shake again** changes the seed and starts from the previous end pose. The three synthetic patterns illustrate handling and do not enter the planner score.

Left drag orbits the view. The wheel zooms. Middle drag or Shift + left drag turns the bag under gravity. On touchscreens, enable **Tilt bag** and drag. Disable it to orbit again. Horizontal movement rolls the bag and vertical movement pitches it relative to the view. Release to let loose contents settle. The timeline retains the latest 3.3 s of manual motion. Select **Shake** after tilting to carry that orientation and pile forward. **Reset view** changes only the camera.

The 100 Hz solver transforms both Verlet samples through world space for every change of the bag frame. Starting a manual tilt or chaining a shake preserves local positions and restarts velocities at zero. The camera case remains restrained. No claim of calibrated airport or vehicle forces.

Run `node shake.test.cjs` to compare live and batch simulations across three kits and three patterns. Check repeatability, continuation, contact residuals and a sideways start.

## Loose garments under gravity

Open [the offline lab](index.html) in a downloaded checkout. Try **Loose kit → Release** to see the folded shirt fall without turning the bag. Compare **First fall**, **Mid-turn** and **End** during a 90° turn. Switch on **Particles** to examine collision geometry. Change turn duration and surface grip to recalculate the trajectory.

[Reproduction, test results and limits](checklist.md) · [Independent acceptance fixture](control.md)

Owner boundary: packing/pile only. Treat the existing planner poses as read-only fixtures. Use synthetic inputs. The planner runs this solver on shortlisted placements. [Ranking assumptions and checks](../transport/INTEGRATION.md) describe the interface. No inventory writes.

## Acceptance

- Release a folded shirt resting on its narrow edge with a small initial lean. Its centre must descend and its long axis must leave vertical.
- Start the same bag from opposite turn directions. Compare the resulting arrangements, observe free motion after the turn stops and verify containment.
- Repeat with a wrapped camera. Preserve the restraint and report overlaps. Do not interpret contact as a damage prediction.
- Keep replay deterministic. Run the shared v1 fixture check and record reproduction steps, measured errors and limits here.
