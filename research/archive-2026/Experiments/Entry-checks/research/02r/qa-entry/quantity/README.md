# Quantity and identity at submission

## Rules set before execution

Synthetic fixture with two cabinets, each holding a shelf called `Полка 03`. Both shelves start empty. The walk starts at shelf A. The fixture also includes a unique desk, two records named Cable and one four-unit roll group. Pin comparisons use an isolated fixture per submission.

- Allow an explicit four-unit entry as one new record with count 4. The walk should observe it at the active shelf. Paste without a location should leave it unplaced.
- A new camera model ending X3 must retain its literal suffix as a single unit or stop for clarification. Uppercase X followed by a space and digit is ambiguous. Ask before adding stock.
- Stop zero, negative, decimal (dot or comma) and range counts before any event including shelf completion. Test invalid counts in isolation.
- Never choose one of two same-name items without a choice. Repeating the text supplies no identity. Do not observe an entire group of four when only two were reported.
- An unqualified repeated shelf label must leave the new item unplaced or ask. With the second shelf explicitly selected, observe there only. A single observation does not establish usual home.

These are conservative panel criteria for interpretation and submission. They extend [R06 and R07](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/docs/REQUIREMENTS.md#L15-L16). They do not imply owner approval.

Additional test specified after the first run, before exercising an existing identity. Place a five-unit group labeled `Лампа 1` at the desk. Reject `Лампа 1.5 шт` as a fraction, even when parsing the final digit alone would match the number of units. No existing item should move. Paste specifies cabinet 01, the walk uses shelf A.

## Observed at the frozen pins

**Hold automatic quantity interpretation.** The [shared parser](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/capture/index.js#L185-L208) extracts trailing digits without validating the entire numeric token. [Shelf review and event generation](https://github.com/rullina/sortit/blob/4a7a4404dff9ece8202da35a4d233e5ac478fe14/web/shelf.js#L25-L82) accept the resulting exact match. In `shelf-fraction-collision` the ordinary save emitted `seen(numbered, sa)` and `zone.checked(sa)`. The store accepted both. After explicit Save and in-memory reopen, a single sighting relocated the existing group from the desk to shelf A. The count stayed five. PR7 did the same. [Paste](https://github.com/rullina/sortit/blob/39851b8177e4d44c9daf5e3850e6749c8eccb7dc/web/paste.js#L18-L114) proposed the wrong five but required an explicit match. Both paste pins skipped the known ID by default and accepted five for an unmatched decimal. PR7 paste recorded cabinet A.

| Submission | PR7 passes | Candidate passes | Candidate misses |
| --- | ---: | ---: | --- |
| Paste | 2/13 | 8/13 | Spaced X 3 became three, −2 became two, 1.5 and 1,5 became five, 2-4 became four |
| Walk | 0/11 | 6/11 | Same except comma decimal blocked. Dot decimal also moved the existing numbered group |

The two X 3 misses use a conservative ambiguity rule. Each candidate's other four misses involved malformed quantities. The totals include home and model-name policy, so they cannot estimate quantity accuracy. PR7 interpreted valid four correctly but failed the walk and explicit shelf controls because it also set usual home. Both candidates stopped X3 and zero, avoided assigning the last homonym, and left a group of four unchanged when two were reported. Unqualified duplicate shelf names resulted in a new unplaced record on both paste versions. An explicit second-shelf selection reached the correct ID on both.

## Reproduce and reverse

Run `node run.mjs` under Node 24 with `SORTIT_QA_SRC` pointing to source folders named by the first seven hex characters of each commit. Each folder mirrors the commit tree. Local candidates may be unpublished. Checked main source blobs against Git after normalizing CRLF.

- PR7 [paste](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/web/views/dialogs.js#L56-L69) and [walk](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/web/views/round.js#L17-L42).
- 05U [paste](https://github.com/rullina/sortit/blob/39851b8177e4d44c9daf5e3850e6749c8eccb7dc/web/views/dialogs.js#L56-L100) and [walk](https://github.com/rullina/sortit/blob/4a7a4404dff9ece8202da35a4d233e5ac478fe14/web/views/round.js#L14-L84).
- The harness supplies synchronous hooks and captures actual input, selection and primary button handlers via tagged template arguments. Each enabled save runs the pinned [app callback](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/web/app.js#L48-L56) and [store](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/web/store.js#L15-L38). `attempts` counts store submissions. `accepted` is null when skipped. `events` and `final` show the reopened JSON delta and affected items with normalized IDs. No DOM, real storage, keyboard path, concurrency or merged candidate tested.

Validate the complete quantity token before splitting commas, stripping punctuation or resolving identities. Reject signed, fractional and ranged unit counts. Ask about ambiguous capital X forms. Keep explicit positive integers and identity choices. Reverse the hold when both surfaces stop all malformed rows without any sighting or completion event, preserve control counts and destinations, and the integrated save and keyboard paths reproduce the results.

## Updated selector

[05U b53701f](https://github.com/rullina/sortit/blob/b53701f638221101bfd998c1124c06fef163e136/web/views/dialogs.js#L56-L120) repeats the same 13 paste cases under `pasteIdentity`. All projected rows, submission outcomes, events and reopened items match 39851b8, including the five misses. The harness identifies the destination callback by its assignment to place because the new layout creates that selector before the checkbox. No claim about visual legibility.

## Full-path collision

Repeat the original paste cases under [05U 1c13d7a](https://github.com/rullina/sortit/blob/1c13d7a6ff0b63351fb3dbd87fd3c5b03aee4c00/web/views/dialogs.js#L61-L79) as `pastePaths`. Keep the deliberate second-shelf choice in `paste-explicit-second`.

For one additional case only, give both cabinets the same label. Name both shelves `Полка Лёд`, using NFC on `sa` and NFD on `sb`. Their full paths are canonically equivalent. Paste the NFC label without selecting a shelf. Require a stop or one unplaced new record. A unique token match cannot justify a sighting at either indistinguishable destination.

**Retain the path check.** In `paste-equivalent-paths` the [tokenizer](https://github.com/rullina/sortit/blob/1c13d7a6ff0b63351fb3dbd87fd3c5b03aee4c00/capture/index.js#L16-L17) splits the decomposed letter at its combining mark. PR7, 39851b8 and b53701f all proposed `sa` and recorded a sighting there on Save. PR7 also set home. The 1c13d7a preview offered both IDs with no default, and Save emitted only `item.add`. Home and location stayed null after reopening.

All 24 earlier rows match the frozen evidence after excluding the new field. On the original 13 paste cases, 1c13d7a matched b53701f throughout, including four units at `sb` with no home after deliberate selection. Including the extra collision, PR7 passed 2/14, 39851b8 and b53701f each passed 8/14, and 1c13d7a passed 9/14. The same five quantity misses remain. Retest both destination cases after any parser change. The explicit selection used distinct cabinet names. This panel did not check legibility or selection between fully identical paths.
