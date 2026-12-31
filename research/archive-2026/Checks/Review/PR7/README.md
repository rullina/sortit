# Sortit PR 7 | QA evidence

> Archive note. Evidence labels identify the original checks. Raw logs, browser captures and temporary files are omitted.

**Release on hold.** [Source b02ad84](https://github.com/rullina/sortit/tree/b02ad84e156ed08c2378ecfe03654754c925d2fa) used unchanged synthetic data in isolated Chrome desktop sessions. Screenshots retain the localized UI.

## Start here

3D overview · Flat overview · After the cabinet report · Return warning

HQ captured both overviews. QA replayed a 12-item trip in Chrome 160.0.8195.44. The stand alone left G01 pending on both legs. The cabinet report removed shelf precision, and the separate pocket report cleared only the active leg. Four reloads per mode preserved the log. The usual shelf still appears under “place” in Details, which could imply that the current shelf is known.

The live 3D canvas used ANGLE on an NVIDIA RTX 3060 via D3D11. Forced flat mode still had GPU access. With WebGL disabled the journey worked, but four bag mounts generated 28 console errors. The stock runner forces software rendering and reduced resolution. These runs establish no speed or owner acceptance.

## Reproducible release blockers

| Fixture | Observed result | Required result |
|---|---|---|
| Tab A records G01 in the cabinet while tab B records the camera on the desk | Both forms show success. Reopening restores only the camera edit. | Preserve both receipts after both tabs close, including before a synchronization notice. |
| Clean start at quota | The smaller empty log replaced the original. No promised recovery copy survived. | Refuse the destructive action if the copy cannot be written. |
| Import at quota | The UI announced success, but reload undid the import. Ordinary edits warned correctly. | Warn, retain the original state and allow retry. |
| Pause after the ninth solver yield, one tee1, backpack, seed 1, 1500 ms budget | Null reads at solver.js 429 or 432. A 1600 ms pause could omit the only input from both the plan and unplaced list. | Account for every input and show incomplete results honestly. |
| Skip G01 after outbound confirmation | The return handler creates a loss report without evidence of a search. The leg can become ready. | Keep it visibly pending until explicit resolution. Preserve outbound evidence, undo and prior records. |

The documented Node v24.24.0 module suite passed 118/118 across 21 files. The separate packing experiments and 22 browser journeys are outside that count. The Windows server in web/check.cjs does not resolve /web/ correctly. Desk 10 used an index route adapter and installed Chrome. Fourteen scenarios passed and eight timed out. Those timeouts do not establish eight product defects.

## Raw records

Trip log · Two saved receipts and one reopened edit · Clean start · Import · Solver · Node · Initial browser run with Windows adapter
 
## Second Windows run

Desk 08 run used the same source with the Windows route adapter and installed Chrome 160.0.8195.44. It finished with exit 1. All 22 were attempted, nine passed and 13 failed. Nine timeouts were waiting for the initial tabs, one was waiting for a saved variant, one navigation to the local server timed out, and two scenarios failed their console checks after five resource timeouts between them. The logs do not identify those five resource URLs.

This was a loaded-host test with the stock software flags, two contexts at a time in one browser, and the original 15-second UI timeout. Available physical memory fell to 818 MiB. The stock runner can leave failed contexts alive until browser exit. The local server served other cases successfully, including the last flat case. A serial hardware run is a separate comparison. No claim about real GPU performance follows from these timings.
