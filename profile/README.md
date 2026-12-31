# Apartment profile

Run `node ledger/build.mjs <new-output-folder>` and start the packaged server. The static `web/` demo uses its own sample data. A built app without this profile falls back to the demo layout. Never replace a profile on an existing ledger without checking room, place and fixture IDs.

- `layout.json` supplies metre-scale rooms, wall and window openings, door positions, viewpoints and furniture. Its profile ID is used by the safety and passport features. The release caption omits the street address. Geometry is a reconstruction and is unsuitable for construction or clearance decisions without measurements.
- `interior.js` builds the detailed furnishings. `outside.html` contains a separate courtyard camera and the apartment mesh. Its transformation table is keyed by furniture IDs. If geometry changes, check indoor and outdoor views together.
- `sun.mjs` estimates daylight for three rooms at city-level coordinates in UTC+5. Dates are local calendar days, time is minutes after local midnight. `weather.json` supplies the matching city-level weather query. Orientation, heights and obstruction geometry are estimates.
- `yard.json` contains the local street and building geometry, repeated in the sunlight and courtyard views. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Keep the attribution with derived distributions.

The package contains neither the household database nor a snapshot of its contents. Run `node --test profile/model.test.mjs` to check IDs, mesh references, the courtyard and daylight without a network connection.
