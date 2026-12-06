// Compare an editor's local observation with the collection and outstanding proposals.
import { readFile, readdir } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { pathToFileURL } from 'node:url';
import {
  matchOccurrence,
  normalizedSource,
  raceId,
  raceSchema,
} from '../src/lib/races.ts';

async function readOccurrence(path) {
  return {
    id: raceId(basename(path)),
    data: raceSchema.parse(JSON.parse(await readFile(path, 'utf8'))),
  };
}

function substantiveFields(race) {
  const facts = { ...race };
  delete facts.verified;
  delete facts.discovered;
  facts.sources = race.sources.map((source) => {
    const evidence = {
      ...source,
      url: source.url ? normalizedSource(source.url) : undefined,
    };
    delete evidence.checked;
    return evidence;
  });
  return facts;
}

export async function reviewRace(
  candidatePath,
  collection,
  openProposals = [],
) {
  const candidate = await readOccurrence(candidatePath);
  const files = (await readdir(collection))
    .filter((name) => name.endsWith('.json'))
    .map((name) => join(collection, name));
  const [published, proposed] = await Promise.all([
    Promise.all(files.map(readOccurrence)),
    Promise.all(openProposals.map(readOccurrence)),
  ]);
  const publishedMatch = matchOccurrence(candidate, published);
  if (publishedMatch.kind === 'review') return publishedMatch;
  const publishedRecord = published.find(
    (record) => record.id === publishedMatch.id,
  );
  const proposalMatch = matchOccurrence(candidate, proposed);
  if (
    publishedRecord &&
    (proposalMatch.kind !== 'new' ||
      matchOccurrence(publishedRecord, proposed).kind !== 'new')
  )
    return { kind: 'review' };
  const match = publishedRecord ? publishedMatch : proposalMatch;
  if (match.kind !== 'existing') return match;
  const existing =
    publishedRecord ?? proposed.find((record) => record.id === match.id);
  return {
    kind: isDeepStrictEqual(
      substantiveFields(existing.data),
      substantiveFields(candidate.data),
    )
      ? 'unchanged'
      : 'update',
    id: match.id,
  };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [candidate, ...open] = process.argv.slice(2);
  if (!candidate)
    throw new Error(
      'Usage: node scripts/review-race.mjs OBSERVATION.json [OPEN_PROPOSAL.json ...]',
    );
  console.log(await reviewRace(candidate, 'src/content/races', open));
}
