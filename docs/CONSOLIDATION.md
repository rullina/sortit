# Sortit consolidation · December 2026

This integration includes the web product from [PR 7](https://github.com/rullina/sortit/pull/7), the December packing fixes, the personal ledger and the home profile. Historical workstream decisions remain in [the original review](ASTRA-STATUS.md). Shipping source does not certify historical recovery or multi-writer experiments.

## Reproduce the checks

Run from a clean checkout with Node 24. The tests build into temporary directories, exercise the local service with synthetic data and stub external vision responses.

```sh
node --test --test-concurrency=2 "{capture,care,equipment,inventory,scene,trips,web,packing}/*.test.js" "web/*/*.test.js" "packing/*/*.test.cjs" "ledger/*.test.mjs" "ledger/tests/*.test.mjs" "profile/*.test.mjs"
python3 contracts/v1/check.py
python3 research/sorting/compare.py
```

## Desktop acceptance sample

Use a clean profile and a separate SQLite database. The server's default launch path opens the current user's records. For a disposable Windows session, set `LOCALAPPDATA` to a new temporary directory in the test process only. Confirm port 18741 is free before starting the test app.

1. Check the eight rooms and the noon default. Compare a summer courtyard flyover with the indoor layout.
2. Save a synthetic camera at ₽12,500. Reload and verify the name and price. Open the apartment passport. A new database should not prefill the street address.
3. Check that all seven safety points are available and selecting the kitchen marker opens its details. Inspect the console for errors.

The three desktop images in the root README show these views on a synthetic ledger. They illustrate the interface. They do not validate physical dimensions, sunlight accuracy or real sensors.

## Data boundaries

The six profile assets reproduce the embedded model and its neighbourhood. The public caption keeps city and floor. The release omits the private, separately hosted tour, its downloadable export, household databases, real photos, local backups, credentials, caches and automation profiles. The street geometry can still be recognizable. See [map attribution](../profile/README.md).
