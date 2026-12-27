# W07 · Loose garments under gravity

Owner boundary: packing/pile only. Treat the existing planner poses as read-only fixtures. Use synthetic inputs. No inventory writes or changes to the transport ranking.

## Acceptance

- Release a folded shirt resting on its narrow edge with a small initial lean. Its centre must descend and its long axis must leave vertical.
- Start the same bag from opposite turn directions. Compare the resulting arrangements, observe free motion after the turn stops and verify containment.
- Repeat with a wrapped camera. Preserve the restraint and report overlaps. Do not interpret contact as a damage prediction.
- Keep replay deterministic. Run the shared v1 fixture check and record reproduction steps, measured errors and limits here.
