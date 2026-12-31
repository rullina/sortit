# What changes when you fold a garment?

Open **fold.html** with JavaScript enabled. This separate illustration uses the Shelf method with a 50 ms budget and seed 7. It computes a new proposal on each change. No installation or network is needed. Reset or reload to discard edits. All starting measurements are synthetic.

The bag measures 440 × 320 × 110 mm inside with a centered 420 × 300 mm top opening. Available payload is 1,800 g. The 420 g parka and 175 g tee need clear access from above. A 225 g case holds a 650 g lens. The case and lens stay protected and retain their IDs. The lens counts once.

| Choose the parka state | Width × depth × height, mm | Expected proposal |
|---|---|---|
| Folded at startup | 235 × 180 × 111 | 1 mm too tall. Other items total 1,050 g |
| Compressed | 240 × 180 × 86 | All four IDs, three floor positions, 1,470 g |
| Plan as unknown | No active size | Unresolved parka. Other items total 1,050 g |
| Original | 500 × 290 × 95 | Too wide. Source dimensions unchanged |

Try switching to the tee and back while the parka is unknown. Select compressed again to reuse the stored reading. Change a side and leave confirmation blank. The prior reading is immediately retired. Supply three whole millimetre values from 1 to 2,000 per axis and confirm to use an entered exterior. Clear removes the active measurement. Loading the synthetic reading restores only that example.

**Check the source beside each measurement.** Synthetic identifies an example. Entered values stay unverified even when they match the example. A missing measurement stays unknown. The first prototype lost this distinction on re-selection. The revised prototype preserves it. The two linked JSON files record independent geometry checks before and after this change.

## Limits

The existing planner already illustrates a turned shirt with and without modeled volume reduction and excludes nested socks and protected cases from compression advice. This experiment asks a different question. Given three separately supplied exterior sizes, which layouts can be proposed and how can the user reverse that choice?

Only ordinary, independent clothing can change. Rigid, protected, fragile, nested and containing items keep their original exteriors. Fixed axes and unchanged mass and wrapping are assumed. No ratio, compression force, persistence, cushioning, closure or transport safety is inferred. No physical measurements were made. Check clearance by hand, especially at exact equality. A partial layout or timeout leaves feasibility open.

The author checked 37 measurement replays and 16 reading labels using a simulated browser interface. Independent CPU checks included the opening, payload, protected group, unchanged source, first use, malformed edits, clearing and zero time. No browser rendering, assistive technology, human trial, storage or trip integration was tested for this experiment.

The independent reviewer repeated all 42 geometry and state checks on the revised prototype. A further 21 source checks passed against the bundled script with a simulated interface. The source labels describe how the value was supplied. They cannot verify the measurement.
