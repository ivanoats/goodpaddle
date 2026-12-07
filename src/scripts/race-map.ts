import type { Map as RaceMap, Marker } from 'maplibre-gl';
import { basemaps, defaultBasemap, type BasemapId } from './basemaps';

function element<T extends HTMLElement>(selector: string): T {
  const found = document.querySelector<T>(selector);
  if (!found) throw new Error(`Missing race map control ${selector}`);
  return found;
}
async function initialize() {
  const controls = element<HTMLElement>('#map-controls');
  const container = element<HTMLElement>('#race-map');
  const status = element<HTMLElement>('#map-status');
  const water = element<HTMLSelectElement>('#waterway');
  const style = element<HTMLSelectElement>('#basemap');
  const selection = element<HTMLElement>('#venue-selection');
  const selectionName = element<HTMLElement>('#venue-selection strong');
  const resetVenue = element<HTMLButtonElement>('#venue-selection button');
  const entries = Array.from(
    document.querySelectorAll<HTMLElement>('#race-list li[data-waters]'),
  ).map((el) => ({
    el,
    waters: JSON.parse(el.dataset.waters ?? '[]') as string[],
    venue: el.dataset.venue ?? '',
  }));
  const groups = Map.groupBy(
    entries.filter((e) => e.venue),
    (e) => e.venue,
  );
  let library: typeof import('maplibre-gl') | undefined;
  if (container.dataset.module) {
    try {
      // An absolute URL keeps Vite from rewriting this public asset in dev.
      const moduleUrl = new URL(container.dataset.module, location.href).href;
      library = await import(/* @vite-ignore */ moduleUrl);
    } catch {
      status.textContent = 'Map could not load. Use the race list below.';
    }
  }
  let map: RaceMap | undefined;
  const markers: Marker[] = [];
  controls.hidden = false;
  if (library && groups.size) {
    container.hidden = false;
    try {
      map = new library.Map({
        container,
        style: basemaps[defaultBasemap].style,
        center: [-122.45, 47.6],
        zoom: 7,
      });
      map.addControl(new library.NavigationControl());
      map.on('error', () => {
        status.textContent =
          'Some map tiles could not load. The race list is available below.';
      });
      map.on('idle', () => {
        if (map?.isStyleLoaded() && map.areTilesLoaded())
          container.dataset.ready = 'true';
      });
    } catch {
      container.hidden = true;
      status.textContent =
        'The interactive map is unavailable. Use the race list below.';
    }
  }
  style.disabled = !map;
  function navigate(w: string, v: string) {
    const url = new URL(location.href);
    if (w) url.searchParams.set('waterway', w);
    else url.searchParams.delete('waterway');
    if (v) url.searchParams.set('venue', v);
    else url.searchParams.delete('venue');
    history.pushState(null, '', url);
    render();
  }
  function render() {
    const params = new URLSearchParams(location.search);
    water.value = params.get('waterway') ?? '';
    if (water.selectedIndex < 0) water.value = '';
    const matches = entries.filter(
      (e) => !water.value || e.waters.includes(water.value),
    );
    const requested = params.get('venue');
    const venue = matches.find((e) => e.venue === requested)?.venue;
    selection.hidden = !venue;
    selectionName.textContent = venue
      ? (groups.get(venue)?.[0].el.dataset.name ?? '')
      : '';
    for (const e of entries)
      e.el.hidden = !matches.includes(e) || Boolean(venue && e.venue !== venue);
    renderMarkers(matches, venue);
  }
  const emptySelection = 'No mapped venues for this selection.';
  function renderMarkers(matches: typeof entries, venue: string | undefined) {
    if (!library || !map) return;
    for (const m of markers.splice(0)) m.remove();
    const bounds = new library.LngLatBounds();
    for (const [id, group] of groups) {
      const visible = group.filter((e) => matches.includes(e));
      if (!visible.length) continue;
      const { name, point } = group[0].el.dataset;
      if (!point || !name) continue;
      const coords = JSON.parse(point) as [number, number];
      const labels = [...new Set(visible.map((e) => e.el.dataset.precision))];
      const marker = document.createElement('button');
      marker.type = 'button';
      marker.className = 'venue-pin';
      marker.setAttribute('aria-pressed', String(venue === id));
      const singleSymbol = visible[0].el.dataset.symbol;
      marker.textContent = labels.length > 1 ? '◐' : (singleSymbol ?? '≈');
      marker.title = `${name} · ${labels.join(' / ')}`;
      marker.setAttribute('aria-label', marker.title);
      marker.addEventListener('click', () => {
        navigate(water.value, id);
        resetVenue.focus();
      });
      markers.push(
        new library.Marker({ element: marker }).setLngLat(coords).addTo(map),
      );
      if (!venue || venue === id) bounds.extend(coords);
    }
    if (bounds.isEmpty()) {
      status.textContent = emptySelection;
      return;
    }
    // Keep tile errors, but drop an empty-selection notice once pins return.
    if (status.textContent === emptySelection) status.textContent = '';
    map.fitBounds(bounds, {
      padding: { top: 54, right: 54, bottom: 80, left: 54 },
      maxZoom: venue ? 17 : 13,
      duration: 0,
    });
  }
  water.onchange = () => {
    status.textContent = '';
    navigate(water.value, '');
  };
  style.onchange = () => {
    container.dataset.ready = 'false';
    status.textContent = '';
    map?.setStyle(basemaps[style.value as BasemapId].style, { diff: false });
  };
  resetVenue.onclick = () => {
    navigate(water.value, '');
    water.focus();
  };
  for (const e of entries) {
    const link = e.el.querySelector<HTMLAnchorElement>('a[href^="?venue="]');
    link?.addEventListener('click', (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
        return;
      event.preventDefault();
      navigate(water.value, e.venue);
      resetVenue.focus();
    });
  }
  window.addEventListener('popstate', render);
  render();
}
await initialize();
