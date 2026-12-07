# ADR 0002 — Explore Pacific Northwest paddle races on a map

**Status** Proposed, December 5, 2026.

## Context

The calendar answers “What’s coming up?” The map answers “Where can I race on Lake Union, and where do we launch?” Several Seattle waterways share a city name, and a race can cross more than one waterway. Races are generally open to human-powered craft, so paddlers can explore them together. Each race’s calendar entry is the place for any entry restrictions the organizer publishes. [Calendar decision](sup-race-calendar-adr.md)

## Decision

Make a regional map the main view on a new race discovery page at `/races/map/`. Link it prominently from the calendar at `/races/`. Open at an extent that shows the mapped venues with upcoming races. Give waterway names and shorelines visual priority so a paddler can recognize familiar water before choosing a venue.

A paddler can pan along the coast or select a named waterway. Choosing Lake Union zooms the map to the lake and lists upcoming races there. Panning changes the view while preserving that list. Clearing the waterway selection restores the regional list. The map and list use the same approved calendar occurrences.

Add optional reviewed waterway names and location coordinates. A crossing may belong to more than one waterway. Record the source for each mapped location and distinguish a verified launch from an approximate venue in both the marker label and text list. Races with incomplete geography remain in the regional list. Show a marker only when its location is sourced.

Group rounds sharing a launch under one marker. Selecting it opens a venue panel with the waterway, location precision and matching rounds in date order. Each round links to its calendar entry for registration and organizer details. Use the calendar’s status and change notes so a moved or cancelled round carries the same information in both views. A shareable URL restores the waterway and selected venue.

Provide a “Skip to race list” link before the map. Render the list as HTML with venue names, dates and calendar links so it works with the keyboard, without JavaScript, or when map tiles fail. Include races on the selected waterway even when they lack coordinates, labeled “Location to be mapped.” Load the interactive map on the discovery page and keep its assets off the calendar page.

## Launch sources and organizer confirmation

For Seattle, look up the facility in the city's two point layers. Seattle Parks records hand-carry and trailered facilities at its own parks. The companion layer covers other operators. Keep the facility record and its coordinates as evidence for the physical location. [Seattle Parks launches](https://services.arcgis.com/ZOyb2t4B0UYuYNYH/arcgis/rest/services/Boat_Ramps/FeatureServer/0) · [Other Seattle launches](https://services.arcgis.com/ZOyb2t4B0UYuYNYH/ArcGIS/rest/services/Other_Boat_Launches/FeatureServer/0)

For Washington coastal venues, the Coastal Atlas identifies facilities including grass/car-top launches. Its layer describes a 2011 compilation, so follow the facility link to check the current site. OpenStreetMap slipways and Overture Places can help locate facilities when agency coverage is thin. A marina point can help identify a venue but gives no evidence about which shore or ramp racers use. [Washington Coastal Atlas boat facilities](https://gis.ecology.wa.gov/serverext/rest/services/GIS/CoastalAtlas/MapServer/8952) · [OpenStreetMap slipways](https://wiki.openstreetmap.org/wiki/Tag:leisure%3Dslipway) · [Overture Places](https://docs.overturemaps.org/guides/places/)

Use these labels in the marker's accessible name, venue panel and race list. Record confirmation per race occurrence, including individual rounds at a shared venue.

- **Organizer-confirmed launch** requires a current-edition organizer instruction, or an organizer-designated registration page, explicitly naming or mapping the put-in. Match that put-in to sourced coordinates. Show the launch name, a link to the instruction and the date checked beside the label.
- **Editor-confirmed launch** records the editor’s explicit confirmation of a specific put-in for the current race edition. Cite the mapped feature and record the confirmation and date on the occurrence.
- **Approximate venue** applies when the race identifies a park, bay or club and only the general venue can be placed. For example, an announcement naming Gas Works Park supports a park marker. A nearby ramp in the city inventory does not establish the race launch. If organizer instructions conflict, use the verified general venue until the conflict is resolved.
- **2026 venue — unconfirmed for 2027** marks a race at its documented prior venue while current-edition directions are pending. Use the years of the two editions in the label, link the prior race details, and update the marker when the organizer publishes the venue or put-in.
- **Location to be mapped** keeps the race in the list when there is no sourced point. A changed launch or new edition requires fresh review before displaying confirmation.

## Basemap choices

Use MapLibre with the same eight choices as the Salish Sea Ferry Map. Start GoodPaddle on OpenStreetMap so paddlers can see nearby access roads, paths and mapped parking. Apple Maps and Google Maps directions use the venue pin as their destination. [Ferry Map credits](https://salishseaferrymap.com/about) · [Basemap configuration](https://github.com/ivanoats/Salish-Sea-Ferry-Map/blob/HEAD/src/components/map/basemaps.ts)

| Provider      | Styles                                 |
| ------------- | -------------------------------------- |
| OpenFreeMap   | Liberty, Bright, Positron, Dark, Fiord |
| OpenStreetMap | OpenStreetMap (original)               |
| VersaTiles    | Colorful                               |
| Stadia Maps   | Stamen Terrain                         |

Configure Stadia access for GoodPaddle's domain and retain each provider's attribution. Draw race locations in a separate overlay. Switching styles preserves the viewport, waterway, selected venue and launch labels. An unavailable basemap leaves the race list usable.

## Race discovery and results

Mike’s PaddleRace can identify a series to investigate and provide a destination for results. Confirm the edition, date and location through the organizer or its designated registration page before adding a race or map point. GoodPaddle owns the discovery view. Results, standings and performance history stay on [PaddleRace](https://pnw.paddlerace.org/).

## Consequences

Each new waterway or launch takes editorial work. Start with a few familiar Seattle venues and expand coverage as sources become available. Test the first release with a concrete trip through the map. A paddler should be able to find their waterway, tell where the organizer has confirmed a launch, and share a link that opens the same venue and rounds. A keyboard user should be able to reach those rounds directly from the list.
