# Sortit R&D — Packed-clothing compression

Model each pack as a compressible bulk stack. Use a measured, monotone force–travel curve for the demo's lid area, container, and packing method. A single fabric thickness or spring constant misses the change in stiffness as the stack compacts.

## Primary evidence

- **Fabric stiffens as it compacts.** Alimaa et al. measured distinct compression regions in plain and rib knits. The slopes varied with yarn and knit structure. Hu and Newton fitted a nonlinear pressure–thickness relation to low-load woven cotton data using a relatively firm core and compressible surfaces. These are fabric-scale tests. [Alimaa et al. (2000)](https://doi.org/10.4188/jte.46.7), [Hu and Newton (1997)](https://doi.org/10.1080/00405009708658548)
- **Stacking and hold time matter.** In dry woven composite preforms, Yousaf et al. measured lower thickness per ply in six-layer stacks than single plies at the same pressure, and further thinning during pressure holds. This supports testing nesting and dwell in garments. Numeric results apply to the preforms studied. [Yousaf et al. (2021), §3.1 and Fig. 4](https://doi.org/10.1016/j.compstruct.2021.113676)
- **Recovery depends on history.** Asanović et al. recorded stepped compression and recovery in organic cotton double jersey. A packaging patent also reports further residual volume loss on a second press cycle for stacks of three folded cotton T-shirts at roughly 19–23 MPa. The patent measures industrial compaction and gives no low-load garment-stack curve. [Asanović et al. (2026), compression method](https://doi.org/10.1177/15589250261478089), [US 2007/0245692 A1, ¶¶25–27 and Fig. 6](https://patentimages.storage.googleapis.com/33/09/93/ae39a8bf216708/US20070245692A1.pdf#page=10)

## Demo model and uncertainty

Record seated stack height H0 at a specified light preload. For plate gap h, compression x = H0 − h. Tabulate measured compressive force F in newtons against x in metres and linearly interpolate between monotone knots. Define zero force once separated and measure the approach to preload if that part of closure matters. Flag travel beyond the measured interval. With a constant platen area A in m², P = F/A gives nominal pressure in pascals for reporting. A different contact shape or confinement needs its own calibration.

Start with the first loading curve. Add a continuous unloading branch only if rebound matters and data resolve it. Verify a closed cycle returns no more work than compression supplied. Treat the highest measured compression as an endpoint with finite thickness. The true limiting thickness, material exponent, damping, and recovery time remain unidentified. Keep curves separate by fill and packing style. Use replicate spread to show uncertainty.

## Dummy calibration

1. Use a rigid flat platen, a tared force gauge or scale, and a ruler or displacement gauge. Measure gap at opposite edges to catch tilt. Match the demo footprint, sidewalls, liner, and venting. Check that the platen moves freely and take an empty-fixture baseline.
2. Test folded cotton tees, loose mixed clothing, and a bulky pack such as fleece or towels. Record dry mass, garment count, arrangement, platen area, and seated height. Rebuild each pack three times with the same packing instructions.
3. Step from seating through the intended demo range, then unload through the same steps. An illustrative low-load grid is 0.1, 0.25, 0.5, 1, 2, and 5 kPa, equivalent to 1–50 N across a 100 × 100 mm platen. Choose steps within the fixture's rated range, with more points near seating. At each step record force and gap after 5 s. At peak load, also log gap after 30 s. Repeat one cycle on each pack and record recovery at seating load after 60 s. Log actual timings.
4. At each load, take the median seated-height reduction across the three rebuilds and retain the min–max spread. Invert the resulting travel–force pairs for the demo. Check a separately rebuilt pack at intermediate loads and compare predicted gap and peak force at the intended closure. Report errors in mm and N alongside repeat spread. If packing differences dominate the prediction error, retain separate profiles. These checks tune the demo interaction.
