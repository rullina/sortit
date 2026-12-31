# Tyumen sunlight sample

The original weather table, omitted here, contained 288 verified hourly rows for Tyumen, Russia (57.15° N, 65.55° E). All times are local, Asia/Yekaterinburg (UTC+05:00). Match `rows[].time` by local ISO string and `daily[].date` for sunrise and sunset. Keep the gaps between sampled dates.

| Local date | Sunrise | Sunset | DNI at 13:00 (W/m²) |
|---|---|---|---:|
| 2025-03-20 | 06:39 | 18:51 | 243.0 |
| 2025-06-21 | 03:41 | 21:37 | 646.1 |
| 2025-09-22 | 06:22 | 18:36 | 593.4 |
| 2025-12-21 | 09:15 | 15:55 | 0.0 |
| 2026-12-21 | 09:15 | 15:55 | 455.4 |

The recent sample spans December 18–25, 2026. Compare the two December 21 rows to see how weather changes the direct beam with nearly identical solar geometry.

- At 13:00, `dni` and `direct` average 12:00–13:00 in W/m² on sun-facing and horizontal surfaces respectively. Use `dni` for the beam. It already accounts for weather. Zero beam can still mean diffuse daylight.
- `sunshine` counts seconds above 120 W/m² DNI in that hour. `snowfall` totals new snow in cm. `cloud` (%), `temp` (°C at 2 m) and `snowDepth` (m) describe the timestamp. `weatherCode` uses WMO codes. All `visibility` values are null because the archive supplied none.

Weather data by [Open-Meteo](https://open-meteo.com/en/docs/historical-weather-api) (ECMWF / Copernicus), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Retrieved December 26, 2026. We selected dates and renamed fields. The JSON includes all five request URLs, units and source field names.

The default archive combines historical grid estimates. Recent values can change as delayed reanalysis arrives. No station readings or future forecasts are included. Local obstructions and window orientation require separate modeling.
