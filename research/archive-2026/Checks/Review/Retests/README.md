# Independent retests

> Archive note. Evidence labels identify the original checks. Raw logs, browser captures and temporary files are omitted.

Each result applies only to the listed local revision. No product changes or combined release were approved. All data is synthetic.

| Candidate | Evidence | Decision |
|---|---|---|
| Solver 8c1ba14 | Original failure, 11 tests, 19 completed probes and one cancellation | Solver regression passed. Browser presentation of unknown sizes, timeouts and empty playback still needs proof. |
| Store b6c150a | 14 simulated race checks | Hold. One passing check demonstrates a lost receipt when both tabs close before notification. |
| Photos e7db024 | 22 simulated IndexedDB checks | Earlier unscoped pictures stay detached. Verify in actual Chrome before acceptance. |
| Startup and guarded replacement d93611d + f0278e3 | 19 of 25 independent fault cases, 117 of 118 stock tests | Hold. The stock failure is the known solver fault. This pair does not include the separate solver fix. |

## Recovery failures

The independent probe used actual startup, send, undo and storage code with simulated storage faults and provider callbacks. No live provider was contacted.

- Deny either the primary read or write while undoing a saved item. The interface callback announces success, yet the item returns after a reload.
- Deny the first read of the older recovery copy, then fail the primary write. Rollback deletes the older copy. Direct replacement and a simulated provider replacement both fail.
- Deliver an event without a kind in the current generation. The provider path saves an unreadable log and reload falls back to the sample data.
- Complete an older provider push after a newer merge fails. The late success masks the error.

Require a durable receipt or a visible unsaved state. Preserve the prior backup and the last readable log under these same faults. Keep stale callbacks from reporting success.

## Follow-up

The revised startup and provider candidate 6395500 with the same f0278e3 store passed 25/25 fault checks and 19/19 stock store and provider tests. Undo now warns when the change is temporary. Only the simulated conditions above are covered.

The 4414b29 bag UI candidate with the solver fix passed 20/20 Node tests, including the disabled-renderer path. A browser run is still required for the rendering check.

## Later pinned comparisons

The first 25 checks missed malformed nested values and stale writes. All six new failures in the extended probe on 6395500 + f0278e3 reproduced. The independent comparison passed 8/23. A stale edit could rename an unrelated item after ID reuse.

| Local candidate | Original checks | Extended checks | Independent comparison |
|---|---|---|---|
| c621bb0 + 0775dd1 | 25/25 | 12/12 | 23/23 |
| 4a06be6 with lock factory | 25/25 | 12/12 | 23/23 |

I checked every result in the JSON. The original probes can exit zero despite failed assertions. Desk 10 bound the missing REASONS constant for the extended probe. The assertion logic is unchanged. The sets overlap.

The six lock checks used Node locks and synthetic storage. During forced overlap one writer saved, the other received a busy response. The application at 4a06be6 still calls the original store factory. End-to-end safety remains unverified.

## Return and recovery

The isolated 753ce1e travel logic plus 1aaf600 inventory projection passed 76 of 79 checks, including the previously missing warnings through attachments. One expectation incorrectly omitted the unverified stand after early closure. Two others assumed an ordinary sighting still cleared a loan or loss. Explicit resolution is stricter and needs an accessible way to reconfirm older cases.

A separate replay found a genuine error. After explicit resolution, moving the same item normally reopened its old obligation. This affected unchecked, lost and loaned items. Undoing the move cleared it again. The error survived backup and reload.

## Trip identity

The identity branch with inventory corrections passed 67/79. It prevented six stale packing claims the pending branch missed, including bag changes and dated reports from before the trip. The comparison found a shared problem. Reporting an ordinary sighting in a pocket used by two active trips assigned the first trip a packed item without an explicit choice. Identity checks and pending obligations both need to survive integration. The two branches disagree on credit for an unplanned item carried on the person.

## Windows runner

The independent source comparison verified that fefeb7f retained the 22 scenario bodies, ordering, 184 assertion sites, timeouts, waits and viewport. Its six runner tests passed with the real loopback server and a simulated browser. The sandboxed attempt passed four and failed two because the local HTTP fetch failed. Live GPU checks remain separate.

## Revised travel and storage tests

**a98035b** passed all 37 focused travel checks on its own and with 1aaf600 inventory. Focused replay shows G01 requires a fresh check if given away and regained. Resolution replay confirms that a later move leaves the original confirmation intact. Undoing the proof restores the original obligation. The broader paired probe still reports 76/79. Its three exceptions concern early closure and legacy sightings, as discussed above. These are domain checks. The original PR 7 interface still records unchecked items as lost.

**5952116** passed 17 independent checks with the corrected inventory. Ambiguous reports remain observations when two trips share the bag. A missing or closed selection still falls back to the only remaining active trip. These two observations need an explicit decision. The two travel revisions were tested separately.

**9919f5d with 148145f** passed the original 25, extended 12 and independent 23. Further publication checks found two issues. A queued update could still publish the old generation after a replacement. An already dispatched update could falsely announce success after replacement. The replacement remained on disk in both cases. All provider callbacks were simulated locally.

## Guarded and unguarded storage

**6949585 with 148145f** passed the 25 original, 12 extended and 23 peer scenarios. Publication passed 24/24, format validation 8/8 and diagnostics 2/3. The queued and in-flight stale-generation failures from 9919f5d cleared. A retry still changed a replacement item when both shared an ID.

**Keep the release on hold.** Two simulated writers passed 8/15. Three interrupted undos hid Head and its later cabinet observation when the user saved a different item. Raw events survived, but the inventory no longer showed Head. Four editor cases failed. A retry or an already refreshed form overwrote a replacement item. Removing the item broke a render. Changing its name also erased a newer note and critical flag. These checks invoked production handlers with simulated hooks and storage.

**9b44f73** uses an earlier storage and provider revision with a per-home lock. Startup controls passed 14/14 with simulated locks. Counterexamples include two successful receipts with one lost change when an older writer ignores the lock. Manually releasing ownership while callbacks remain active still allows publication. That test uses an API outside the ordinary close path. The read-only menu identifies an opening snapshot without photos. It lacks an as-of date. The copy timestamp describes the export.

I built the same app for HTTP and as a single HTML file using the unchanged 81240e8 builder. Seven source comparisons matched after Git line-ending normalization. Three packaging tests passed with 70 linked modules. Build digest. These checks do not establish browser storage support on local files.

## Trip recovery and size limits

**d71d175** passed 44 focused tests and 37 scoped checks. Its broader replay and the separate identity change both passed 76/79 with 1aaf600. Both preserved all 78 restore comparisons. The same early-closure and legacy-sighting disputes remain visible. The callback comparison reproduced 205 records across five simulated module combinations. They are observations, not a count of passed tests.

**0dec8b3** passed 30 packing and bag tests, including a 201 mm object in a 200 mm space, exact fits and cancellation. These are calculations with synthetic dimensions. They cannot certify real-world fit or physical protection.

## Recheck after the store and editor changes

| App and storage | Result using the same 15 scenarios |
|---|---|
| 6949585 with 148145f | 8 passed |
| 6949585 with ecf78a7 | 11 passed. All six offline undo scenarios passed. |
| 380b4ae with ecf78a7 | 13 passed. A missing item still broke the form and a same-generation edit could clear newer fields. |
| Either app with ecf78a7 and c8c4311 dialogs | 15 passed on 6949585 and 15 passed on 380b4ae. Only the source of the dialog changed in the harness. |

The direct storage diagnostic still allows a separate new send with a reused ID. Dialog protection applies to callers using those handlers. The unguarded migration trial passed 36 routine checks yet lost three acknowledged edits when a competing writer interrupted the final write. An exclusive writer must cover migration as well as ordinary edits.

## Moving an attachment after a failed search

All 12 historical cases still show premature readiness after moving only the stand. baaee0d corrected all four current combinations of outbound/return and original/revised inventory. After a failed search, moving the stand left its head unchecked. Rechecking the head cleared the warning. Undo restored it.

Both inventory versions passed 50 focused tests and 37 scoped checks each. The broader paired replay retained the same three disputed expectations. Callback replay preserved the newer loan when older actions attempted to clear it, change its location or report it lost. The review used local JavaScript handlers. The [live return screens](../Live/README.md) cover the earlier interface at 61364c3.

## Backup and photo consistency

The earlier guarded build showed four problems in its ordinary application handlers. A backup could omit photos before storage opened. An export could combine a replacement log with the old photo. A second restore or incoming provider replacement could attach an old image to a new item with the same ID.

The dated guarded build b183964 repeated all four failures. Substituting only the b3c6a28 photo module fixed three. Including its backup function fixed the fourth. This comparison used the actual embedded handlers with synthetic storage, delayed image processing and simulated provider callbacks.

**A fifth failure remains.** Start an import with a photo, then export after the new log is committed but before the photo finishes decoding. The backup contains the incoming item without its photo. No warning appears. The same export after decoding includes the photo. This also happens without a second writer or provider. Wait for photo processing, refuse the export or identify the incomplete backup explicitly. Older unscoped images stayed detached and were omitted without a warning.

## Later menu, measurement and history checks

- With ecf78a7 storage, c8c4311 passed 12/48 menu checks. ff78b28 passed all 48, including changes made after a confirmation opened and failures during file operations. The 15 handler scenarios also passed with 380b4ae and ecf78a7.
- 5a57061 passed 151 Node tests. The 19-case comparison repeated the same outcomes twice. In the 200 mm space, 199 and 200 mm estimates stayed selectable. Both 201 and 202 mm remained unplaced and could no longer be selected. The simulation used stand-ins for rendering and worker calls.
- 9c68de7 preserved the moved-stand behavior. In a 600-item, 365-day simulation, 13 searches against the same state required one replay of 1,700 events instead of 13 replays covering 22,100 rows. Separate event histories still needed separate replays. This measures work performed, without a frame-rate comparison. The 64 scenarios include earlier known failures as controls. 50 focused tests and 37 scoped cases passed on both inventory versions. The broader result remained 76/79 when paired.

## Follow-up on callbacks, photos and the guarded app

6b94c71 with its matching backup handler fixed all five data checks in the synthetic comparison. The separate b183964 menu announced completion before the photo committed. In the failed decode case, the warning was followed by a normal backup notification.

With ecf78a7 storage, late provider callbacks improved from 5/18 on 380b4ae to 18/18 on c742517. 19 stock tests and six timing checks also passed. ff78b28 added the two missing form protections.

The app's response to replacement improved from 8/12 on c742517 to 12/12 on a2b19b5. These simulated hooks checked the request to restart the interface. They did not render the new form.

fd63721 combines the later startup and provider code with a guarded store. I rebuilt its HTML and matched the 2,010,846-byte file. 19 stock, four startup, 14 reader and 16 dated-snapshot checks passed. 60 further startup cases passed. Three additional counterexamples successfully reproduced data loss when a legacy writer ignored the lock. The live browser evidence for b183964 applies only to that earlier build. This later build lacks the separate dialog and photo corrections.
