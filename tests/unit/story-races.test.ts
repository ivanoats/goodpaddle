import { expect, it } from 'vitest';
import { storyRaces } from '../../src/lib/story-races';
import { raceSchema } from '../../src/lib/races';
import base from '../fixtures/races/example.json';
const race = {
  id: 'bay',
  data: raceSchema.parse({ ...base, seriesId: 'winter' }),
};
it('relates a story only to approved races in the specified editions', () => {
  const byline = 'Paddler';
  expect(
    storyRaces(
      { byline, subject: { kind: 'race', id: 'bay', edition: '2027' } },
      [race],
    ),
  ).toEqual([race]);
  expect(
    storyRaces(
      { byline, subject: { kind: 'series', id: 'winter', editions: ['2027'] } },
      [race],
    ),
  ).toEqual([race]);
  expect(() =>
    storyRaces(
      { byline, subject: { kind: 'race', id: 'bay', edition: '2026' } },
      [race],
    ),
  ).toThrow();
  expect(() =>
    storyRaces(
      { byline, subject: { kind: 'series', id: 'winter', editions: ['2027'] } },
      [{ ...race, data: { ...race.data, editorialState: 'pending' } }],
    ),
  ).toThrow();
});
it('requires edition-specific launch evidence and a matching venue', () => {
  const venueId = 'beach',
    source = base.sources[0].url;
  const record = {
    ...base,
    venueId,
    confirmedLaunch: { venueId, source },
    sources: [
      { ...base.sources[0], facts: [...base.sources[0].facts, 'launch'] },
    ],
  };
  expect(raceSchema.safeParse(record).success).toBe(true);
  for (const change of [
    { venueId: 'other' },
    { sources: base.sources },
    { sources: [{ ...record.sources[0], role: 'listing' }] },
    { sources: [{ ...record.sources[0], edition: '2026' }] },
  ]) {
    expect(raceSchema.safeParse({ ...record, ...change }).success).toBe(false);
  }
});
