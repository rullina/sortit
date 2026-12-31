# Sortit | Will direct sun reach this window?

**Start with a point on the glass.** Compare the Sun’s path with the skyline seen from that height, then check the balcony. Show local time intervals and the reason for each shadow. Keep **sun on the pane**, **sun on the floor** and **general room brightness** separate. A shaded room can still receive diffuse daylight.

## Tools to try

| Task | Practical choice and limits |
|---|---|
| Compare floors in Moscow | [Moscow Atlas](https://www.mskatlas.ru/sun.html) offers a facade and floor picker, seasonal timeline and **Influence** comparison. Remove one neighbor virtually and see which intervals return. Its 10-minute model omits balconies, terrain, trees and clouds. Compare the same facade on two floors first. |
| Check other cities | [Shadowmap](https://app.shadowmap.org/) lets visitors scrub today without registration. [Home](https://shadowmap.org/use-cases/home-buyers) adds other dates, floor markings and a first-person window view, advertised from €8.33/month. Check [billing options](https://shadowmap.org/pricing). Russia is absent from its published high-detail list. Verify local geometry. |
| Inspect surrounding shadows | [ShadeMap](https://shademap.app/) models buildings, trees and terrain by date. Zoom out to include distant blockers. **Missing heights default to 3.1 m**. Premium survey data is sold per km² where available. Russian availability and price remain unverified. A ground shadow alone cannot establish upper-floor exposure. [Model and limits](https://shademap.app/help/) |
| Read the Sun’s path | [SunCalc](https://www.suncalc.org/) shows azimuth, altitude and shadow length. Check the selected date, local time and time zone against [NOAA](https://gml.noaa.gov/grad/solcalc/). Supply the skyline separately. |

## Find the neighboring roof height

1. On [OpenStreetMap](https://www.openstreetmap.org/), use [Query features](https://wiki.openstreetmap.org/wiki/Query_features_tool) on the facing wing. Prefer [`height`](https://wiki.openstreetmap.org/wiki/Key:height), which includes the roof. [`building:levels`](https://wiki.openstreetmap.org/wiki/Key:building:levels) counts above-ground floors excluding roof levels. If necessary, assume 3 m per floor plus roof allowance and label the estimate. Check [building parts](https://wiki.openstreetmap.org/wiki/Simple_3D_Buildings) for stepped roofs.
2. In Russia, [2GIS Pro](https://docs.2gis.com/en/pro/data/built-in/buildings) documents floor counts. The [2GIS Places API](https://docs.2gis.com/en/api/search/places/examples/additional) requires extra permission for `items.floors`. No free nationwide coverage was verified.
3. Worldwide, click the footprint in [Overture Explorer](https://explore.overturemaps.org/). [`height` in metres, `num_floors`, `has_parts` and `sources`](https://docs.overturemaps.org/schema/reference/buildings/building/) are optional. An OSM-derived record repeats the same evidence.
4. Use [GlobalBuildingAtlas](https://tubvsig-so2sat-vm1.srv.mwn.de/) for a rough fallback. The [study](https://essd.copernicus.org/articles/17/6647/2025/) used 2019 imagery and reports 5.5 m global root-mean-square height error. Individual roofs can differ more. The [project](https://github.com/zhu-xlab/GlobalBuildingAtlas/blob/main/README.md) limits its viewer to visualization and lists height and LoD1 data under CC BY-NC 4.0. Check terms before reuse.

## Estimate and validate

**Inputs.** Approximate city coordinates suffice for solar angles. Use a local sketch for the window and obstacles. Record date, local time zone, outward window bearing clockwise from true north, and glass height above ground. Estimate the latter from floors **below** × floor spacing plus ground-floor offset and height within the room. Include roof bearings, horizontal distances, ground-level differences, balcony depth, underside clearance, side walls and recesses.

**Test every 5–10 minutes.** Use [solar angles](https://gml.noaa.gov/grad/solcalc/azel.html) in degrees. Let `a` be Sun elevation and `d` the smallest angular difference between Sun bearing and outward window bearing.

1. Require `a > 0°` and `d < 90°`. Along that bearing, consider only obstacles the ray crosses. For each solid block extending to the ground, compute `atan2(roof elevation − glass point elevation, horizontal distance to block)` on a common elevation reference. The Sun must clear the highest angle. [Interactive skyline model](https://www.andrewmarsh.com/software/shading-box-web/)
2. For a flat overhang spanning the ray, require `depth × tan(a) / cos(d) < clearance above the point`. Check side walls separately. Repeat at the pane’s corners and center to detect partial shade. To test a desk, trace from the desk toward the Sun through the clear opening. [Interactive room model](https://www.andrewmarsh.com/software/daylight-box-web/)

**Worked example.** Straight ahead, a roof 18 m above the glass point and 30 m away blocks sun below 31°. A balcony 1.2 m deep with its underside 1 m above that point blocks sun above 39.8°. At 35° the point gets sun. A ray entering 1.5 m above an unobstructed floor lands about 2.14 m inside. A ±3 m roof error shifts the lower cutoff to 26.6–35.0°, making that result uncertain.

**A correct roof height can still predict false shade.** On level ground, a ray from glass 1.5 m high toward a 10° Sun rises from 3.26 to 4.14 m across an aligned passage 10–15 m away. It passes through a 5 m opening beneath an 18 m building. A solid footprint would block it. Check [OSM `min_height`](https://wiki.openstreetmap.org/wiki/Key:min_height) or [Overture building parts](https://docs.overturemaps.org/schema/reference/buildings/building_part/) for clearance along the entire passage. If a possible opening could change the result and clearance is unknown, mark it uncertain.

**Validate without photos.** On a clear day, record when a direct patch appears and disappears at a fixed mark. Compare local times, check the time zone and bearing first, then adjust uncertain geometry. Repeat on a different clear date without refitting. Report a range if plausible heights change the result. Clouds can hide an otherwise clear ray.

## Residential examples

- [Moscow’s Khamovniki courtyard demo](https://fora-digitaltwin.ru/en/demo.html?scene=space-sunlight&v=20260906-2) lets visitors vary season and time on [OSM geometry](https://fora-digitaltwin.ru/en/fora_space.html). Use it to explain moving courtyard shadows before switching to a window.
- The [Sydney residential overshadowing study](https://majorprojects.planningportal.nsw.gov.au/prweb/PRRestService/mp/01/getContent?AttachRef=SSD-8105%2120190228T015838.999+GMT#page=9) compares proposed construction against existing conditions, identifies affected living-room windows, then checks sun inside. Transfer that sequence to a neighbor on/off control.
- [Košice apartment study, figures 7 and 11–16](https://www.mdpi.com/2071-1050/13/6/3106) compared balcony and loggia configurations in two fifth-floor rooms. Under cloudy skies the authors reported nearly 50% less light at room center after conversion. Include side walls and sampling position. That percentage applies to this case only.

Sources checked 26 December 2026. Public pages, documentation and research support the features above. No private location, paid view, live map accuracy or Russian building inventory was tested.
