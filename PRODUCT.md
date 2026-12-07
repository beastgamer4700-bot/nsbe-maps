# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

RIT students exploring campus and finding their way between campus destinations.

## Product Purpose

NSBEMAPS is an interactive, street-view-style map of the RIT campus. It helps
students recognize places and navigate campus.

## Positioning

The map combines a 3D campus view with destination routing and a partially
mapped heated-tunnel network.

## Operating Context

Students use the map on desktop and mobile while exploring campus or planning a
trip between buildings.

## Capabilities and Constraints

- The 3D map includes campus building footprints, building labels, routes, and
  mapped tunnel and portal paths.
- Other existing features include location lookup, campus events, and WITR
  radio controls; preserve these during UI work.
- Map tiles require a domain-restricted public Mapbox access token.
- Building footprints are OpenStreetMap data under ODbL and require visible
  attribution.
- Browser geolocation requires a secure context.

## Brand Commitments

The product is NSBEMAPS, developed by NSBE RIT Chapter #103, and uses the
provided NSBE and RIT identity assets.

## Evidence on Hand

- `data/rit_buildings.geojson`: OpenStreetMap campus building footprints.
- `data/campus.json`: student-surveyed campus routing graph and tunnel data.
- The tunnel graph is partial; the README records 1.07 km digitized of an
  estimated 2.4 km network.

## Product Principles

- Help students recognize campus places and understand their surroundings.
- Keep routing and tunnel information usable alongside the map.
- Preserve factual limits in campus data and make attribution visible.
