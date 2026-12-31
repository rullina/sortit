# 04R preserved the cabinet move through graphics loss

**Advance this correction to integration testing.** All seven candidate cases passed. The production build and other candidate branches still need their own checks. No product changes were made by the independent reviewer.

- Candidate **04R** `d4c3848e26b17c5627be468063aaf58fd6504935`
- Original **PR7** `b02ad84e156ed08c2378ecfe03654754c925d2fa`

## Results

| Test | PR7 | 04R |
|---|---|---|
| Healthy Save and Cancel | Both passed | Both passed |
| Save after loss | Success message, empty move persisted | Correct move and selected variant persisted |
| Cancel after loss | Edit already missing before click | Edit intact until Cancel. No records added |
| Healthy Escape | Passed | Passed |
| Escape during loss | Null viewer error, editor remained open | Exited, then a fresh edit and reset worked |
| Forced flat startup | Passed | Passed |

Ten new Chrome cases produced nine passes and one PR7 failure. Four earlier PR7 cases supply the original Save and Cancel controls and interruptions. Their 30 files stayed frozen. The first four candidate cases used the same draft, storage, graphics probe and verifier modules byte for byte. Every pre-interruption edit screenshot matched the original edited control.

### Save and Cancel

The pointer moved from [378,259] to [367,263] px after opening arrangement. The cabinet and shelf s03 moved from [4.50,0.24] to [4.30,0.25] m. The interruption followed release of the pointer and preceded Save or Cancel. Chrome reported trusted loss and restoration on room canvas 2. The replacement canvas 3 drew the room.

Edited cabinet → temporary plan → [04R restored selection](../../Reports/images/f5edf0220319f02295d8.png) → [saved and reloaded](../Draft-recovery/1-b02ad84-draft-save-control-after-reload.png). Compare the [PR7 stale panel and missing outline](../../Reports/images/4218bf7c13291f2dd0a0.png).

04R appended exactly one `variant.save`, event `e-my63fcj63g0d5`, variant `v-my63fcj52wuwz`, with the same position and zero rotation. The first 164 records stayed unchanged. After reload the 165-event log, selected variant, cabinet and shelf all matched. The healthy and interrupted Save reload screenshots matched byte for byte. Both 04R cancellations returned to the original shelf and 164 records. Their reload screenshots matched too. PR7 appended `e-my625c8y3z0qi` with empty moves and preserved the wrong result across reload.

### Escape and flat startup

During the temporary plan, Escape triggered a null `stopDraft` call at PR7 `web/app.js:43`. [PR7 after restore](../../Reports/images/4218bf7c13291f2dd0a0.png) still showed the editor. [04R after restore](d4c3848-draft-escape-loss-after-escape.png) showed the apartment controls. The user could drag again, reset, finish and reload without writing records.

Both revisions also started with the stock flat flag, located the head on shelf 03, highlighted one plan rectangle, opened Trips, returned home and repeated the lookup after reload. Forced flat routing is a separate check from runtime WebGL loss.

## Scope and evidence

27 Dec 2026, 16:59:10–17:00:06 UTC. One headless Chrome 160.0.8195.44 session, ANGLE D3D11, NVIDIA RTX 3060. Fresh synthetic contexts at 1440×900 with reduced motion, room samples 0 and pixel ratio 0.55. The browser-loaded changes were confined to `web/app.js` and `web/stage.js`. The candidate also changed `web/check.cjs`, which this runner did not execute.

All 77 new checkpoint PNG hashes verified. Log generations and original event prefixes survived. All raw pre/post reload strings matched. The single observed PR7 exception accounts for the nonzero suite result. One attempt per case. These checks cover an extension-induced interruption after a completed drag, not a physical driver reset, concurrent editing, or an interruption mid-drag.

[Per-case snapshots, event IDs, hashes and errors](Audit.json) · Portable file checksums
