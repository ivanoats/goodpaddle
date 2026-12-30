import { z } from 'astro/zod';

const text = z.string().trim().min(1);
const url = z.url({ protocol: /^https?$/ });
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const date = z.iso.date();
const editionYear = /^\d{4}$/;
const requiredFacts = ['race', 'date', 'place'] as const;
const craftFacts = ['sup', 'kayak', 'surfski', 'oc1', 'oc2'] as const;
const source = z
  .strictObject({
    url: url.optional(),
    description: text.optional(),
    role: z.enum(['organizer', 'host', 'registration', 'listing', 'editor']),
    edition: text,
    checked: date,
    facts: z
      .array(
        z.enum([
          ...requiredFacts,
          ...craftFacts,
          'courses',
          'entry',
          'change',
          'announcement',
          'launch',
        ]),
      )
      .min(1),
  })
  .refine(
    (s) => Boolean(s.url || s.description),
    'Source needs a URL or documented provenance',
  );

export function raceId(filename: string) {
  if (
    !filename.endsWith('.json') ||
    !slug.test(filename.slice(0, -5)) ||
    filename === 'main.json'
  )
    throw new Error(`Invalid race filename: ${filename}`);
  return filename.slice(0, -5);
}

export const raceSchema = z
  .strictObject({
    name: text,
    edition: text,
    revision: z.number().int().nonnegative().optional(),
    seriesId: z.string().regex(slug).optional(),
    round: text.optional(),
    organizer: z.strictObject({ name: text, url }),
    locality: text,
    venue: text,
    entryNotes: z.array(text).optional(),
    launch: text.optional(),
    venueId: z.string().regex(slug).optional(),
    waterways: z.array(text).optional(),
    priorVenue: z
      .strictObject({ edition: z.string().regex(editionYear), source: url })
      .optional(),
    confirmedLaunch: z
      .strictObject({ venueId: z.string().regex(slug), source: url })
      .optional(),
    timeZone: text.refine(
      (zone) => Intl.supportedValuesOf('timeZone').includes(zone),
      'Expected an IANA time zone',
    ),
    start: date.optional(),
    dateIsWeekend: z.boolean().optional(),
    end: date.optional(),
    startTime: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
      .optional(),
    status: z.enum(['scheduled', 'postponed', 'cancelled']),
    previousStart: date.optional(),
    changeNote: text.optional(),
    divisions: z
      .array(
        z.strictObject({
          name: text,
          distances: z
            .array(
              z.strictObject({
                value: z.number().positive(),
                minimum: z.literal(true).optional(),
                unit: z.enum(['km', 'mi', 'nmi', 'm']),
              }),
            )
            .default([]),
        }),
      )
      .default([]),
    registration: z
      .strictObject({
        url: url.optional(),
        opens: date.optional(),
        closes: date.optional(),
      })
      .optional(),
    editorialState: z.enum(['approved', 'pending']),
    discovered: date,
    verified: date,
    announced: date.optional(),
    sources: z.array(source),
    aliases: z
      .array(z.strictObject({ provider: text, eventId: text }))
      .default([]),
  })
  .superRefine((r, ctx) => {
    const issue = (message: string) =>
      ctx.addIssue({ code: 'custom', message });
    if (r.status === 'postponed' ? r.start || !r.previousStart : !r.start)
      issue(
        'Keep the announced start for scheduled and cancelled races, or the former date for postponements',
      );
    if (
      r.confirmedLaunch &&
      (r.confirmedLaunch.venueId !== r.venueId ||
        !r.sources.some(
          (s) =>
            s.url === r.confirmedLaunch?.source &&
            s.edition === r.edition &&
            (['organizer', 'registration'].includes(s.role) ||
              (s.role === 'editor' && Boolean(s.description))) &&
            s.facts.includes('launch'),
        ))
    )
      issue(
        'Launch needs a matching venue and current organizer instructions or documented editor confirmation',
      );
    if (
      r.priorVenue &&
      (!r.venueId ||
        r.confirmedLaunch ||
        !editionYear.test(r.edition) ||
        r.priorVenue.edition >= r.edition)
    )
      issue('A prior venue needs a mapped venue and an earlier edition');
    if (r.end && (!r.start || r.end < r.start)) issue('Invalid inclusive end');
    if (r.startTime && !r.start) issue('A start time needs a date');
    if (r.status !== 'scheduled' && !r.changeNote)
      issue('Provide a sourced change note');
  })
  .superRefine((r, ctx) => {
    if (
      r.registration?.opens &&
      r.registration.closes &&
      r.registration.closes < r.registration.opens
    )
      ctx.addIssue({
        code: 'custom',
        message: 'Registration closes before it opens',
      });
  })
  .superRefine((r, ctx) => {
    const issue = (message: string) =>
      ctx.addIssue({ code: 'custom', message });
    if (r.editorialState !== 'approved') return;
    const authoritative = r.sources.filter(
      (s) => s.edition === r.edition && s.role !== 'listing',
    );
    const facts = new Set(authoritative.flatMap((s) => s.facts));
    if (!craftFacts.some((craft) => facts.has(craft)))
      issue('Missing evidence for an eligible paddling craft');
    const needed: z.infer<typeof source>['facts'] = [...requiredFacts];
    if (r.divisions.length) needed.push('courses');
    if (r.registration) needed.push('entry');
    if (r.announced) needed.push('announcement');
    if (r.changeNote || r.previousStart) needed.push('change');
    for (const fact of needed) {
      if (!facts.has(fact))
        issue(`Missing edition-specific evidence for ${fact}`);
    }
    if (
      r.status === 'cancelled' &&
      !authoritative.some(
        (s) =>
          (['organizer', 'host'].includes(s.role) ||
            (s.role === 'editor' && Boolean(s.description))) &&
          s.facts.includes('change'),
      )
    )
      issue(
        'Cancellation requires an organizer notice or documented editor confirmation',
      );
  });
export type Race = z.infer<typeof raceSchema>;
export interface Occurrence {
  id: string;
  data: Race;
}
const aliasKey = (a: Race['aliases'][number]) =>
  JSON.stringify([a.provider.toLowerCase(), a.eventId]);

export function validateOccurrences(records: Occurrence[]) {
  const ids = new Set<string>();
  const aliases = new Set<string>();
  for (const { id, data } of records) {
    if (ids.has(id)) throw new Error(`Duplicate race ID: ${id}`);
    ids.add(id);
    for (const alias of data.aliases.map(aliasKey)) {
      if (aliases.has(alias))
        throw new Error(`Duplicate occurrence alias: ${alias}`);
      aliases.add(alias);
    }
  }
}

export function normalizedSource(value: string) {
  const sourceUrl = new URL(value);
  sourceUrl.hash = '';
  // Deleting keys during live iteration can skip adjacent tracking parameters.
  for (const key of new URLSearchParams(sourceUrl.search).keys())
    if (/^(utm_|fbclid$|gclid$)/i.test(key)) sourceUrl.searchParams.delete(key);
  sourceUrl.searchParams.sort();
  return sourceUrl.href;
}

const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

function sameEditionAndRound(a: Race, b: Race) {
  return (
    normalize(a.edition) === normalize(b.edition) &&
    (!a.round || !b.round || normalize(a.round) === normalize(b.round))
  );
}

// A similar name or shared series website alone never establishes identity.
export function matchOccurrence(candidate: Occurrence, records: Occurrence[]) {
  const aliases = new Set(candidate.data.aliases.map(aliasKey));
  const exact = records.filter(
    (r) =>
      r.id === candidate.id ||
      r.data.aliases.some((a) => aliases.has(aliasKey(a))),
  );
  if (exact.length > 0) {
    if (
      exact.length === 1 &&
      sameEditionAndRound(candidate.data, exact[0].data)
    )
      return { kind: 'existing', id: exact[0].id } as const;
    return { kind: 'review' } as const;
  }
  const incoming = candidate.data;
  const urls = new Set(
    incoming.sources.flatMap((s) => (s.url ? [normalizedSource(s.url)] : [])),
  );
  const possible = records.filter(
    ({ data: r }) =>
      sameEditionAndRound(r, incoming) &&
      normalize(r.organizer.name) === normalize(incoming.organizer.name) &&
      normalize(r.locality) === normalize(incoming.locality) &&
      (normalize(r.name) === normalize(incoming.name) ||
        r.sources.some((s) => s.url && urls.has(normalizedSource(s.url)))),
  );
  return possible.length
    ? ({ kind: 'review' } as const)
    : ({ kind: 'new' } as const);
}

export function localDay(at: Date, timeZone: string) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(at);
}
export function displayDate(value: string, monthOnly = false) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    year: 'numeric',
    month: 'long',
    day: monthOnly ? undefined : 'numeric',
  }).format(new Date(`${value}T12:00:00Z`));
}
function announcedStart(race: Race) {
  const date = race.start ?? race.previousStart;
  if (!date) throw new Error(`Missing announced date for ${race.name}`);
  return date;
}
export function calendar(records: Occurrence[], at: Date) {
  validateOccurrences(records);
  const upcoming: Occurrence[] = [],
    postponed: Occurrence[] = [],
    past: Occurrence[] = [];
  for (const record of records) {
    const race = record.data;
    if (race.editorialState !== 'approved') continue;
    if (race.status === 'postponed') postponed.push(record);
    else if ((race.end ?? announcedStart(race)) < localDay(at, race.timeZone))
      past.push(record);
    else upcoming.push(record);
  }
  const sorted = (items: Occurrence[], direction: number) =>
    items.toSorted(
      (a, b) =>
        direction *
          announcedStart(a.data).localeCompare(announcedStart(b.data)) ||
        a.id.localeCompare(b.id),
    );
  return {
    upcoming: sorted(upcoming, 1),
    postponed: sorted(postponed, 1),
    past: sorted(past, -1),
  };
}
