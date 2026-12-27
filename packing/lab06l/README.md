# 08-minimal | Cut with a support guard

Keep as a separate experiment. Base b02ad84e156ed08c2378ecfe03654754c925d2fa. Copied the trial from Cut 996fa776b1f9d684176536c64db01fdaa95d6f25, including the shared safety core 254fa3ae03965cdd7be2546b432f87dce3284f33. Only solver.cjs changed behavior (+9 / −3 lines).

Lines 30, 38–46 and 53 track soft roots, exclude any positive footprint overlap below fragile gear and prefer floor space for first-use or fragile roots. This covers merged supports and fragile descendants. A rigid plate over soft material still triggers the exclusion. It is conservative and can reduce geometric completion. The guard applies to declared root exteriors. There is no test of physical protection or stability.

Keep Cut's three orders, both strip directions, full-face merging and original scoring after floor preference. Final replay and identity accounting use the shared core. An extra descending longest-side order with footprint tie-break left the four held tile counts and all 96 new tilings unchanged. Removed it and reran the checks. Seed unused. Cooperative stop at 85% of budget leaves time for replay. External elapsed time can still exceed budget.

## Reproduce in packing/lab06l with Node 24.24.0

Run the first three checks locally. The optional comparison uses the original Cut directory and a directory containing the independent held.cjs and replay.cjs tools. Each comparison row reports status, placed roots, nested IDs and external ms for Cut then this experiment.

~~~powershell
node smoke.cjs
node cut.test.cjs
node minimal.test.cjs
node compare.cjs ../../../06L-03-cut/packing/lab06l $auditDirectory
~~~

## Supplemental results, 2026-12-27 15:37 UTC

Single sequential comparison at 50 ms, seed 7. No changes to the frozen benchmark. All 286 calls across both solvers passed independent replay and input equality. Strict candidates require external elapsed time below 50 ms. No speed claim.

- Core checks 102, containment probes 16, solver outputs 32, support and floor cases 7 passed. Zero-budget support cases returned timeout.
- Photo retained eight roots plus one nested camera and placed the protected head on the floor. Clothing retained eight roots and put the first-use shell on the floor. The original Cut placed the head above soft cables and the shell above a towel.
- Strict candidates on the 40 original inputs dropped from 17 to 16. The sole change was held-rotated-column. It requires a fragile lid on a full-width soft pad. Exclude that arrangement under this trial's stricter rule. In the seven support cases the same exclusion reduced seven completions to four, rejecting direct, mixed-bridge and nested-fragile loads. Rigid controls passed.
- Both solvers completed 48 two-column and 48 three-column layouts. These simple fixed-height inputs do not establish general performance. Held tiles 83, 521, 1741 and 2579 still placed only 4, 5, 8 and 9 pieces respectively. The pinwheel placed four of five and left west. Stress placed 29 of 36. Partial results never establish infeasibility.

Keep production unchanged. Reject adoption on invalid replay, missing IDs, soft overlap beneath fragile gear, unresolved completion or any inferred trip event. Preserve the baseline for comparison.
