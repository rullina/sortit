# W07 · Loose garments under gravity

Open [the offline lab](index.html) in a downloaded checkout. Try **Loose kit → Release** to see the folded shirt fall without turning the bag. Compare **First fall**, **Mid-turn** and **End** during a 90° turn. Switch on **Particles** to examine collision geometry. Change turn duration and surface grip to recalculate the trajectory.

[Reproduction, test results and limits](checklist.md) · [Independent acceptance fixture](control.md)

Owner boundary: packing/pile only. Treat the existing planner poses as read-only fixtures. Use synthetic inputs. The planner runs this solver on shortlisted placements. [Ranking assumptions and checks](../transport/INTEGRATION.md) describe the interface. No inventory writes.

## Acceptance

- Release a folded shirt resting on its narrow edge with a small initial lean. Its centre must descend and its long axis must leave vertical.
- Start the same bag from opposite turn directions. Compare the resulting arrangements, observe free motion after the turn stops and verify containment.
- Repeat with a wrapped camera. Preserve the restraint and report overlaps. Do not interpret contact as a damage prediction.
- Keep replay deterministic. Run the shared v1 fixture check and record reproduction steps, measured errors and limits here.
