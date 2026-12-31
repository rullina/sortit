# Sortit · Sunlight and maps

Open **Sortit.html → Daylight → Sun hours**. The table separates rays reaching the inner glass from rays reaching the floor. **Surroundings** shows ground shadows. **Fly outside** transfers the selected time, date, bearing and sky into the 3D scene. Manual changes in the flight use an illustrative sky.

## What we found locally

The street and entrance match a mapped apartment building. Its courtyard wall suggests an outward bearing near **136° southeast**. The assignment of the windows to that wall remains an inference. Compare **East · 90°**. The plan has no north arrow. The model starts on floor seven with a floor elevation of 18.5 m. Neither the exact elevation nor the position along the wall was surveyed.

The closest opposing apartment block has nine mapped levels. Our assumed location is about 37 m from its nearest footprint edge. A modeled 28 m roof uses 3 m per story plus 1 m. **Adjust height estimates** changes the simulation. Small changes can alter low-sun results. The 3D flight uses fixed estimated building geometry, a reconstructed balcony, schematic facades, vegetation, cars and a distant skyline.

## One experiment to try

Choose **Summer → Clear sky → 09:00**. Switch **Enclosed balcony** off and on. The rose room has two sets of glazing. Its outer slab can shade the inner window even in bright weather. Try winter at noon, then compare the neighboring building switch. A beam that strikes a wall may never land on the floor. Diffuse daylight is still possible.

Approximate clear-sky kitchen results for the default geometry, in Tyumen local time. The model samples every five minutes and counts at least 0.02 m². The times below are examples, not measured arrival times.

| Day in 2025 | Light on inner glass | Light on floor |
|---|---|---|
| March 20 | 06:50–07:20 and 07:25–15:35 | 08:10–15:00 |
| June 21 | 06:00–14:45 | 06:45–14:40 |
| September 22 | 06:30–15:15 | 07:55–14:50 |
| December 21 | 11:50–15:20 | No floor patch modeled |

For calibration, compare a real clear-day shadow edge with the viewer at the same local time. Check a second time on a different day before trusting the bearing or changing heights. Window reveals, sill heights, terrain, roof details, trees, curtains, furniture, reflections and glass transmission can change what you see.

## Data and reuse

- **Map.** We matched the building offline inside the [OsmAnd Tyumen regional extract](https://builder.osmand.net/osm-extract/russia_tumen_asia/). The file is dated December 1, 2026. The precise mapping cutoff is unknown. The local scene uses relative coordinates for 169 footprints and 112 road segments. Of those footprints, 69 have level counts and none has a direct height tag. Unspecified heights are placeholders. Map data by [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
- **Weather.** The [Open-Meteo historical archive](https://open-meteo.com/en/docs/historical-weather-api) supplied 288 hourly grid estimates for the four dates above and December 18–25, 2026. Archive fields include cloud cover, temperature, snowfall, snow depth, sunshine duration and direct radiation. Visibility was unavailable. Direct normal irradiance measures beam power on a surface perpendicular to it. The hourly value summarizes the preceding hour. The viewer interpolates samples. The slider offers a separate cloud illustration. No live weather connection or weather station at the window is assumed. Data by Open-Meteo, ECMWF / Copernicus, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Dates selected and fields renamed on December 26, 2026.
- **Sun.** The floor study uses [NOAA solar position equations](https://gml.noaa.gov/grad/solcalc/solareqns.PDF), Tyumen city coordinates 57.15° N, 65.55° E, UTC+5. Eight summer and winter checks differed by at most 0.21° from an independent orbital calculation. This checks the Sun’s position only. It does not verify the window or building model.

## Sites and examples

| Reference | Useful comparison |
|---|---|
| [ShadeMap](https://shademap.app/) · [Data limits](https://shademap.app/help/) | Compare shadows from buildings, terrain and trees. A building with no height may be shown as one story. |
| [Shadowmap](https://shadowmap.org/) | Explore a 3D exterior at different sun positions. Confirm the local buildings before relying on the view. |
| [Overture Explorer](https://explore.overturemaps.org/) · [Building fields](https://docs.overturemaps.org/schema/reference/buildings/building/) | Check height in meters, floor count, building parts and source. These fields are optional. |
| [GlobalBuildingAtlas](https://essd.copernicus.org/articles/17/6647/2025/) | Satellite-derived heights are a fallback. The study reports errors of several meters in many regions. |
| [Moscow Atlas](https://www.mskatlas.ru/sun.html) | A floor and facade selector helps isolate the effect of an opposing building. This example covers Moscow. |
| [Fora Space](https://fora-digitaltwin.ru/en/fora_space.html) · [Courtyard demo](https://fora-digitaltwin.ru/en/demo.html?scene=space-sunlight&v=20260906-2) | Change the season and time on a neighborhood scene. |
| [FloorTo3D](https://floorto3d.com/sunlight-simulator/) | Watch light move through a floor plan. The indoor model omits surrounding buildings. |
| [Košice apartment study](https://www.mdpi.com/2071-1050/13/6/3106) | Researchers compared balconies and enclosed loggias in cloudy conditions. Their findings motivate testing the balcony separately. |

These examples informed the design. They do not certify the Tyumen scene. Keep the prototype private because it embeds apartment photos and map geometry.
