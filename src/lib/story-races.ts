import type { CollectionEntry } from 'astro:content';
import type { Occurrence } from './races';

import seriesDirectory from '../data/race-series.json';
export const knownSeries = new Map(Object.entries(seriesDirectory));

export function storyRaces(
  story: NonNullable<CollectionEntry<'posts'>['data']['story']>,
  races: Occurrence[],
) {
  const subject = story.subject;
  const approved = races.filter((r) => r.data.editorialState === 'approved');
  const editions =
    subject.kind === 'race' ? [subject.edition] : subject.editions;
  if (
    !editions &&
    (subject.kind !== 'series' ||
      !subject.period ||
      !knownSeries.has(subject.id))
  ) {
    throw new Error(
      `Series retrospective needs a known series and period: ${subject.id}`,
    );
  }
  const matches = approved.filter(
    (r) =>
      (!editions || editions.includes(r.data.edition)) &&
      (subject.kind === 'race'
        ? r.id === subject.id
        : r.data.seriesId === subject.id),
  );
  if (
    editions?.some(
      (edition) => !matches.some((r) => r.data.edition === edition),
    )
  )
    throw new Error(
      `Story references an unknown race or series edition: ${subject.id}`,
    );
  return matches.toSorted((a, b) =>
    (a.data.start ?? a.data.previousStart ?? '').localeCompare(
      b.data.start ?? b.data.previousStart ?? '',
    ),
  );
}
