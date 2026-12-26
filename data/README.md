# Data

Four files, three different origins, three different licences. Read this
before you redistribute any of them, and before you trust any of them.

---

## `rit_buildings.geojson` — 277 building footprints

**Source:** OpenStreetMap contributors
**Licence:** [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)
**Fetched:** 2026-10-29

Polygons, heights and names for every building in a box around the Henrietta
campus. The Mapbox 3D view uses the footprints and recorded heights to draw
building extrusions and places campus labels at each footprint center. Heights
come from `height` where a surveyor recorded one, otherwise from
`building:levels × 3.6 m`, otherwise a 7 m default.

The ODbL is **share-alike for the data**. If you publish a modified version of
these footprints, the derived database must also be ODbL. That obligation
stops at the data — it does not reach the MIT-licensed code that draws it.
The attribution has to stay visible on any map that uses it; that is a licence
condition, not a courtesy.

Re-fetch it with:

```bash
python3 tools/fetch_buildings.py
```

---

## `campus.json` — the routing graph

**Sources:** NSBE RIT Chapter #103 on-foot survey; public RIT maps and campus
navigation articles; OpenStreetMap building footprints for destination anchors
**Licence:** MIT, with the rest of the project

The graph combines the original chapter routes with a conservative public-map
reconstruction of the main west academic, east academic, and residence-hall
tunnel branches. Every edge is tagged `outdoor`, `indoor`, `portal` or
`tunnel`, which lets the router prefer sheltered links. Edges reconstructed
from schematic maps are marked `approximate` and the route steps identify them
as schematic; their center-to-center geometry is not an entrance-level survey.

The reconstruction compares RIT's [campus map](https://www.rit.edu/admissions/sites/rit.edu.admissions/files/docs/Campus-Visit-Map.pdf),
its [2025 student navigation article](https://www.rit.edu/admissions/blog/advice-getting-around-campus-quickly),
the student-run [Reporter tunnel guide](https://reporter.rit.edu/5943/orientation-issue/surviving-the-campus-trek/),
and a publicly posted [student tunnel schematic](https://vsmapping.weebly.com/blog/october-21st-2014).
The accessible sources agree that the residence tunnel network is separate
from the academic network and that short outdoor links remain between branches.
RIT's detailed Facilities tunnel PDF redirects to an RIT login page, so it was
not used.

Also carries `FMS_BUILDINGS` (hand-traced polygons), `TUNNEL_PORTALS`,
`INDOOR_CLASSROOMS` and `RIT_LOCATIONS`.

The original graph includes sections measured by students walking the tunnels.
New schematic links are explicitly marked in the data and in route steps;
they still need on-campus walking checks before they can be treated as exact.

---

## `campus_life.json` — clubs and office hours

**Source:** invented
**Licence:** MIT

**Every club, person, room assignment and time in this file is fictional.**

An earlier draft used the real RIT chapters — NSBE, SHPE, SWE, RITSEC and
others — with schedules made up to build the feature. On a public URL that is
a trap: a student finds a plausible time for a club they actually belong to
and turns up to an empty room. The names were replaced with obvious
placeholders so no invented schedule can be mistaken for a real one.

If you are adding real schedules, get them from the club, not from here, and
delete the `_SAMPLE_DATA` key when none of it is invented any more.

Validate after editing — a wrong node key leaves the entry looking perfectly
fine while routing to it silently fails:

```bash
python3 tools/check_campus_life.py
```

---

## `assets/map-*.jpg` — map captures

Screenshots from an earlier version of this project's map, rendered with
OpenStreetMap data and OpenFreeMap tiles. Treat them as OSM-derived: credit
OpenStreetMap contributors if you reuse them.

---

## Logos

`nsbe_logo.svg` and `rit_logo.svg` are the trademarks of the National Society
of Black Engineers and the Rochester Institute of Technology. They are in this
repository because it is a chapter project built with the chapter and the
university. **They are not covered by the MIT licence and you should not ship
them in a fork** unless you have your own permission to use them.
