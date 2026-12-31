# Phrase desk · 02.8

Keep existing capture. Test a review prompt for a few risky constructions before changing product behavior. This standalone desktop trial runs two parsers on the same synthetic Russian phrase. Its English controls edit the preview only. No inventory connection, receipts, trip changes, audio, analytics, model download, remote calls or persistence.

## Run from the repository root

Use Node 24, Python 3.10+ and a modern browser supporting JSON module imports. Serve the repository root on an available loopback port. A static server delivers local modules, fixture, fonts and styles. Parsing runs inside the page. No server logic or WebGL required.

Chrome 160 checks JSON module loads against the connection policy. `connect-src 'self'` permits requests to the same loopback origin. The trial uses this for [room-trip.json](../../../contracts/v1/room-trip.json) and [lexicon.json](lexicon.json) only. The policy limits origins, not file types. External requests and form submissions remain blocked. Verify that the network log shows only local resources and that editing the input sends no requests.

```sh
node --check research/02r/08-intent/ui.mjs
node --test --test-concurrency=1 research/02r/08-intent/intent.test.mjs
node --test --test-concurrency=1 "capture/*.test.js"
python contracts/v1/check.py
python -m http.server 8248 --bind 127.0.0.1
```

Open [Phrase desk](http://127.0.0.1:8248/research/02r/08-intent/). Use synthetic examples only. The page imports the repository's licensed [Manrope fonts](../../../web/fonts/) and existing JS modules in place. Input stays in page memory. Reset restores the first example. Undo reverses one edit, including Reset. Reload discards the working state.

1. **Doubt** compares the current cabinet proposal with a hold. Use `/` to select the phrase. Tab and Enter operate the controls. Edit the sample and check both panels.
2. **Cabinet only** must show `seen · head · cab`. Shelf 03 belongs to history. Turn on **Add cabinet 02**. Both readers now ask which cabinet. Choose **Shelf 03** from the menu to supply explicit numbers.
3. **Twin cables** shows two IDs. Choose the second cable label. Both readers should propose c02 only. Undo restores the ambiguity. **No destination** must still ask where after choosing one.
4. Compare **Two moves**, **Plan**, **Denial**, **Mixed signals**, **Correction** and **Search**. A mixed batch must withhold all trial events. Open **Challenge results** to inspect misses. Verify keyboard focus, errors, same-origin requests and no stored data separately in the browser.

## What is compared

The baseline imports [capture/index.js](../../../capture/index.js) and [whenSaid](../../../capture/notes.js) at b02ad84. It mirrors the eligibility check in [web/command.js lines 21–34](../../../web/command.js#L21-L34). Filter retired items and root places, remove recognized time expressions, then require every parsed row to be ready. Synthetic local time is fixed to 2026-01-14 21:00, matching the existing notes test. A ready set can be offered to the caller. The app also handles other intents, additions, manual choices, submission, reporting and receipts. This trial never invokes those paths. It skips long or multiline inputs on both sides, matching the caller's paste boundary. The production field can also accept typed input.

[contracts/v1/room-trip.json](../../../contracts/v1/room-trip.json) supplies obs2, the ambiguous utterance and cable IDs. [capture/index.test.js](../../../capture/index.test.js) supplies the approach to synthetic variants. The trial adds two cables, a camera, desk and optional cabinet with another shelf 03. [lexicon.json](lexicon.json) preserves machine vocabulary from capture/index.js, capture/index.test.js and capture/notes.test.js. [cases.mjs](cases.mjs) recombines those tokens into labeled examples. The UI and tests share the same comparison code.

The trial accepts one to four explicit sightings or completed moves joined by periods or semicolons. It requires a complete item match, one destination matching the named parent and an allowed verb. Only a seen proposal can emerge. Repeated IDs, dates, uncertain language, unrecognized qualifiers or a failed clause hold the batch. A cable choice rewrites the subject and reruns the comparison. Neither side takes a remembered shelf as evidence for a new cabinet sighting.

Home Assistant documents [sentence templates, alternatives and named lists](https://developers.home-assistant.io/docs/voice/intent-recognition/template-sentence-syntax/). We use closed item and destination lists to make unmatched words consequential. The [Larson et al. abstract](https://aclanthology.org/D19-1131/) reports difficulty identifying out-of-scope queries despite good in-scope performance. This motivates a separate abstention measure. That paper did not test these rules or this language task. Search was unavailable. Bounded direct requests returned the reference page and the ACL abstract, with the ACL transfer timing out after the abstract.

## Results and counterexamples

Development set of 40 hand-labeled synthetic batches, deliberately skewed toward hazards. One correct batch requires all expected event kinds, item IDs and places in order. A false-ready batch proposes events against a hold label or an incorrect complete set. A missed batch fails to reproduce an expected set. These are proposal-policy disagreements, never measured writes or rates for real users.

| Reader | Correct of 13 expected | Misses | False ready of 27 holds |
| --- | ---: | ---: | ---: |
| Current capture gate | 13 | 0 | 15 |
| Explicit moves | 11 | 2 | 0 |

The first trial caught 10. Adding destination-first syntax recovered the word-order case on this same set. There is no independent accuracy estimate. All 371 generated single-token insertions at boundaries of accepted single observations were held. They reuse the same examples and include negation, uncertainty, future markers, unknown numbers, markup and invisible text.

**Held-out shelf regression, separate from the 40 cases.** A reviewer found that the trial and current capture both proposed s03 for an unnumbered shelf when only one shelf was listed. A single catalog entry cannot prove which shelf was meant. The trial now asks for a shelf number even under a named cabinet. The separate regression checks two grammatical forms and both word orders. Numeric 3 or 03 and the ordinal third resolve only when unique. With two cabinets, specify the parent. Unavailable 04 holds the entire batch. The test also checks that a valid neighboring move stays held when the shelf number is missing. This failure prompted the revision and cannot serve as independent validation of the fix.

**Strongest objection.** The current reader correctly expands three items sharing one action. The trial withholds all three. It also misses an explicit location stated with “now” and no supported verb. Holding dated observations, an explicit request for all cables or two mentions of one item is a conservative policy choice. Current capture intentionally supports dated and bulk proposals. Conversely, in **Negative scope** a negated destination yields a current proposal. **Off by one** can resolve an unavailable cabinet number to the only existing cabinet. Review those specific mismatches first.

The trial knows a tiny fixture vocabulary and shelf number 03. It has no general morphology, pronunciation handling, conversational memory, implicit subject, quantity tracking, loan or attachment semantics. A well-formed sentence can still describe a hypothetical, stale or incorrect sighting. No text parser verifies physical presence. The setup tests neither persisted history nor the outbound and return workflow.

**Reversal rule.** Retain this as a research candidate only while it proposes zero incorrect batches and reproduces at least 75% of positive cases, with no shelf leakage, partial batch event or implicit trip credit. Repeat on an independently written synthetic set including reordered clauses, duplicate names, realistic timing, negation and corrections. Drop or narrow the rule on any breach. Keep the current product until a separately reviewed comparison shows that fewer unsafe proposals justify extra clarification and preserves existing product flows.
