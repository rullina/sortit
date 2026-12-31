# Selection · 19:00 UTC

**Keep the release on hold.** In the smaller build, a trip can look ready after one tab reports the camera head missing and another changes the trip name. Both tabs report a successful save. A fresh session can then lose the absence report. The failure was reproduced in controlled storage tests on both legs. Its frequency in real browser tabs is unknown.

## What the smaller build improves

| Decision | Evidence on 77b294e | What would change it |
|---|---|---|
| Keep a separate check for the detachable camera head | Packing the stand alone leaves the head pending in both directions. A later report that the head is missing still blocks departure after an unrelated search. Undo restores that warning. | Reject any build that permits departure after a lost update or silently closes the return. |
| Keep unresolved returns visible | All 86 unloading checks and 37 focused trip cases passed. A skipped item stays unresolved after closing the trip. Removing a plan to wear an item requires fresh evidence. | Verify the whole return route in the browser, including the last location on a small desktop. |
| Preserve an empty date | The edited form can reopen blank. A search with no matches must never save a date. | Check native keyboard input, visible focus, reload and a second viewport. |
| Keep the evening room with a flat fallback | A selected cabinet is amber. A cyan border marks the room. The 42 simulated plan checks passed. | The older viewer still missed all 20 simulated storage-room clicks in one setup. A held Escape could reopen a canceled draft. Require browser evidence before choosing a correction. |
| Keep the current engine | [Two new control images](../Engine-trials/Verified-1856/README.md) show the studio light responding in both engines. | The low-memory stop left the other lighting modes and pointer checks unfinished. [Full comparison](../Engine-trials/Decision.md) |

## What the checks cover

The smaller candidate changes 35 files from PR 7. Reviewers verified all 13 proposed changes and their reversals. Its QA copy passed 254 product tests and six runner tests, plus three packing presets and eight transport checks. The 242 files outside the runner matched the candidate. Both distribution formats passed static checks, including all 73 embedded modules, 86 served files and 21 privacy checks. The full 23-scenario browser run is still due.

Two disagreements remain visible in the test record. Three of 79 broad checks expect different handling of old loans, loss or early closure. An unqualified sighting does not say which trip it resolves. Two of 86 identity checks expect an undo after an invalid action wrote nothing. Neither result is counted as a full pass.

The larger candidate 5dd3d80 passed all 290 QA tests. Its packing panel omitted the source of a size estimate and changed the order of two warnings expected by the original browser test. A separate repair passed nine simulated checks. That result has no browser confirmation.

## Next decision

Require a second tab to preserve both edits or visibly refuse to write. Reopen the log and verify the missing head still blocks both legs. Test both delivery formats in isolated profiles with synthetic data. No live records or automatic upgrades. Three independent simulated reviewers held release. The owner retains the engine decision.

[Earlier selection](Selection-1828.md) · [Hour six](Hour-06.html) · [Known limits](../Limitations.md) · [Review center](../README.md)
