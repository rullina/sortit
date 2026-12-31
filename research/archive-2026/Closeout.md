# Sortit · Project closeout

[Test evidence](Checks/Closeout/README.md) · [Pull request 8](https://github.com/rullina/sortit/pull/8) · [100-topic status](https://github.com/rullina/sortit/blob/astra/integration/docs/ASTRA-STATUS.md)

**Use a fresh desktop browser profile with synthetic examples only.** Keep existing household data, photos and backups separate. The integration retains Three.js, the evening apartment, Russian labels, local storage and the existing event log.

## Accepted work

| Change | What to check |
| --- | --- |
| Notices · `774c797` | Open Menu and inspect the four third-party notices in both package formats. |
| Packing deadline · `0e92509` | Search stops starting candidates after expiry. Unplaced items remain accounted for, including contents of a bag that could not be placed. One evaluation started in time can finish after the cutoff. |
| Menu focus · `0c90541` | With Undo disabled, keyboard focus enters an enabled control. Escape returns to the same visible opener. |

The final checkout passed all 140 product tests and six runner checks. Chrome passed 22/22 scenarios with 206/206 assertions. Both formats entered the open dialog before Tab, returned focus to Menu and reopened the exact 165-event fixture. [See the screenshots and raw checks](Checks/Closeout/README.md).

## Limits

- The old playback control can throw when a bag has no packing steps. Reopening a timed-out search can reuse an old result. The isolated repair `3cd5543` conflicts with a separate graphics fallback and is excluded.
- A checked stand can still mask a missing detachable head. Verify it separately before departure and return. No simulation proves real fit, damage resistance, balance or travel safety.
- Existing-profile migration, simultaneous writers, previous-record recovery, denied Undo and photo storage have open risks. Do not use this build for real records or combine it with older clients.
- In both formats a backdrop click loses keyboard focus and the slash shortcut can move focus behind the open menu. Tab can then miss the dialog. Replacing a control in a simulated child dialog also lost focus. Ordinary keyboard entry, the two Tab boundaries, Escape, pointer entry and the actual label-dialog replacement worked.
- Work ended on the owner's instruction after the third product commit. Room recovery and the later inventory, trip and storage revisions remain separate. No hosting was configured. [Merge 4b45558](https://github.com/rullina/sortit/commit/4b455587c1a0f1e048a621d40a35d30a0d001ac4) went to the [PR 7 branch](https://github.com/rullina/sortit/pull/7) at 21:22:38 UTC. Both parents and the entire merged tree match the reviewed revisions. PR 7 remains open and main is unchanged at `932c3b4`.

## Project record

The owner accepted the results and stopped further development. The 100 topic assignments were shared across 26 project chats. At least 557 native subagent starts were confirmed by 20:02 UTC, comprising 541 nested starts and 16 direct starts. Repeated follow-ups do not count as new starts. The records include 497 observed nested completion events. These counts exclude unsupported assumptions about missing activity.

[HQ checkpoint at 21:03 UTC](Reports/Hour-08.html) · [Visual choices](Choices/index.html) · [Engine recommendation](Engine-trials/Decision.md) · [Earlier limitations](Limitations.md)

The gallery snapshot covers 516 records, 1,075 PNGs and 839 ballots. The later review intake and final integrated screenshots are recorded separately. The HQ checkpoint predates final verification. The older gallery, topic snapshots and hourly reports describe the revisions and times shown in each.
