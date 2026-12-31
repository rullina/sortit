# Entry QA · 02R

**Hold automatic location and packing changes on uncertain input.** With the stand already checked, adding one word of doubt to a report about the head left the same preview and still made the trip ready. Submit reproduced this on both legs and Save reproduced it outbound. The five tested sources include [06 4a951b3](https://github.com/rullina/sortit/commit/4a951b3312366b75bed77e9c175593ed24702962) and [10.2 814d21d](https://github.com/rullina/sortit/commit/814d21da03540d65eb44ef5daa3eefd5fd6186b4).

Keep the shared-bag safeguard in 06. The same affirmative report on 814d21d credits the default trip when two active trips share the bag. On 4a951b3 it changes inventory only. A positive single-bag statement, a deliberate cancellation and the released-writer refusal remain essential controls.

## Choose the evidence by action

| Panel | Boundary under test | Minimum change |
| --- | --- | --- |
| [Direct chain](chain/README.md) | Command through actual app selection, report conversion, acceptance and JSON reopen at a single revision | Ask before writing on doubt. Reject number conflicts. Require a separate acquisition choice. |
| [Quantity](quantity/README.md) | Paste or shelf Save through acceptance and JSON reopen | Validate the whole quantity before matching a label. Keep exact choices for colliding paths. |
| [Notes](notes/README.md) | Initial checkbox state and Save requests, then separate inventory replay | Do not convert a denied move into absence. Leave unregistered nicknames unchecked. |
| [Command](command/README.md) | Individual submit, click and cancel handlers with rejecting sinks | Preserve distinct searches and stock choices. Label ambiguous move targets explicitly. |
| [Trip credit](credit/README.md) | Recorded command events fed into standalone report producers and stores | Keep shared-trip protection. A sighting alone cannot establish a purchase. |
| [Travel phrase](trips/README.md) | Editable plan and explicit Submit through JSON reopen | Distinguish times from nights, ask about alternatives and clarify replacement of manual edits. |
| [Photo](photo/README.md) | Photo picker with mock decoding and storage, plus a disconnected contour trial | Keep explicit item selection and creation checks. An identical outline cannot establish identity. |
| [Phrase policy](phrase-policy/README.md) | Whole-batch proposals only | Keep the narrower trial as a source of challenges. Its vocabulary misses two assertions. |

## Reproduce offline

Use Python 3.10+, Git and Node 24.24.0. Run from this directory with a new output path outside the repository. Use one invocation at a time. No packages, browser, network or real records are needed.

```powershell
python replay.py "$env:TEMP/sortit-02r-entry-01"
python replay.py "$env:TEMP/sortit-02r-entry-02" chain quantity
```

The script reads exact Git objects from this repository. [Pins](pins.json) must exist locally. Some branches are unpublished. GitHub links identify file revisions and may be unavailable remotely. The script extracts a small source subset, runs panels serially and emits JSON. Asking for credit also runs command. Each scenario records the expected behavior, observed operations and a verdict. A clean exit means the fixtures ran and assertions held. Product misses remain visible in the results. A plus sign labels a synthetic composition. The direct chain uses no overlays.

All actions use synthetic data and in-memory stand-ins. No real keyboard dispatch, accessibility, physical check, browser persistence, simultaneous writers, network privacy, packaged build or user acceptance was verified. Counts combine distinct policies and include deliberately repeated examples. Do not aggregate them into a success rate. Start with the direct chain, then use the narrower panels to isolate causes and reversal tests.
