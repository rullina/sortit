# What the baseline actually does

PR 7, b02ad84e156ed08c2378ecfe03654754c925d2fa. Desktop, local, synthetic. Reproduce at this commit. All findings refer to this source, independent of concurrent fixes. Only local Markdown is proposed here. QA owns acceptance and a later integration must repeat the tests.

## Verification scope

- Run `python contracts/v1/check.py`, then `node --test --test-reporter=spec "inventory/*.test.js" "trips/*.test.js" "equipment/*.test.js" "care/*.test.js" "web/store.test.js" "capture/*.test.js" "scene/*.test.js"`. Node 24.24.0, fixture passed and 105/105 tests passed. Includes stand alone, independent head on both legs, reload, ambiguous capture, one-zone recovery and unknown treadmill. Excludes bag stress. HQ observed the intermittent solver failure at packing/solver.js:432. A clean subset cannot clear it.
- Check source paths against the pinned tree. HQ evidence at workers/01 includes baseline.log, doubt.log, replacement.log, clean.log and two clean-*.png captures. No personal profile, uploaded inventory or telemetry. The observed failures below are decisive even with the passing tests. No measured claim about people, physical protection, device safety or GPU speed follows.
- Hold input, viewport, local-only operation and starting history fixed for a future comparison. Include keyboard, flat view, reload and undo. For obs1→2 remove the old shelf, retain only cabinet. For obs3→4 and obs5→6 the head needs fresh evidence per leg. A simulation, a scan of the room or an unrelated sighting cannot settle it. Prefer the unchanged path on ties. Any false confirmation, loss of recovery or unexpected photo fails a trial regardless of speed.

## Three reproducible problems

### A. Conflicting evidence survives as packed

Follow trips/index.test.js:8–22 with fromFixture, prefix through obs4 for out or obs6 for back, the trip plan and the same departure snapshot on back. Append an accepted absent for head at front. Repeat from scratch for bag and cab. After every event JSON-serialize, parse and project. Read locate, trouble, check and depart for the relevant leg.

| New evidence | Observed on out and back | Required trial behavior |
|---|---|---|
| Not found in front or bag | doubt true, trouble lost, ready true, took includes head | Keep last sighting with doubt, reopen head, omit from took until confirmed |
| Not found in cab | no applicable doubt, ready true | Keep ready |
| Fresh packed at front | doubt false, ready true | Keep ready |

The problem is the conflict, not proof of physical loss. inventory/index.js:148–159 restricts doubt to relevant containment for a direct sighting. trips/index.js:69–77 ignores that doubt, while trouble at 137–141 uses it. Check explicit exceptions separately and preserve historic snapshots. Test a doubtful host and a doubtful attached part independently. Do not let an unrelated search create a conflict via attachment inheritance.

**Attachment correction, 13:55 UTC.** Replayed obs2, accepted attached(head, stand, out), packed(stand, bag, out), then absent. For an attached head, absent at cab, front or bag sets head doubt true in all three cases. For a missing stand only bag sets stand doubt true and the attached head still has no own doubt. All six cases still return ready and take both. A blanket test on the head's doubt alone would wrongly reopen a cabinet search and miss a contradicted host. Check the effective location against the reported place at each attachment link, then require a valid chain. Front is a narrower search than the whole bag. These are synthetic module outcomes, not a UI claim. See attachment.log and [the discrepancy review rationale](1.2.md).

### B. Old picture in a fresh backup

Desktop Chrome 160.0.8195.44, headless, 1440×900, reduced motion, isolated profile. Playwright fulfilled loopback requests from the research tree, blocked other hosts. Open /web/?flat. After photos.canKeep(), pass a 6×6 synthetic canvas blob to keepPhoto('head', blob). Confirm 41 items, one photo. In the actual menu choose data, clean start, confirm. Reload, open the data menu, download and parse the JSON. Result: 0 items, 48 events, photos contains head. The downloaded JSON contained the prior photo key. The probe did not compare image bytes. This does not demonstrate an upload. In the separate reset-to-example control there were 41 items, 164 events and the same key. The earlier privacy.log label says clean incorrectly for that control. Use clean.log for the true clean case.

Check web/app.js:140–141, web/photos.js:6–9,24–26 and web/views/dialogs.js:93–100,113. The image namespace follows the layout, the log can change generation. The menu already displayed one photo beside zero items, and text exports intentionally omit images. Full backups intentionally include photos and users may want undo. Bind photos to the appropriate inventory generation, retain prior images for deliberate recovery, distinguish never-initialized legacy records, and keep the existing count accurate for the selected inventory. Test old backups without photos, same-ID reuse, pending image loads, a second tab and interrupted writes before adopting a migration. An export filter on live IDs alone cannot resolve a reused ID. [Data minimization](https://www.w3.org/TR/privacy-principles/#data-minimization) and [export manifest precedent](https://docs.paperless-ngx.com/management-commands/#document-exporter).

### C. An apparently restored location reverses

Use web/store.test.js:12–21 memory adapter. Save the demo seed, readBackup(store.export()), then send seen(head,cab). Replace with the earlier validated events. Compare a writable adapter to one throwing on this replacement write only. Also createStore over the same storage to model reload. On the original store re-enable writes and send seen(cam,desk).

| Adapter | replace result | trouble | Head in memory / reloaded / after next successful send |
|---|---|---|---|
| Writable | undefined | null | s03 / s03 / s03 |
| Throwing | undefined | write | s03 / cab / cab |

web/store.js:18,38–40 and web/views/dialogs.js:95. This is a module fault injection. The dialog success path is a source observation. The ordinary send test catches persistence failure, but replace discards save status and changes generation before durable success. Test staging the write before swapping views, handling a failed recovery copy separately, and preventing photo import on failed replacement. Require a visible failure, retry or local export, original history intact and no false success. Keep the proven ordinary send path. [HTML storage failure](https://html.spec.whatwg.org/multipage/webstorage.html#the-storage-interface). [MDN storage policy](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria) describes best effort and notes eviction can be rare. This experiment measures no real-world incidence.

**Independent browser evidence.** Desk 08 ran the inverse location change in disposable Chrome on PR7. HQ/workers/08/03/quota-import.json and repeat/quota-import.json show the imported cabinet after a quota failure, a success notification and the previous shelf on reopening. The old durable generation survived. An ordinary edit instead showed a temporary-storage warning. This corroborates the replacement-specific problem. Desk 08 owns those receipts and retests.

## Which packing work is live

All four origin tips are ancestors of PR7, verified with git merge-base --is-ancestor. Compare the paths with git diff --stat origin/<ref> HEAD -- packing/pile packing/transport and read the adapter.

- w07/loose-pile b5f6521 contained loose garments. w08/shake-lab 322d3b0 added tilt and repeatable shake patterns. See packing/pile/README.md. The hand, car and toss presets are illustrative. They do not enter planner scoring.
- research/packing-transport 6504670 preceded simulation/cloth-turnover 4cb3aa4. The standalone transport planner now compares a shortlist with particle turns and can fall back to six-face ordering. See packing/transport/INTEGRATION.md:5–12. Distinguish these scored turns from the interactive shakes.
- web/bag.js:8–22,32–37 loads packing/things.js, solver.js and view.js. It uses item measurements or catalogue approximations. web/bags.js scales a bag shape, which cannot establish actual opening clearance. Neither ancestral inclusion nor screenshots demonstrate the web trip planner uses particle ranking. No engine swap, production transfer or packing confirmation is authorized here.
