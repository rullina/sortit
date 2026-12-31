# Reproduction and source provenance

[Decision](../Decision.md) · [Source ledger](Ledger.md) · [Local source reader](Source.html)

## Portable CPU check

Extract CPU-check.zip into an empty folder outside any project. From the extracted folder run `node probe.mjs` with Node 24.24.0. The probe reads only the bundled engine files and notices, validates five SHA-256 digests, prints JSON and fails on an assertion. No installation, browser, account, server, remote asset or product dataset is required. [ZIP size and SHA-256](Archive.json) · [checked output](results.json) · [probe source](probe.mjs) · [pins](pins.json). An independent clean extraction produced the same JSON. The ZIP contains both engines and is intended for a local Node test only.

The setup uses the room shelf, bag front and bag rear camera positions from the 11G synthetic studio. Both implementations project world points, obtain rays, resolve ordered hits, store distinct instance colors, dispose one of two scenes and construct a replacement. The Babylon side uses NullEngine. Three uses CPU objects without WebGLRenderer. Clear window resolves to the front pocket. A head behind the window is selectable. Opaque rear resolves to bag body. Projection difference must stay under 0.01 pixel. No color pixels, actual device restoration, real movement or persistence are tested.

## Source-dependent checks

Use an offline checkout containing Git commit `b02ad84e156ed08c2378ecfe03654754c925d2fa`. Keep the checkout read-only. Run the following from a **copy** of this evidence folder. Replace REPO with the local checkout and VENDOR with the extracted ZIP's vendor directory. The inventory program regenerates Source.html and Inventory.json in the copy. The other checks print JSON. Compare their substantive fields to the linked receipts. A different Node or zlib release can change metadata or compressed size.

```text
node Inventory.mjs REPO
node Contracts.mjs REPO
node Draft.mjs REPO
node BagFailure.mjs REPO
node Boundary.mjs REPO VENDOR
```

- [Inventory](Inventory.mjs) reads pinned Git blobs. It matches top-level and view JavaScript lines containing Three symbols or named helpers, excludes tests and vendor code from the count, and separately lists consumer references. Static imports are sampled from single-line declarations. Dynamic scripts and globals require the manual ledger. The source reader clips long lines, elides localized text and links individual line numbers. The JSON preserves exact Git blob SHA-256 values. A link points to the first line of a cited range.
- [Contracts](Contracts.mjs) enumerates keys from the two returned object literals with placeholders for referenced values. It scans integrated bag calls under View and V. [Receipt](Contracts.json).
- [Draft](Draft.mjs) checks exact Git file digests before evaluating selected layout setup, draft handling, variant selection, Stage effects and the save reader in an isolated VM. [Receipt](Draft.json).
- [Bag failure](BagFailure.mjs) compares clean, failed-then-retried, and fresh module states with one synthetic bag and a stubbed solver. [Receipt](BagFailure.json).
- [Boundary](Boundary.mjs) checks the pinned merge utility hash, maps its bare import to the pinned Three file and runs the original batching and hit functions with a fixed ray. Babylon predicates use the bundled engine. [Receipt](Boundary.json).

## Other desks' inputs

The source snapshot, not the live network, determines this review. [Matched-64.csv](../../Matched-64.csv) is the HQ export of the two 02 blocks. Measured commits were Three `1d5b9f0077b69efcc2cf54fb6a5545b41200017e`, Babylon `02586c917e9f8cfa1482f69627e831e2d69cd8e7`, PlayCanvas `ef6db78dc3b8a729b516ffef360f4b4ea6fa69ac`, OGL `6afbc27054e53a4109210278956bb599e213ab20`. [Native-rays.json](Native-rays.json) is the 14:22 UTC 11G Node report. These are separate experiments.

The [11G file counter](Footprint.mjs) requires the original research tree layout. Run `node Footprint.mjs ROOT` only on an evidence copy. ROOT contains base, trees/11g-* and evidence/11G/vendor. The [snapshot](Footprint.json) records per-file digests. Compare hashes before comparing sizes. It records the available draft files at inspection, independent of later commits. The portable CPU check does not need these worktrees.
