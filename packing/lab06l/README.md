# 03-cut | Isolated packing trial

From the checkout root, run `node packing/lab06l/smoke.cjs` and `node packing/lab06l/cut.test.cjs`. Node 24.24.0, synthetic inputs, mm and g. The shared files match 7e7e749fd6ae9b3a986a606121af25b2e0b04799.

Start under the centered opening. Choose the smallest supported rectangle that fits, breaking ties by the tightest side and then the lowest base. Split the residual space into two strips and an optional top. Merge adjacent cuboids sharing a whole vertical face. Omit tops over fragile or first-use items. Replay through the shared validator. No folding, restraint model, safety rating or event writes.

Try both cut directions in each of three stable orders, largest footprint first, then support-capable items first by footprint or by required aperture span. Keep the most placed roots, with earlier passes winning ties. Seed is accepted but unused. Reserve 15% of the budget for validation and accounting. A voluntary early stop may yield a partial plan. The shared deadline is cooperative, so elapsed time may exceed it.

At 50 ms and seed 7, one smoke run completed photo, clothing, identical, adversarial, novel and nested. The 36-item stress case placed 29. The pinwheel test retained a real miss. A legal five-piece layout surrounds a central square, but the solver placed four and left the west bar. Partial results cannot prove infeasibility.

Keep production unchanged. Reject the trial for an invalid replay, lost ID, unresolved input reported complete, or physical move inferred from a layout.
