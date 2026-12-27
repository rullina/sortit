# W06 · Trips and returns

`fold(log)` builds trips. `check(inventory, trip, leg)` returns packed, missing and settled things. A leg only counts its own reports: an attachment or a packed mark from the way out proves nothing on the way back.

- `depart()` freezes the IDs that really went. Later edits of the plan do not change them.
- A removable part is flagged with `hostPacked` when its host is in the bag and the part is not.
- `trip.gain` adds purchases. `trip.settle` closes `used` and `gave`, keeps `lent`, `left` and `lost` open in `openEnds()`.
- `after.js` lists where things stay behind before leaving a stop (`sweep`), notices a trip whose time has passed (`overdue`) and a pause in the records (`silence`).
- `prepare.js` counts back from leaving: `prepare()` returns steps with the latest start, `conflicts()` finds trips that want the same thing or bag at the same time.
- `unpacking()` treats a thing as put away only after it was seen outside the bag.

Run `node --test 'trips/*.test.js'`.
