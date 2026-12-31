# Sortit consolidation · December 2026

This integration includes the web product from [PR 7](https://github.com/rullina/sortit/pull/7), the December packing fixes, the personal ledger and the home profile. Historical workstream decisions remain in [the original review](ASTRA-STATUS.md). Shipping source does not certify historical recovery or multi-writer experiments.

## Reproduce the checks

Run from a clean checkout with Node 24. The tests build into temporary directories, exercise the local service with synthetic data and stub external vision responses.

```sh
node --test --test-concurrency=2 "{capture,care,equipment,inventory,scene,trips,web,packing}/*.test.js" "web/*/*.test.js" "packing/*/*.test.cjs" "ledger/*.test.mjs" "ledger/tests/*.test.mjs" "profile/*.test.mjs"
python3 contracts/v1/check.py
python3 research/sorting/compare.py
python3 research/workers/verify.py
python3 research/verify-archive.py
node --test "research/02r/**/*.test.mjs" "research/02r/**/*.test.cjs"
```

## Desktop acceptance sample

Use a clean profile and a separate SQLite database. The server's default launch path opens the current user's records. For a disposable Windows session, set `LOCALAPPDATA` to a new temporary directory in the test process only. Confirm port 18741 is free before starting the test app.

1. Check the eight rooms and the noon default. Compare a summer courtyard flyover with the indoor layout.
2. Save a synthetic camera at ₽12,500. Reload and verify the name and price. Open the apartment passport. A new database should not prefill the street address.
3. Check that all seven safety points are available and selecting the kitchen marker opens its details. Inspect the console for errors.

The three desktop images in the root README show these views on a synthetic ledger. They illustrate the interface. They do not validate physical dimensions, sunlight accuracy or real sensors.

## Data boundaries

The six profile assets reproduce the embedded model and its neighbourhood. The public caption keeps city and floor. The release omits the private, separately hosted tour, its downloadable export, household databases, real photos, local backups, credentials, caches and automation profiles. The street geometry can still be recognizable. See [map attribution](../profile/README.md).

## Concurrent writers

The [desktop regression](../ledger/tests/writer-race.test.mjs) sends competing edits from the same revision for an append, an inventory card and a passport card. One request succeeds and one returns HTTP 409. Reopening the SQLite database twice must preserve the accepted data. A rejected editor must reload the latest revision before retrying.

The separate browser demo has no equivalent cross-tab transaction. In an interleaving model both writers acknowledged a save while only one record survived reopening. Use one tab for the demo and use the desktop ledger for durable inventory. See [historical replays](../research/workers/replays/README.md) for the other fault models.

## Archive checks

Use a full clone for the catalog check. It verifies the original experiment revisions against the ancestry of HEAD. The [research archive](../research/archive-2026/README.md) is a frozen set of original deliverables. Its [checksums](../research/archive-2026.sha256) verify local file contents, independent of external links. [Scope and exclusions](../research/archive-2026/ARCHIVE.md) include legacy diagnostics and third-party assets.
