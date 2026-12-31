# Evidence and reversal tests

[Source IDs](proof/pins.json) resolve abbreviated commits. The replay log records this desk’s controls. Decisions apply to the named combinations. The [100-topic index](TOPICS.md) routes related work without ranking designs.

## Writer

**05, 08, 10.2 · Block mixed-version saves.** A PR7 peer disregards a [Web Lock](https://www.w3.org/TR/web-locks/) acquired by 814d21d. Interleave a peer edit after the final read but before the physical write. Both report saved. Reopen and export lose the inner edit whichever writer is outer. Sequential edits keep both. A second cooperating writer receives writer-busy. [08’s earlier migration witness](proof/storage.json) shows why upgrading alone needs a check. [Web Storage](https://html.spec.whatwg.org/multipage/webstorage.html#introduction-15) provides no cross-context locking guarantee.

Require a migration boundary that prevents the old writer from acknowledging a conflicting update, or reconcile every acknowledged event. Reverse after both orders and migration preserve all acknowledged IDs through reload and export. Merely warning about another tab leaves loss possible.

## History

**05, 06 · Retain the clock fix and its trip consumer.** [Desk 06](proof/trip.json) paired c9f95a3 with 6b75297 then e45fc0e. The latter improved 68/88 to 80/88, including the twelve clock cases. Eight other mismatches concerned changed bags, long attachment chains and reopened returns. Those counts describe c9f95a3 only.

Fresh restore kept 11 rows. Plan at 10:12:00.0002Z, then receive a stand packed at .0001Z. With e45fc0e and either 6c85919 or de4fa00, the trip says ready. The .002Z and .001Z control blocks correctly. [08’s independent pair](proof/precision.json) retains a miss while crediting the head on both legs. Trips lines 163–170 collapse fractions through Date.parse. The normal UI emits millisecond values. The risk concerns accepted higher-precision records. [RFC 3339 §5.1](https://datatracker.ietf.org/doc/html/rfc3339#section-5.1)

**Superseded at 4a951b3.** Trips now uses the order rank. [All 28 joint controls](proof/joint.json) passed, up from 26. Desk 01 independently restored earlier, later and equal-instant events and obtained the expected answers. Keep both changes together. Reopen if an earlier event counts, a later event fails or equivalent offsets change the result after undo and restore. Preserve original timestamps.

## Location

**03D, 05, 05U · Preserve cabinet leads.** [6b75297](proof/location.json) passed all 21 room projections per design and rejects a closing attachment cycle. The 4a7a440 walk omits a cabinet with shelves. Check all four places, record a cabinet sighting then an unsuccessful search. The cabinet reopens but the walk still reports 3/3 with zero rows for the head. The 4a9a1fc result template still lacks a dispute branch in web/command.js line 87.

A shelf-only count can remain complete if it names its scope and exposes the cabinet exception separately. Reverse when a keyboard user can distinguish no match, cabinet only and failed search after reload, and undo restores coarse evidence without a shelf point. [Microsoft](https://learn.microsoft.com/en-us/dynamics365/supply-chain/warehousing/cycle-counting) · [W3C](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)

## Camera

**03, 04, 11R · Keep destination targeting.** [Camera records](proof/camera.json) show 0/18 immediate moves framed versus 18/18 candidate moves with 045fd25 and 1aaf600. Exclude the initial pose. Newer c4dfa97 passed 22/22 mounted target comparisons in normal and reduced motion. Earlier 01da39c and 78e8edd lost explicit focus during graphics loss. The 113 checks in 11R concern the first comparison viewer. The second trial had only CPU assembly evidence at this checkpoint. Neither establishes recovery in the product.

**Hold low-slot picking.** On c4dfa97, moving the selected head to the low corner or attaching it there missed all five settled rays per motion mode. Back on shelf 03 all five hit. The normal-motion ring trailed by 0.538 m in the early sample. Projection and hit evidence do not establish rendered visibility. Retest selection during forced loss, cabinet downgrade, a disputed host and holding a furniture drag. Require the settled target in view, no stale pin, no extra edit, and stable keyboard listeners across repeated replacements. During a draft a confirmed pose may be intentionally retained if the preview clearly distinguishes it. [MDN restoration](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/webglcontextrestored_event)

## Gear

**07, 05U · Retire the anonymous pair objection on 9096587.** Both saved orders now give zero anonymous, one exact, two distinct and one after undo. Reversing the live list preserves the exact assignment. This supersedes 219fa7d. Reopen if a link receives two credits or a power-only lead satisfies video. [Apple cable comparison](https://support.apple.com/en-sg/111750)

Separate identity failure at 435eff6, web/views/wires.js lines 30–64. Two one-metre same-shelf video leads named Lead had indistinguishable row templates. Reversing order changed the first swap from A to B. 3e2780d flag data also collides on shared K01 suffixes. Distinct K01 and K02 fix that fixture. Require stable visible distinctions or explicit identification. Reverse when K02 yields only the intended cut and add B after either order and reload, and unresolved twins write nothing. [R04](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/docs/REQUIREMENTS.md#L10-L16)

## Charge

**06, 07 · Keep readings separate from estimates.** 44d02c0 retains unknown after five hours plugged in and retains 25% after one hour. PR7 returned 100% and 50%. Paired with 4b60839, two four-hour devices share one slot. Jobs start at hours zero and four, yet one action sends two charge.start events. Even with one active it starts the other. Two slots would justify simultaneous eligibility.

Start only a confirmed eligible device. Leave queued work pending. Require a reachable check for unknown duration, and compare 94%, 95% and 100% across views. The 95% classification says full while a four-hour linear schedule reserves twelve minutes. Keep an explicit target distinct from the observed level. [Apple’s charge limits](https://support.apple.com/en-us/108055) illustrate one device family.

## Fit

**06, 06L · Keep manual planning. Hold impossible estimates.** Three of [18 one-item cases](proof/dimensions.json) at 5a57061 exceeded every permitted orientation yet counted as placed. A rigid 251 × 115 × 62 mm headphones shape became a 237.06 mm vertical proxy in 200 × 125 × 250 mm. A matching custom box stayed out. A 213 mm microphone turned successfully. This is an estimated placement, separate from the older measured overhang.

[Preview controls](proof/preview.json) sent nothing during passive use. After a newer bag C selection the old bag B callback requested trip.edit and retained an old check. No automatic packed event was emitted. **Size finding superseded.** [Corrected rows](proof/corrected.json) on 40aa87b exclude both oversized items and the rigid tee while retaining the turned control. Declared-case disagreements dropped from 14/28 to zero at ecd0edf. The a743362 first-use adjustment passed 41 bag checks. No case persistence or physical fit follows. Require preserved IDs and mass. Retest the stale choice on the newer trip guard and clear it only after zero requests from an obsolete row. [Uncertainty guidance](https://analysisfunction.civilservice.gov.uk/policy-store/communicating-quality-uncertainty-and-change/) informs presentation only.

## Warnings

**05, 08, 10.2 · Correct feedback without undoing data fixes.** [Provider tests](proof/storage.json) improved 17/21 at f05ddc6 to 21/21 at 48dd23b. After invalid C then delayed B, A and the prior recovery copy survive without remount. Photo cases 26 and 28 now pass. At 814d21d, 26/29 pass. Three failed feedback checks do not establish stale image writes.

| Case | Proposed status from the current operation |
|---|---|
| 5 · Second restore supersedes first | Opened the second backup. The earlier photo restore stopped. Keep the original file. |
| 6 · The list changes during decode | A different list opened. Your photo was not added. Check the item before trying again. |
| 11 · Ownership ends | This tab is read-only. Your photo was not saved. Try again in the editable tab. |

Reverse after each interruption produces one accurate [accessible status](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html), including error → recovery → second error. A superseded picker must stay silent after a newer success. Require retained bytes through reopen and export.

## Print

**05U · Retire the ordinary Retry issue on 7d79bde.** [Label records](proof/labels.json) show empty selection after conflict and deliberate single-label export. A fresh store after denied reads still reopened with all 18 selected, zero files issued. Keep deliberate bulk printing fast. Require an explicit whole-sheet choice after recovery and verify the single shelf file contains no unrelated paths. [Microsoft print scope](https://support.microsoft.com/en-us/excel/quick-start-print-a-worksheet)

## Manual

**07 · Keep model checks.** Synthetic task counts retain the old task after a model switch on 814d21d. At 43640f5 a changed or mismatched model gives zero, valid undo restores one, but an untagged manual can still yield a task. Require explicit applicability or confirmation for legacy material. A shared document covering both models is a valid exception. Test replacement, undo and reload. [Manufacturer applicability example](https://help.horizonfitness.com/hc/en-us/articles/47019960556564-Running-Deck-Belt-Lubrication-for-Silicone-Surfaces-ONLY). No equipment procedure is inferred.
