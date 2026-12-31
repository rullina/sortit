# Photo identity boundary

## Expected before execution

- Given two items named Head, selecting either ID and a synthetic toy picture must request one attachment to that ID only. Allow the same explicit action on an uncategorized item with an unfamiliar picture. Cancellation must issue no request.
- If a creation is voided and the ID reused during decoding, the old callback must never attach to the replacement. A new picker may attach to it. No callback may infer an item from pixels, submit an inventory or trip report, or change quantity.
- The independent contour trial must stay off before opt-in. Check a known upright head, an equal-outline toy, a tilted head and a tape roll with the head's tint. Never accept a class suggestion, high overlap or color as evidence of a particular unit.

## Results

Keep the explicit item selection and creation guard. Hold any claim that the picture identifies a unit. [R07–08 and R11–13](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/docs/REQUIREMENTS.md) require independent evidence for a part and verification of a model. [W03 and W06](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/docs/WORKSTREAMS.md) separate proposals from trip checks.

All five pins routed the same toy to unit-a or unit-b according to the selected Head card. Each attached the tape roll to the uncategorized item when explicitly chosen. An empty file list issued no request. The mock recorded zero report/send calls in all 30 attachment cases.

| Card and storage pin | Old decode after unit-b reuse | Fresh picker on replacement |
| --- | --- | --- |
| PR7 [card](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/web/views/cards.js#L41) · [store](https://github.com/rullina/sortit/blob/b02ad84e156ed08c2378ecfe03654754c925d2fa/web/photos.js) | One stale put, thumbnail visible by reused ID | One put to the same room/unit-b key |
| f05ddc6 [card](https://github.com/rullina/sortit/blob/f05ddc6b774f60e6f883da8f83eab5bbca84d433/web/views/cards.js#L54) · [store](https://github.com/rullina/sortit/blob/f05ddc6b774f60e6f883da8f83eab5bbca84d433/web/photos.js) | No put or thumbnail | One put keyed to new owner |
| 35eb273 [card](https://github.com/rullina/sortit/blob/35eb273b6202bb6c43211670fd05a8c2ba44a625/web/views/cards.js#L41) · [store](https://github.com/rullina/sortit/blob/35eb273b6202bb6c43211670fd05a8c2ba44a625/web/photos.js) | No put or thumbnail | One put keyed to new owner |
| 9dece67 [card](https://github.com/rullina/sortit/blob/9dece67492d30e7974b9251c05e0d36b331f9937/web/views/cards.js#L41) · [store](https://github.com/rullina/sortit/blob/9dece67492d30e7974b9251c05e0d36b331f9937/web/photos.js) | No put or thumbnail | One put keyed to new owner |
| 814d21d [card](https://github.com/rullina/sortit/blob/814d21da03540d65eb44ef5daa3eefd5fd6186b4/web/views/cards.js) · [store](https://github.com/rullina/sortit/blob/814d21da03540d65eb44ef5daa3eefd5fd6186b4/web/photos.js) | No put or thumbnail | One put keyed to new owner |

The four guarded pins used [home, generation, item ID, creation event ID]. This comparison cannot choose between their ordering or feedback changes. For the baseline failure, retain the guard and rerun the stale/fresh pair on the assembled browser build. After reload the stale image must be absent and a newly chosen replacement must survive only on the new owner.

The separate [trial](https://github.com/rullina/sortit/blob/04bf38cf3e2514baf5bd271b98bda9b0c8697ed0/research/02r/07-contours/trial.mjs) returned no result before opt-in or after reset. The [matcher](https://github.com/rullina/sortit/blob/04bf38cf3e2514baf5bd271b98bda9b0c8697ed0/research/02r/07-contours/match.mjs) suggested Tripod head at 1.0 overlap for both the upright head and the [toy replica](https://github.com/rullina/sortit/blob/04bf38cf3e2514baf5bd271b98bda9b0c8697ed0/research/02r/07-contours/samples.mjs). The upright positive is a reference self-match. The 23° head at 0.92× scale and same-tint tape both abstained at 0.55161 and 0.53953 respectively. Nearest color chose the head for the tape. A higher overlap threshold cannot separate the toy. Keep suggestions optional and require explicit unit selection. Reconsider model suggestions only with independent variant evidence that separates the toy while retaining the original head. Even a correct model cannot distinguish two identical units.

## Reproduce

Set SORTIT_QA_SRC to the absolute snapshot root containing pins.json and each short-hash directory. Run `node run.mjs` with Node 24. A successful exit reproduces 35 cases including both counterexamples. JSON goes to stdout.

The harness imports the trial, extracts each Photo function, invokes its actual file input onChange and wraps keepPhoto to record calls. It checks the ItemCard binding in source. It supplies a connected input, no dialog, no-op hooks, a mock store and sync, simulated decoder/canvas, object URL and successful in-memory request/transaction callbacks. During decode the fixture calls the pinned inventory appendAll with a void and replacement creation. Both must be accepted and project a replacement owner. This exercises owner lookup with generated labels and test IDs. The matcher and picker share fixtures only. No real browser, file encoding, storage durability, privacy audit, warning checks, photo persistence or packing confirmation was tested.
