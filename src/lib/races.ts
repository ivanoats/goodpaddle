import { z } from 'astro/zod';

const text = z.string().trim().min(1);
const url = z.url({ protocol: /^https?$/ });
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const date = z.iso.date();
const requiredFacts = ['race', 'sup', 'date', 'place'] as const;
const source = z.strictObject({
  url,
  role: z.enum(['organizer', 'host', 'registration', 'listing']),
  edition: text,
  checked: date,
  facts: z
    .array(
      z.enum([...requiredFacts, 'courses', 'entry', 'change', 'announcement']),
    )
    .min(1),
});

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
    seriesId: z.string().regex(slug).optional(),
    round: text.optional(),
    organizer: z.strictObject({ name: text, url }),
    locality: text,
    venue: text,
    launch: text.optional(),
    timeZone: text.refine(
      (zone) => Intl.supportedValuesOf('timeZone').includes(zone),
      'Expected an IANA time zone',
    ),
    start: date.optional(),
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
    if (r.end && (!r.start || r.end < r.start)) issue('Invalid inclusive end');
    if (r.startTime && !r.start) issue('A start time needs a date');
    if (r.status !== 'scheduled' && !r.changeNote)
      issue('Provide a sourced change note');
    if (
      r.registration?.opens &&
      r.registration.closes &&
      r.registration.closes < r.registration.opens
    )
      issue('Registration closes before it opens');
    if (r.editorialState !== 'approved') return;
    const authoritative = r.sources.filter(
      (s) => s.edition === r.edition && s.role !== 'listing',
    );
    const facts = new Set(authoritative.flatMap((s) => s.facts));
    for (const fact of requiredFacts)
      if (!facts.has(fact))
        issue(`Missing edition-specific evidence for ${fact}`);
    if (r.divisions.length && !facts.has('courses'))
      issue('Missing course evidence');
    if (r.registration && !facts.has('entry'))
      issue('Missing registration evidence');
    if (r.announced && !facts.has('announcement'))
      issue('Missing announcement evidence');
    if ((r.changeNote || r.previousStart) && !facts.has('change'))
      issue('Missing change evidence');
    if (
      r.status === 'cancelled' &&
      !authoritative.some(
        (s) =>
          ['organizer', 'host'].includes(s.role) && s.facts.includes('change'),
      )
    )
      issue('Cancellation requires an organizer notice');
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
  const u = new URL(value);
  u.hash = '';
  for (const key of [...u.searchParams.keys()])
    if (/^(utm_|fbclid$|gclid$)/i.test(key)) u.searchParams.delete(key);
  u.searchParams.sort();
  return u.href;
}

// A similar name or shared series website alone never establishes identity.
export function matchOccurrence(candidate: Occurrence, records: Occurrence[]) {
  const aliases = new Set(candidate.data.aliases.map(aliasKey));
  const exact = records.filter(
    (r) =>
      r.id === candidate.id ||
      r.data.aliases.some((a) => aliases.has(aliasKey(a))),
  );
  if (exact.length === 1) return { kind: 'existing', id: exact[0].id } as const;
  const normalize = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim();
  const c = candidate.data;
  const urls = new Set(c.sources.map((s) => normalizedSource(s.url)));
  const possible = records.filter(
    ({ data: r }) =>
      normalize(r.edition) === normalize(c.edition) &&
      !(r.round && c.round && normalize(r.round) !== normalize(c.round)) &&
      normalize(r.organizer.name) === normalize(c.organizer.name) &&
      normalize(r.locality) === normalize(c.locality) &&
      (normalize(r.name) === normalize(c.name) ||
        r.sources.some((s) => urls.has(normalizedSource(s.url)))),
  );
  return exact.length || possible.length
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
  }).format(new Date(value + 'T12:00:00Z'));
}
export function calendar(records: Occurrence[], at: Date) {
  validateOccurrences(records);
  const upcoming: Occurrence[] = [],
    postponed: Occurrence[] = [],
    past: Occurrence[] = [];
  for (const record of records) {
    const r = record.data;
    if (r.editorialState !== 'approved') continue;
    if (r.status === 'postponed') postponed.push(record);
    else if ((r.end ?? r.start!) < localDay(at, r.timeZone)) past.push(record);
    else upcoming.push(record);
  }
  const sorted = (items: Occurrence[], direction: number) =>
    items.sort(
      (a, b) =>
        direction *
          (a.data.start ?? a.data.previousStart!).localeCompare(
            b.data.start ?? b.data.previousStart!,
          ) || a.id.localeCompare(b.id),
    );
  return {
    upcoming: sorted(upcoming, 1),
    postponed: sorted(postponed, 1),
    past: sorted(past, -1),
  };
}
