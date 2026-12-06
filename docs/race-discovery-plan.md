# Implementation plan for the race map and paddler stories

Deliver the [race map](race-discovery-adr.md) first. The [paddler stories](paddler-race-stories-adr.md) can then link readers to the same stable race and series records. The existing [calendar decision](sup-race-calendar-adr.md) governs publication and updates to race occurrences.

The [submission intake decision](submission-intake-adr.md) adds private venue and story forms. Editors verify venue leads before linking them to an occurrence and agree on final copy with story contributors.

## 1. Model venues and review a Seattle pilot

- Add a small reviewed venue collection alongside `src/content/races/`. Give each venue a stable ID, name, waterway IDs and, when known, a WGS84 point with a source link, record identifier where available, and date checked. Use distinct IDs for separate launches within a park. Source the general venue point separately if a park marker is needed.
- Extend `src/lib/races.ts` and the content schema with optional venue and waterway references and occurrence-specific organizer launch evidence. Reuse the existing edition and source fields where possible. Validate coordinate ranges, references, edition and source role at build time. Existing records, including those with free-text launch instructions, continue to build without new fields.
- Review a few Seattle occurrences against the sources in ADR 0002. Start with the organizer's directions, then locate the named put-in. Record the physical-location citation separately from the organizer instruction. For conflicting directions, remove the confirmation and retain only a sourced approximate venue or the list entry. Carry this review through reschedules and venue changes on the existing occurrence ID.
- Exercise all three labels with fixtures. Include two rounds at the same park where only one organizer instruction names a ramp. Grouping the rounds must preserve each round's label and evidence. A shared marker summarizes the venue and directs readers to the individual labels when confirmation varies.

## 2. Build the static discovery page

- Add `src/pages/races/map/index.astro` and a link from `/races/`. Reuse the approved occurrences, ordering, calendar anchors and status handling from the calendar. Generate the HTML list and a compact map dataset from the same records at build time.
- Provide waterway navigation, a chronological list, launch labels and links to calendar details. Show the organizer instruction and checked date beside each confirmed launch. Include multi-waterway crossings in each relevant view. Retain unmapped races in the appropriate list and offer a clear empty state.
- Verify the initial HTML with JavaScript disabled. A keyboard user can skip directly to the list, distinguish a confirmed launch from a general venue and reach the organizer. Existing calendar subscriptions retain their URLs and event IDs.

## 3. Add the interactive map and eight basemaps

- Load MapLibre and its styles only on the discovery route. Fit the initial extent to mapped upcoming venues, handle a single point without excessive zoom, and show the list when there are no points. Waterway selection updates the extent and list. Manual panning leaves the list selection intact.
- Implement the eight named styles from ADR 0002, defaulting to Positron. Configure GoodPaddle's own Stadia domain access and display the attribution for the active style. After each style load, restore the venue overlay and selection. Use distinct symbols as well as text for location precision, and check their visibility on light, dark and terrain backgrounds.
- Group occurrences by the reviewed location ID. Selecting a venue opens its rounds, statuses and source links. Encode the selected waterway and venue in the URL, support reload and browser back, and recover from unknown IDs by showing available races.
- Extend browser tests for style switching, a copied venue URL, keyboard operation and tile failure. Use local style fixtures for repeatable tests. On the deploy preview, check all eight actual styles for rendering, attribution and selection retention. Verify the calendar page loads no map assets.

## 4. Publish the first race and series stories

- Extend the existing Markdown post schema with optional story metadata. A race story references an occurrence ID and edition. A series story references a series ID and the season or years covered. Require a byline for stories and validate references during the build. Existing ordinary posts continue to render.
- Add links in both directions between published stories and their race or series rounds. Exclude drafts from those links. Keep dates, organizer instructions and registration in calendar records. Link to the matching PaddleRace result or series standings when available.
- Pilot one race account and one series account through the existing editorial workflow. Confirm byline and final wording with each contributor, obtain permission for any photo, and include credit and alt text. Verify that each story reaches the intended calendar entry and that the optional PaddleRace link matches the edition.

## Release check

Run the repository's `npm run verify` before release. Use the preview to follow a waterway to a venue, check the launch evidence, share that selection, and repeat the journey via the text list. Review the two story types independently of map readiness. Review the map and story implementation together in [PR #75](https://github.com/ivanoats/goodpaddle/pull/75).

## Editor handoff

The map reads venue records in `src/content/venues/`. Link an occurrence using `venueId`. Its optional `waterways` add to the venue's waterways and also work for an unmapped race. For a confirmed launch, set `confirmedLaunch.venueId` and `confirmedLaunch.source`, then record the same URL with the current edition, checked date, organizer or registration role, and the `launch` fact in that occurrence's sources. Review each round separately.

Use ordinary post frontmatter plus the following fields for an approved story. Quote editions so authors can use season names as well as years. For a series, replace the subject with `{ kind: series, id: pnworca-winter-series, editions: ["2027"] }`. For a retrospective that spans seasons outside the calendar, use a reviewed series ID from `src/data/race-series.json` and a `period` in place of `editions`. The organizer link and story stay available between seasons. Add an optional `story.results` URL for the matching PaddleRace page after checking it. Draft posts are omitted from the site. Keep private submissions and contributor contact information outside the repository.

```yaml
story:
  byline: Contributor's approved byline
  subject: { kind: race, id: la-conner-2027, edition: '2027' }
```

Stamen Terrain uses Stadia domain authentication or a GoodPaddle-specific browser key in `PUBLIC_STADIA_MAPS_API_KEY` at build time. Configure production and preview origins in the site's Stadia property. Other styles use their providers directly.
