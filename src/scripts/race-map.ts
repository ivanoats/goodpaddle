import type maplibregl from 'maplibre-gl';
import { basemaps, type BasemapId } from './basemaps';

function initialize() {
  const controls = document.querySelector<HTMLElement>('#map-controls')!;
  const container = document.querySelector<HTMLElement>('#race-map')!;
  const status = document.querySelector<HTMLElement>('#map-status')!;
  const water = document.querySelector<HTMLSelectElement>('#waterway')!;
  const style = document.querySelector<HTMLSelectElement>('#basemap')!;
  const selection = document.querySelector<HTMLElement>('#venue-selection')!;
  const entries = Array.from(
    document.querySelectorAll<HTMLElement>('#race-list li[data-waters]'),
  ).map((el) => ({
    el,
    waters: JSON.parse(el.dataset.waters!) as string[],
    venue: el.dataset.venue,
  }));
  const groups = Map.groupBy(
    entries.filter((e) => e.venue),
    (e) => e.venue!,
  );
  const library = (window as Window & { maplibregl?: typeof maplibregl })
    .maplibregl;
  let map: maplibregl.Map | undefined;
  const markers: maplibregl.Marker[] = [];
  controls.hidden = false;
  if (library && groups.size) {
    container.hidden = false;
    try {
      map = new library.Map({
        container,
        style: basemaps.positron.style,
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
    selection.querySelector('strong')!.textContent = venue
      ? groups.get(venue)![0].el.dataset.name!
      : '';
    for (const e of entries)
      e.el.hidden = !matches.includes(e) || Boolean(venue && e.venue !== venue);
    if (!library || !map) return;
    for (const m of markers.splice(0)) m.remove();
    const bounds = new library.LngLatBounds();
    for (const [id, group] of groups) {
      const visible = group.filter((e) => matches.includes(e));
      if (!visible.length) continue;
      const { name, point } = group[0].el.dataset;
      const coords = JSON.parse(point!) as [number, number];
      const labels = [...new Set(visible.map((e) => e.el.dataset.precision))];
      const marker = document.createElement('button');
      marker.type = 'button';
      marker.className = 'venue-pin';
      marker.textContent =
        labels.length > 1
          ? '◐'
          : labels[0] === 'Organizer-confirmed launch'
            ? '✓'
            : '≈';
      marker.setAttribute('aria-label', name + ' · ' + labels.join(' / '));
      marker.title = marker.getAttribute('aria-label')!;
      marker.addEventListener('click', () => {
        navigate(water.value, id);
        selection.querySelector('button')!.focus();
      });
      markers.push(
        new library.Marker({ element: marker }).setLngLat(coords).addTo(map),
      );
      if (!venue || venue === id) bounds.extend(coords);
    }
    if (!bounds.isEmpty())
      map.fitBounds(bounds, { padding: 54, maxZoom: 13, duration: 0 });
    else status.textContent = 'No mapped venues for this selection.';
  }
  water.onchange = () => {
    status.textContent = '';
    navigate(water.value, '');
  };
  style.onchange = () => {
    container.dataset.ready = 'false';
    status.textContent = '';
    map?.setStyle(basemaps[style.value as BasemapId].style);
  };
  selection.querySelector('button')!.onclick = () => {
    navigate(water.value, '');
    water.focus();
  };
  for (const e of entries) {
    const link = e.el.querySelector<HTMLAnchorElement>('a[href^="?venue="]');
    link?.addEventListener('click', (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
        return;
      event.preventDefault();
      navigate(water.value, e.venue!);
      selection.querySelector('button')!.focus();
    });
  }
  window.addEventListener('popstate', render);
  render();
}
initialize();
