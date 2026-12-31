# Tyumen building footprints

Historical record of the city extract. Third-party map files are omitted.

| Local file | Bytes | Footprints | Street and house number | Height | Levels | Both address tags and either vertical tag |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `work/tyumen-residential.geojson` | 9,152,113 | 22,124 | 19,536 | 11 | 9,105 | 8,674 |
| `work/tyumen-unclassified.geojson` | 5,616,116 | 13,451 | 13,451 | 10 | 4,861 | 4,866 |

The second file contains only addressed `building=yes` footprints of unknown use. Keep these separate. Counts measure tag presence. Only 9,093 residential level values are simple positive integers. No heights were inferred.

Both UTF-8 GeoJSON FeatureCollections use WGS84 longitude, latitude. Read Polygon and MultiPolygon geometries with holes. Feature `id` combines `osm_type` and numeric `osm_id` as `type/id`. Other properties preserve source strings or nulls for `building`, `height`, `building:levels`, `addr:street` and `addr:housenumber`. Validate units and numeric values before rendering.

## Source and checks

[OsmAnd Tyumen regional OSM PBF](https://builder.osmand.net/osm-extract/russia_tumen_asia/russia_tumen_asia.pbf) downloaded 2026-12-26 to `work/russia_tumen_asia.osm.pbf` (48,064,211 bytes). The [index](https://builder.osmand.net/osm-extract/russia_tumen_asia/) and HTTP header date the file to 2026-12-01 UTC. The PBF lacks a replication timestamp, so the exact data cutoff is unknown.

SHA-256 `74b1073f290c786ab557c55e920a97f50f461078d9ae074ddd37e1bea0a314c6`

Local extraction retained whole footprints whose representative point falls inside or on [Tyumen city relation 2049854](https://www.openstreetmap.org/relation/2049854), verified as `place=city` and `Q5815`. Residential types present include detached houses, houses, apartments, residential buildings, terraces, dormitories, bungalows, a cabin and a houseboat. Three empty regional areas were skipped. Both files passed JSON, geometry validity, coordinate range and unique feature ID checks. OSM coverage is incomplete.

Credit [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
