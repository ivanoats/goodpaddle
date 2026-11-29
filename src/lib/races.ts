export interface RaceOccurrence {
  id: string;
  data: {
    editorialStatus: 'pending' | 'approved' | 'withdrawn';
    status: 'scheduled' | 'postponed' | 'cancelled';
    startDate?: string;
    endDate?: string;
    previousDate?: string;
    timeZone: string;
    providerAliases: string[];
  };
}

export function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

export function localCalendarDate(now: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)?.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function validateRaceIdentities(entries: RaceOccurrence[]): void {
  const ids = new Set<string>();
  const aliases = new Set<string>();
  for (const { id, data } of entries) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || ids.has(id)) {
      throw new Error(`Invalid or duplicate race ID: ${id}`);
    }
    ids.add(id);
    for (const alias of data.providerAliases) {
      if (aliases.has(alias)) {
        throw new Error(`Duplicate race provider alias: ${alias}`);
      }
      aliases.add(alias);
    }
  }
}

export function groupRaces<T extends RaceOccurrence>(entries: T[], now: Date) {
  validateRaceIdentities(entries);
  const upcoming: T[] = [];
  const postponed: T[] = [];
  const past: T[] = [];
  const dateOf = (entry: T) =>
    entry.data.startDate ?? entry.data.previousDate ?? '';
  const compare = (a: T, b: T) =>
    dateOf(a).localeCompare(dateOf(b)) || a.id.localeCompare(b.id);
  for (const entry of entries) {
    const { data } = entry;
    if (data.editorialStatus !== 'approved') continue;
    if (data.status === 'postponed' && !data.startDate) {
      postponed.push(entry);
    } else if (
      (data.endDate ?? dateOf(entry)) <
      localCalendarDate(now, data.timeZone)
    ) {
      past.push(entry);
    } else {
      upcoming.push(entry);
    }
  }
  return {
    upcoming: upcoming.sort(compare),
    postponed: postponed.sort(compare),
    past: past.sort((a, b) => compare(b, a)),
  };
}
