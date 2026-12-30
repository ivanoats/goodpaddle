import { describe, expect, it } from 'vitest';
import sample from '../fixtures/races/example.json';
import {
  calendar,
  displayDate,
  localDay,
  matchOccurrence,
  normalizedSource,
  raceId,
  raceSchema,
  validateOccurrences,
  type Race,
} from '../../src/lib/races';

const data = raceSchema.parse(sample);
const record = (id: string, overrides: Partial<Race> = {}) => ({
  id,
  data: { ...data, aliases: [], ...overrides },
});
describe('publication contract', () => {
  it.each(['kayak', 'surfski', 'oc1', 'oc2', 'oc6', 'shell'])(
    'checks eligibility evidence for %s',
    (craft) => {
      const sources = sample.sources.map((source) => ({
        ...source,
        facts: source.facts.map((fact) => (fact === 'sup' ? craft : fact)),
      }));
      expect(raceSchema.safeParse({ ...sample, sources }).success).toBe(
        ['kayak', 'surfski', 'oc1', 'oc2'].includes(craft),
      );
    },
  );
  it('rejects an approved race missing eligible craft evidence', () => {
    const sources = sample.sources.map((source) => ({
      ...source,
      facts: source.facts.filter((fact) => fact !== 'sup'),
    }));
    const result = raceSchema.safeParse({ ...sample, sources });
    expect(result.error?.issues.map((issue) => issue.message)).toEqual([
      'Missing evidence for an eligible paddling craft',
    ]);
  });
  it('uses the flat lowercase filename as the only ID', () => {
    expect(raceId('bay-2027.json')).toBe('bay-2027');
    for (const file of ['a/bay-2027.json', 'A.json', 'a.md', 'main.json'])
      expect(() => raceId(file)).toThrow();
    expect(raceSchema.safeParse({ ...sample, id: 'another' }).success).toBe(
      false,
    );
  });
  it.each([
    { start: '2027-02-29' },
    { end: '2026-03-14' },
    { status: 'unknown' },
    { timeZone: 'Seattle' },
    { start: undefined },
    { registration: { opens: '2027-03-12', closes: '2027-03-01' } },
    { sources: [{ ...sample.sources[0], url: 'ftp://example.org/notice' }] },
    { sources: [] },
    { sources: [{ ...sample.sources[0], edition: '2026' }] },
    { sources: [{ ...sample.sources[0], role: 'listing' }] },
    { status: 'postponed', previousStart: sample.start },
    { status: 'cancelled' },
    {
      status: 'cancelled',
      changeNote: 'Called off',
      sources: [{ ...sample.sources[0], role: 'registration' }],
    },
    { announced: sample.discovered },
  ])('rejects invalid data %o', (overrides) =>
    expect(raceSchema.safeParse({ ...sample, ...overrides }).success).toBe(
      false,
    ),
  );
  it('accepts a cancellation from an editor only with documented provenance', () => {
    const cancelled = (description?: string) =>
      raceSchema.safeParse({
        ...sample,
        status: 'cancelled',
        changeNote: 'Called off',
        sources: [
          {
            ...sample.sources[0],
            facts: ['race', 'date', 'place', 'sup', 'courses', 'entry'],
          },
          {
            ...sample.sources[0],
            role: 'editor',
            description,
            facts: ['change'],
          },
        ],
      }).success;
    expect(cancelled('Editor confirmed the cancellation.')).toBe(true);
    expect(cancelled()).toBe(false);
  });
  it('keeps the same occurrence through postponement, rescheduling and cancellation', () => {
    for (const updates of [
      { start: undefined, status: 'postponed' },
      { start: '2027-04-10', status: 'scheduled' },
      { start: '2027-04-10', status: 'cancelled' },
    ]) {
      const changed = raceSchema.parse({
        ...sample,
        ...updates,
        previousStart: sample.start,
        changeNote: 'Organizer update.',
      });
      expect(
        matchOccurrence({ id: 'bay', data: changed }, [{ id: 'bay', data }]),
      ).toEqual({ kind: 'existing', id: 'bay' });
    }
  });
  it('rejects duplicate occurrence IDs and provider aliases, allows shared websites', () => {
    expect(() => validateOccurrences([record('a'), record('a')])).toThrow(/ID/);
    expect(() =>
      validateOccurrences([
        { id: 'a', data },
        { id: 'b', data },
      ]),
    ).toThrow(/alias/);
    expect(() => validateOccurrences([record('a'), record('b')])).not.toThrow();
  });
  it.each([{ edition: '2028' }, { round: '2' }])(
    'flags conflicting metadata even for a known ID or alias: %o',
    (changes) => {
      const prior = record('bay-2027', { ...data, round: '1' });
      for (const id of ['bay-2027', 'renamed']) {
        const observation = record(id, { ...prior.data, ...changes });
        expect(matchOccurrence(observation, [prior])).toEqual({
          kind: 'review',
        });
      }
    },
  );
  it('resolves provider identity and sends uncertain matches for review', () => {
    expect(
      matchOccurrence({ id: 'incoming', data }, [{ id: 'old', data }]),
    ).toEqual({ kind: 'existing', id: 'old' });
    const existing = record('bay', { round: '1' });
    for (const changes of [{ edition: '2028' }, { round: '2' }])
      expect(matchOccurrence(record('new', changes), [existing]).kind).toBe(
        'new',
      );
    expect(
      matchOccurrence(record('new', { name: 'Renamed race' }), [existing]).kind,
    ).toBe('review');
    expect(
      matchOccurrence(record('other', data), [
        record('other'),
        { id: 'bay', data },
      ]).kind,
    ).toBe('review');
    expect(
      normalizedSource(
        'https://example.org/?utm_source=x&race=1&fbclid=2#info',
      ),
    ).toBe('https://example.org/?race=1');
  });
});
describe('calendar dates', () => {
  it.each(['America/Los_Angeles', 'America/Vancouver'])(
    'keeps the inclusive last local day in %s',
    (timeZone) => {
      for (const [last, midnight] of [
        ['2026-03-08', '2026-03-09T07:00:00Z'],
        ['2025-11-02', '2025-11-03T08:00:00Z'],
      ]) {
        const weekend = record('weekend', {
          start: `${last.slice(0, 8)}01`,
          end: last,
          timeZone,
        });
        expect(
          calendar([weekend], new Date(Date.parse(midnight) - 1)).upcoming,
        ).toEqual([weekend]);
        expect(calendar([weekend], new Date(midnight)).past).toEqual([weekend]);
      }
    },
  );
  it('sorts each section, hides pending entries and retains undated postponements', () => {
    const records = [
      record('b'),
      record('a'),
      record('c', { editorialState: 'pending' }),
      record('old', { start: '2026-01-01' }),
      record('older', { start: '2025-01-01' }),
      record('moved', {
        start: undefined,
        previousStart: sample.start,
        status: 'postponed',
      }),
    ];
    const result = calendar(records, new Date('2027-03-01T00:00Z'));
    expect(result.upcoming.map((r) => r.id)).toEqual(['a', 'b']);
    expect(result.past.map((r) => r.id)).toEqual(['old', 'older']);
    expect(result.postponed.map((r) => r.id)).toEqual(['moved']);
    expect(localDay(new Date('2027-03-01T00:00Z'), 'America/Los_Angeles')).toBe(
      '2027-02-28',
    );
    expect(displayDate(sample.start)).toBe('March 14, 2027');
    expect(displayDate(sample.start, true)).toBe('March 2027');
  });
});
