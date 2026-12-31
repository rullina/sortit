# Safety rehearsals | 27 December 2026

> Archive note. Evidence labels identify the original checks. Raw logs, browser captures and temporary files are omitted.

**Hold release.** The two photo overwrites and delayed sync failure have verified fixes. Older writers can still erase a saved edit. The combined 814d21d package clears the false storage failure. Three expected warnings remain missing.

## Combined package 814d21d

I verified 814d21da03540d65eb44ef5daa3eefd5fd6186b4 against the supplied 2,040,182-byte package. SHA-256 ea008cedccfef534ea42d239ca3e06f69a1b9e9a2306d41f09910e7430254c10.

- 26/29 photo cases. Cases 5, 6 and 11 still lack warnings. Cases 26 and 28 preserved the confirmed newer image.
- 13/13 edge cases. After B was saved, releasing the earlier A decoder produced no false storage error. The reopened card and both backups retained B.
- 26/26 backup checks. The superseded restore retained its 0/1 import count.
- The first edge and backup runs lacked the new card’s useRef hook. The repeat supplied persistent refs for one mounted card and kept the original assertions. This synthetic test does not verify browser remounts, photo rendering or real codecs.

## Independent rebuilds

The table follows successive Git revisions. Each build used 81240e8 and Node 24.24.0. The linked receipts include the full commit and SHA-256. The first two rebuilt files matched desk 10’s packages byte for byte. I built the third directly from its clean tree. The checks used embedded modules or pinned source, simulated storage, a virtual card and synthetic provider events. No live provider, browser, real download or pixel verification was involved.

| Revision | Observed outcome |
|---|---|
| 30e694d | 26/29 photos. The newer choice survived both prior overwrites. Delayed B still replaced home A after invalid C. |
| 48dd23b | 21/21 editor and sync checks, up from 17/21. The same delayed B left A and the prior recovery copy intact, with one error and no restart or write. 26/29 photos, 6/6 ordering, 12/13 edge cases and 18/26 backup status. |
| 62a0687 | 26/26 backup checks. All eight earlier status failures now preserve the restore outcome. This check does not verify every supplementary download warning. 26/29 photos and 12/13 edge cases. |

**Three missing warnings.** Case 5 supersedes a restore with another restore. Case 6 replaces an item through provider sync while its card image decodes. Case 11 releases writer ownership during decode. All three kept stale data out of the new record, but no warning appeared.

**Separate false error through 62a0687.** Choose A, pause decoding, choose B and wait for success. Resume A. The picker reports that storage is unavailable even though B survived in the card URL, stored bytes, immediate backup, reopened card and second backup. No storage failure was injected. All 11 edge checks concerning data and ordering passed.

The earlier 35eb273 photo-only comparison on f05ddc6 passed 6/6 order checks, 12/13 edge checks and 18/26 backup checks. Both the picker and restore were tested in reverse completion order and with the same ID in a new generation.

## Original f05ddc6 failures

The original photo comparison found two ways for an earlier image to overwrite a more recent confirmed choice in the same home. Both use one writer.

Tested f05ddc6b774f60e6f883da8f83eab5bbca84d433 on astra/10/02-safety. Six runtime files differ from PR 7. The independent build matches the 2,025,402-byte single-file candidate, SHA-256 53d83a121be57167b77ee65b99bdee9027f8cb11d60da6e67c33977310206755. These Node checks ran on local sources or their embedded modules with simulated services. No live browser result for this candidate.

## Evidence

| Gate | Outcome |
|---|---|
| Source and fixtures | 118/118 modules and v1 examples. The 19 stock storage and provider checks are a subset. |
| Recovery and undo | 6/6 offline and 15/15 two-store handler cases. The store-level tests deliberately allow competing edits. |
| Provider | 25/25 original, 12/12 extended and 23/23 peer. The original and extended harness adaptations await guarded startup and grant a synthetic lock. |
| Publication | 24/24 safety, 8/8 format and 2/3 diagnostics. The third diagnostic retries a new direct send with a reused ID after receiving a refusal. |
| Replacement and timing | 18/18 callbacks, 12/12 app restarts, 3/3 recovery adapters, 6/6 timing checks and 4/4 independent checks. |
| Earlier menu expectations | 45/48. The three failures expect two notifications for a successful restore, and one each when replaced or released before completion. The new interface issued one, zero and zero respectively. The original failures remain visible. |

The suites overlap. Totals describe each test family separately.

## Photo ordering

I preserved desk 10's original cases and repeated them unchanged. The same 24 passed and five failed. Cases 5, 6 and 11 reported no warning after a superseded operation. The stale photo stayed isolated in those cases. Cases 26 and 28 lost a confirmed photo. The independent ordering test also traced the image URL assigned to the card.

1. Start restoring image A for an item, or choose A in its card. Pause A during decoding.
2. Choose image B for the same item. Wait for confirmation. The card source, stored bytes and success status all refer to B.
3. Allow A to finish. Both operations report success. The app revokes B's URL and binds the card to A. The stored bytes and immediate export contain A. A fresh instance also shows A and exports A.

| First operation | Completion order | Card source | Simulated storage | Export after reopening |
|---|---|---|---|---|
| Restore or picker | B then A | A | A | A |
| Restore or picker | A then B | B | B | B |
| Restore or picker, same item ID in a new generation | B then A | B | B | B |

These six cases used actual application handlers and a virtual card with traceable image URLs. No pixels were inspected on this build. The original 29-case harness used a constant image URL. Its evidence establishes storage and export behavior.

Replacing only the photo module with 35eb273b6202bb6c43211670fd05a8c2ba44a625 improved the extended replay from 25/33 to 30/33. B survived both original failures. Three superseded-action warning checks still failed. This is an in-memory comparison. The tested HTML still contains the earlier implementation.

Status and download probes passed 18/26. All five prior data checks and three normal restore-message checks passed. A late download error can obscure the number of photos that failed to import. Hosted refusals, errors and delayed completions used synthetic services.

## Recovery after replacement

17/21 editor and provider checks passed. Ordinary replacement requested a fresh form and rejected an old edit. A malformed later update exposed a different failure.

1. Keep local home A and a prior recovery copy. Start following remote generation B and hold its data.
2. Announce C with an unsupported version, invalid identifier or foreign format. An error appears.
3. Deliver the delayed B data. Storage switches to B, the prior recovery copy is overwritten with A, the app requests an editor restart and the status changes to saved. The fourth failure sent a queued A update after an invalid announcement.

Minimal reproduction · Observed result · All cases. Run the reproducer with Node 24 followed by the clean local checkout path and full commit ID. Reject stale callbacks and queued writes after an invalid announcement until a valid current generation arrives.

## Startup and takeover

All five manifest entries reconstructed the six runtime files byte for byte. The 14 startup, 16 dated snapshot and 60 additional positive checks passed. Three intentional negative controls reproduced loss with an older writer.

Independent tests passed 18/20 protective checks. Four concurrent Node lock requests yielded one writer and three readers. Two subsequent ownership transfers worked. Readers retained their original snapshots after the writer exited. A new opening acquired the lock. Denied and missing lock tests preserved the original raw records.

For both failures, interrupt a guarded write after its final read. Let a PR 7 writer save another item and receive success. Resume the guarded write. Reload has lost the earlier successful edit. This happened during an ordinary save and first-open migration. A separate diagnostic released a still-live owner during backup and produced a coherent old snapshot without a historical label. The ordinary interface does not offer this live release action.

