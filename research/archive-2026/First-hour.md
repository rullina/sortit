# Sortit • First hour
27 December 2026 · 14:19 UTC · **Keep the release on hold.** Synthetic data only.

[Draft PR 8](https://github.com/rullina/sortit/pull/8) · [All 100 topics at the first checkpoint](https://github.com/rullina/sortit/blob/5aa47699562551593e8c2d001d7154c0c3d2e16a/docs/ASTRA-STATUS.md) · [Engine comparison](Engine-trials/Decision.md) · [Original apartment](Reports/images/d1ba30e0601cb775630a.png)

**Decision.** Keep Three.js while 11G evaluates real lighting, selection, editing and recovery. Preserve the current event log and useful parts of PR 7. Only the progress record has reached the draft branch. Product changes remain in isolated worktrees.

| Department | Work delivered or in progress | Required next proof |
|---|---|---|
| 01 Research | Synthetic tests uncovered stale photos, incorrect charge and ambiguous evidence | Trace every proposed change to a source and a user action |
| 02 Experiments | Four controlled renderers and five offline experiments | Handle novel examples and hard failures |
| 03 Design | Five alternative interface directions in separate worktrees | Same tasks at three desktop sizes, including the keyboard |
| 04 Apartment | Lantern and Atelier rendered on the site | Correct a stale shelf pin when only the cabinet is known |
| 05 Inventory | Search, phrases, history, photos and recovery candidates | No silent overwrite, data leak or false save after both tabs close |
| 06 Travel | Matched time-budget suite went from 22 failures in 39 cases to zero in 39 in the isolated solver | Recheck bag retries, missing dimensions, unchecked returns and new negative evidence |
| 07 Equipment | Estimated charge and cable mismatch reproduced | Preserve old readings and require compatible signals |
| 08 QA | Outward and return checks with a detachable head in three modes | Full unpack, 22 browser cases, correction after failed writes and zero rendering errors |
| 09 Panel | Three independent reviews each for four original revisions | All four remain on hold. Check the revised pins and visual pairs |
| 10 Delivery | Updated tracker and startup recovery candidate | Six of 25 combined synthetic recovery checks still fail |
| 11 Engines | [64 measured trials](Engine-trials/Matched-64.csv), 192 matching images by view | Test a real room and bag with current libraries before considering any switch |

## Why the scene needs a second cue
The controlled dim and [active](Engine-trials/Apartment/reference.png) renders changed the studio’s measured brightness from 41.4 to 63.1. Pale bathroom surfaces still appear bright. Pair light with a visible task count or short label. These controls override the room levels manually. They do not verify automatic task assignment.

## Scope and reliability
The first tracker classified 62 topics under native workers, 1 under a desktop worker, 27 assigned and 10 queued. These labels describe ownership. The later 14:18 activity sample identified 17 desktop chats and 138 distinct native launches, including four HQ launches. It recorded 66 nested completion events. These are minimum historical counts. Reassignments, stalled attempts and active jobs are included in launches. No individual completion proves acceptance.

The baseline reached 118 passing module tests on repeat, with a separate intermittent bag failure. The first full software-rendered browser run finished 14 of 22 scenarios before eight timeouts. A separate three-mode trip run reached return readiness, with 28 console errors on the disabled-WebGL path. QA has not cleared the site for real records.

Next checkpoints cover revised recovery, travel truth, matched desktop screenshots, the interactive engine comparison and evaluation against the original. The owner retains the engine decision. No production deployment or merge to main occurred.
