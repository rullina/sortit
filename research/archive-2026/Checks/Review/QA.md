# Sortit QA | 27 December 2026

> Archive note. Evidence labels identify the original checks. Raw logs, browser captures and temporary files are omitted.

**Keep release on hold.** An older writer can erase an acknowledged edit. The combined 814d21d package lost its unsaved-edit warning in all three tested schedules. Three photo warnings and older writer compatibility remain open. Each repair below was tested on a separate revision.

[Safety evidence](Safety/README.md) covers photo ordering, delayed sync, backups, writer startup and takeover. The 22/22 Chrome hardware result applies to the runner revision with the original product. The safety checks used synthetic Node services.

## Latest preselection

[4a951b3 and 40aa87b results](Preselection/README.md) include the successful rerun of the fractional timestamp cases below. All 28 timing checks, 88 trip histories, 62 retained callbacks and 24 edited-dimension checks passed. Earlier trip and identity disagreements remain recorded. [Persistent warning baseline](Preselection/notices/814d21d.md) covers three failed local writes with an earlier backup still pending.

## Earlier failure on de4fa00

The staged trip build passed all 88 existing histories, including both 300 ms checks and the eight earlier failures. It passed 26/28 independent timestamp checks. The two failures used accepted synthetic timestamps finer than a millisecond. Their frequency in real data is unknown.

1. On either leg, check the stand, report G01 absent at 10:14:00.0002Z, then deliver its earlier attachment at 10:14:00.0001Z.
2. Inventory sorts the two reports correctly and retains the miss. Trip readiness is true and departure includes both the stand and G01. Expected only the stand to count.
3. In trips/index.js, after() compares millisecond timestamps. Both values collapse to the same millisecond, so receipt order decides which report wins. Inventory preserves fractional digits.

Independent probe · 12/28 before the inventory change · 26/28 after it. The probe uses Node 24 and the local Git object store. From its directory, run the following command with an unused output name.

    node instant.mjs de4fa00 de4fa00 repeat.json

## Critical retests

- **Trip readiness.** After G01 was attached at 10:14:00Z, an unsuccessful search 300 ms later still allowed departure on both legs. Writing the same attachment time as 10:14:00.000Z correctly blocked departure. With c9f95a3 and e45fc0e, both forms left G01 unresolved and only the stand counted. The 88-case replay rose from 68 to 80 passes. All 88 restores matched. Eight failures on that pairing cover changed bags, attachment chains of 10 and 100 items on both legs, and two pending-item outcomes. Reproducer and event histories.
- **Inventory.** 6b75297 cleared the stale shelf after detachment, rejected a circular attachment and retained later sightings. 18 marker checks ran separately. Earlier map variants placed a loaned item in the studio. Five revised variants matched all 21 expected routes.
- **Recovery.** The original app saved an empty room variant after graphics interruption. [Desk 11A’s separate graphics fix](Live/README.md) passed 7/7. Photo overwrite cases 26 and 28 passed on 30e694d and later safety candidates. The latest dialog fix passed 26/26 backup checks. 814d21d cleared the false picker error. Three warnings remain missing.

| Question | Evidence |
|---|---|
| Does the original app keep an unchecked G01 pending? | No. Confirming departure reported loss. [61364c3](Live/README.md) kept it pending through reload and supported found, lost and undo. Both versions completed a fully checked 12-item unpack. |
| Does one writer work offline? | [All 19 local file and HTTP checks](Live/README.md) passed on b183964. Different copies shared the same log in the tested Chrome profile. Older clients that bypass locks remain unsafe. |
| Are the other storage fixes sufficient? | 15/15 handler checks passed only after adding the dialog fix to the tested app and store. Migration replay still lost three acknowledged peer edits. |
| What changed for packing and missing parts? | [Focused retests](Retests/README.md) cover timeouts, 1 mm overhangs, loss of attachment evidence after moving the stand, and undo. The wider trip replay retained three disputed expectations. |
| What did the desktop baseline show? | [PR 7 screenshots, data-loss cases and logs](PR7/README.md). The serial hardware run passed 22/22 with 206/206 assertions. The earlier Windows-adapted run under load passed 9/22. [Chrome and Edge, keyboard, 600 items and one synthetic year](Desktop/README.md) have separate evidence. |

[Live Chrome checks](Live/README.md) · [Independent retests](Retests/README.md) · [Original source](https://github.com/rullina/sortit/tree/b02ad84e156ed08c2378ecfe03654754c925d2fa)

All checks used synthetic data. Each result applies to the named revision or explicitly listed combination. No product integration, external provider, real home, owner approval or performance ranking is implied.




