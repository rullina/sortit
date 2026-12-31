# Sortit S4 — portable packing list

**Passed one round trip and seven rejection cases** with Node.js 24.24.0. Run `node test.mjs` in this folder. [The module](packing.mjs) uses plain JavaScript and JSON. It reads and returns values in memory. No installation, app changes or stored state.

## Evidence

- The read-only Sortit example in `sorted/work/E.html` (lines 339–351, 513) uses `id`, `name`, `place`, `home` and an ordered departure manifest. `sorted/work/verify.cjs` (lines 33–38) already checks six-item packing and return. This test focuses on nested placement across file transfers.
- [The synthetic list](shoot.json) round-tripped with identical data, array order and stable re-export. Two “USB-C cable” rows stayed distinct. `spare` points forward to `pouch` inside `bag`. `spare-2` sits directly in `bag`. Item totals exclude bags and keep 5 pieces separate from 1.5 metres.
- [The tests](test.mjs) reject a second `spare` in `bag` with `Duplicate ID: spare` on both import and export. Both also reject a disconnected `pouch → case → pouch` loop, a self-loop, missing and non-bag parents, fractional pieces and unsupported feet.

## Limits and next step

Version 1 adds `kind`, `qty` and `unit` (`pc` or `m`). Each case-sensitive ID represents one object or unsplit lot. `place` names its immediate bag by ID. Only top-level bags use `null`. Optional `home` stays separate. Tested with small lists only. Different IDs for the same physical item require inventory reconciliation.

Next, map Sortit’s packed IDs to this format in a preview. Resolve IDs against the catalog, keep the connected `live` cable excluded, and apply only a fully validated list. Verify a valid import preserves departure order and a rejected one leaves the current manifest unchanged. UI integration remains untested.
