# Packing | 3D bag that plans itself

This is the three-shape experiment. For six-face load comparisons and a turnover replay, start with the [transport report](transport/report.html) and [test instructions](transport/README.md). The solvers are independent.

Standalone page (Russian UI). A see-through backpack, cabin suitcase or sports bag that can be rotated. The solver folds soft things, squeezes them and chooses the place and loading order. Sample inventory, not the owner's records.

- `things.js` bags, sample things with sizes, weights and squeeze limits, fold variants and fold drawings.
- `solver.js` packing search. Runs in the page, in Web Workers and in Node.
- `view.js` Three.js scene. `app.js` list, steps, explanations. `presets.js` ready plans, made by `node make-presets.js`.
- `node verify.js` checks every ready plan for overlap, bounds, support and loading order.

Serve the folder over HTTP and open `index.html`. Three.js 0.160.1 loads from jsDelivr.

## Model

1. The bag is a 1 cm height map with rounded floor and ceiling. Each thing is lowered straight down, so the order can be carried out by hand.
2. Hard things are boxes and cylinders in allowed quarter turns. They need support under them. Nothing hard and heavy may rest on a fragile thing.
3. Soft things have several folds. They keep their volume, drape over bumps and fill hollows up to 3.4 cm beyond their own thickness. Pressing shrinks them towards a per-garment minimum.
4. The search is simulated annealing over order, folds and pressure. It minimizes left-out things first, then pressure, voids, unpadded fragile gear, buried travel items and bad balance. Finally pressure is lowered to the least that still closes.
5. Laptop sleeve, pockets, straps and the inside of shoes are assigned before the main space.

## Limits

The search is heuristic: it does not prove an optimum. Squeeze limits and sample sizes are estimates, not measurements. Real fabric, cases and zips differ. No owner measurements were supplied.
