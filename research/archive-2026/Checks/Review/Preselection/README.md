# Preselection evidence | 27 December 2026

> Archive note. Evidence labels identify the original checks. Raw logs, browser captures and temporary files are omitted.

**Keep release on hold.** The exact trip revision fixes the fractional timestamp failure on both legs. Backup, notices and Journal checks use separate revisions. No browser ran during this round.

## Trip revision 4a951b3312366b75bed77e9c175593ed24702962

The independent 28 histories and 88 history cases passed. All 88 restores matched. No independent input was rejected. A miss received before an older attachment now blocks departure even when the events differ by 0.1 ms. Both legs exclude G01 and count the stand. The plain UTC and fractional forms of the original 300 ms case agree.

| Test | Result | Interpretation |
|---|---|---|
| Picker and trip identity | 82/86 with 186 restores | All 10 stale picker and four freshness checks passed. Clearing wear after confirmation left the trip ready on both legs. Two same-person loan histories reached a failed undo assertion after selecting the same person. Both loans still appeared open. |
| Retained callbacks | 62/62 | Includes stale edits, changed bags, synced and unsynced host changes, fresh confirmation and undo. |
| Journey | 19/19 | Includes return after attachment, explicit proof, pending after skip, retractions and closure. |
| Specific trip evidence | 37/37 | Includes explicit loss, lending, leaving behind, later movement and undo. |
| Earlier trip expectations | 76/79 with 78 restores | The trip retained a loss and a loan after unscoped sightings. It also kept the stand visible on early closure. All three original failures remain recorded. |

These suites overlap. Do not add their counts. The identity and earlier trip suites exited with failures. The inputs record the harness hashes. From a fresh evidence directory on this machine, run the independent check with both arguments set to the exact Git revision. The 88-case history probe writes beside itself. Copy it to an empty directory before replaying.

## Journal

[Patch review](Journal-gate.md) verified four hashes and seven distinct destination paths. Desk 09O owns confirmation timing. The store and the timestamp consumer must be evaluated with the matching Journal and inventory versions.

## Host and retraction

Four candidate replays and 12 earlier controls exercised the outbound and return legs. The two exact runs used 4a951b3 for both inventory and trips. The other two substituted inventory 1aaf600. In each candidate run, a miss and moving the stand both kept G01 unresolved. A fresh attachment made the departure ready. Undo restored the miss and removed G01 from the departure snapshot. The original probe retained all assertions and changed only its candidate revision.

## Edited dimensions

24/24 input checks on 40aa87bb7cde431e43c05681bd0d9cb1f376edb3 used real form callbacks, simulated hooks, inventory replay and the planner request. A measured right shoe kept its 287 × 109 × 99 mm bounds. A 1 mm increase on each axis survived, as did undo and prior rigid edits. The form accepted 2001 mm, which the planner marked unknown. This checks geometry entering the planner. Solver, browser and physical fit remain unverified.

## Unsaved edit warnings

[No persistent warning in three schedules](notices/814d21d.md) on 814d21d. Start a hosted backup, then fail a new local write. A refusal or exception from the earlier backup replaces the unsaved warning immediately. A successful handoff leaves it until timeout. At 21 seconds only the data menu discloses the failure. The edit remains in memory and is absent from disk. All three later saves recovered it. The earlier 26/26 backup checks concerned a different condition, preserving an import outcome.

Thirty-six virtual renders include menu transitions, timeout and recovery. The probe checks the Git pin and package digest. Run it against the next pinned notice build, then independently verify the browser page, modal layering and accessibility. Exit zero alone does not establish warning persistence.

## Receipt text and persistent page warnings

3dc50b8 changes only the data dialog over 814d21d. Independent execution of desk 05’s unchanged receipt checks improved from 18/32 to 32/32. The dialog retained the warning with the photo count and waited for confirmation before claiming the second copy was saved.

The independently rebuilt HTML passed 26/26 backup checks. Its inherited test group caption still names 814d21d. The verified pin and package digest at the top identify 3dc50b8. Three of 29 photo cases still lack warnings. All three unsaved edit schedules showed the same page and menu text as the baseline at every sampled point. No persistent page warning survived. Desk 10.2’s separate page notice build remains untested here.

## Correction recovery and writer handover

Three Journal checks passed on the guarded source combination. After an interrupted correction, a later unrelated save persisted both voids exactly once. Rolling back to a new generation prevented either void from returning. The storage trouble flag persisted until the next successful save. This tests recovery after confirmation separately from 09O’s review timing checks.

[File handover review](Busy-review.md) confirms that desk 05 observed writer contention on fd63721 through a 1.3-second retry. The acknowledged edit survived. The evidence does not identify the lock holder or prove a permanent leak. The earlier b183964 browser run used different conditions. Keep this gate open for the scheduled desktop retest.
