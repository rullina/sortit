# Pasted Notes | default Save

Compare [PR 7](https://github.com/rullina/sortit/tree/b02ad84e156ed08c2378ecfe03654754c925d2fa) and [05 phrase-safe](https://github.com/rullina/sortit/tree/f621495e8b7dd416f0424ffff194c1555ec4353b) on the same synthetic paste. Apply [R06–08](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/docs/REQUIREMENTS.md) and [W03](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/docs/WORKSTREAMS.md). Only the parser and its test changed between these pins.

## Prior criteria

Use the [synthetic v1 head and stand](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/contracts/v1/room-trip.json) with both last seen at s03. Add a second cabinet with a second shelf 03. Each paste starts fresh.

- Expect one head sighting for a definite move to the bag, a registered alias, a unique cabinet without a shelf, or an explicit cabinet and shelf pair.
- Preserve a second affirmative clause after a denial and a valid observation before a denied refinement. A correction may ask or use only its explicit replacement.
- No default event for denied moves, doubt, plans, questions, bare colliding shelf names, unknown shelf numbers, or unregistered nicknames. A proposed new item needs a deliberate decision.
- An explicit failed search at s03 can report absence there. A denial of moving something to a bag cannot. Searching a different place cannot discredit the last sighting at s03.
- Disabled Save and cancellation must request nothing. Score event kind, item ID, place ID and multiplicity. Hold either pin for any unsupported request, even if the downstream inventory would reject it.

## Result

Hold both for unrestricted default Save. PR 7 met 10 of 19 safety and action checks. 05 met 13. These are constructed challenges, with no prevalence estimate. The [05 parser](https://github.com/rullina/sortit/blob/f621495e8b7dd416f0424ffff194c1555ec4353b/capture/index.js#L84-L177) fixed three specific denied destinations. It suppressed a denied bag, kept the bag when the front pocket was denied, and suppressed the bag for a joint stand and head denial. PR 7 resolved the explicit correction from bag to cabinet 02. The candidate skipped it as unclear, a safe omission scored as a pass despite losing the correction.

| Both pins | Actual default Save request | Minimum change and reversal check |
| --- | --- | --- |
| denied-verb, mixed | “I didn’t put the head in the bag” becomes a checked lost row and requests absent(head,s03). The mixed case also requests seen(stand,cab2). | Distinguish negated actions from failed searches. Require no request in the first case and only the stand sighting in the second. |
| failed-search-elsewhere | “I couldn’t find the head in the bag” also requests absent(head,s03). | Carry the searched place through Notes. Ask or limit absence to the bag. Preserve absent(head,s03) for an explicit unsuccessful search there. |
| shelf-missing | Cabinet 02 shelf 09 requests seen(head,t03), although t03 is shelf 03. | Exclude numeric conflicts before ranking. Hold the missing shelf. Keep both choices for bare 03, t03 for qualified 03 and cab2 for cabinet alone. |
| unknown | A new row has ready=false but is checked. It requests item.add(i1) with home=bag and seen(i1,bag). | Start unknown names unchecked until the user chooses to create or link. A registered alias must still request seen(head,bag). |
| doubt | “I think I put the head in the bag” requests seen(head,bag). | Preserve doubt across the comma. Ask before requesting the move. Preserve the definite bag sighting, cancellation, question and future controls. |

The [item and place scoring](https://github.com/rullina/sortit/blob/f621495e8b7dd416f0424ffff194c1555ec4353b/capture/index.js#L35-L77) discounts conflicting numbers without excluding them. [Notes parsing](https://github.com/rullina/sortit/blob/f621495e8b7dd416f0424ffff194c1555ec4353b/capture/notes.js#L67-L76) promotes a single negated item to lost. The [form](https://github.com/rullina/sortit/blob/f621495e8b7dd416f0424ffff194c1555ec4353b/web/views/notes.js#L18-L35) selects complete new rows with places and uses the last known location for lost rows. The separate synthetic [inventory replay](https://github.com/rullina/sortit/blob/f621495e8b7dd416f0424ffff194c1555ec4353b/inventory/index.js#L91-L157) accepted all requested payloads with test event IDs. Each false absence kept the last sighting at s03 and flagged doubt there. It did not delete the item.

The same nickname with a registered alias matched the head. Without it, [guess](https://github.com/rullina/sortit/blob/f621495e8b7dd416f0424ffff194c1555ec4353b/web/guess.js#L17-L20) supplied its generic box appearance. The new row was visible, preselected and required Save. Requiring a separate opt-in is an extra policy choice.

## Reproduce

Point SORTIT_QA_SRC at the supplied snapshot root with pins.json and the two seven-character directories. Run `node run.mjs` on Node 24. JSON shows input, expected alternatives, parsed rows with checkbox state, enabled action, report payloads, separate replay and verdict per pin. A hold is a measured product result. Runner failures indicate missing code or broken test assumptions.

The in-memory loader preserves the Notes component body. It injects the pinned parser, inventory, formatting, clothing and guess modules, a fixed clock, deterministic ID, hook and template stand-ins, parented place options and no contacts. It reads checkbox and button arguments and calls the enabled Save callback with initial selections, except for the cancellation control. The report spy records requests and returns false. A separate appendAll call assigns event IDs and replays against a fresh synthetic log per case. No actual app.report implementation, storage, speech, browser interaction, trip effects or manual edits were tested. Retest the six failures and all controls in the assembled form before approval.
