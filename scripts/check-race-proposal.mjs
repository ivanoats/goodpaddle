// Offline rehearsal with local Git refs. Human sign-off is verified on the PR.
import { execFileSync } from 'node:child_process';
import { basename } from 'node:path';
import { matchOccurrence, raceId, raceSchema } from '../src/lib/races.ts';
import { pathToFileURL } from 'node:url';

const occurrencePath = /^src\/content\/races\/[a-z0-9]+(?:-[a-z0-9]+)*\.json$/;

// Include the merge-base versions so withdrawals and corrections retain their old identities.
function changedOccurrences(git, base, tip, paths) {
  if (!paths.length) return [];
  const ancestor = git('merge-base', base, tip).trim();
  return [ancestor, tip].flatMap((revision) => {
    const names = git('ls-tree', '--name-only', '-z', revision, '--', ...paths)
      .split('\0')
      .filter(Boolean);
    return names.map((path) => ({
      id: raceId(basename(path)),
      data: raceSchema.parse(JSON.parse(git('show', `${revision}:${path}`))),
    }));
  });
}

export function checkRaceProposal({
  cwd,
  base,
  head,
  reviewed,
  competing = [],
}) {
  const git = (...args) =>
    execFileSync('/usr/bin/git', args, { cwd, encoding: 'utf8' });
  const commit = (ref) =>
    git('rev-parse', '--verify', '--end-of-options', `${ref}^{commit}`).trim();
  const baseId = commit(base);
  const headId = commit(head);
  if (headId !== commit(reviewed))
    throw new Error('Review the latest revision');
  const changes = (tip) =>
    git('diff', '--no-renames', '--name-only', '-z', `${baseId}...${tip}`, '--')
      .split('\0')
      .filter(Boolean);
  const paths = changes(headId);
  if (!paths.length) throw new Error('Empty proposal');
  if (paths.some((path) => !occurrencePath.test(path)))
    throw new Error('Expected an occurrence-only proposal');
  if (!competing.length) return paths;
  const candidates = changedOccurrences(git, baseId, headId, paths);
  for (const ref of competing) {
    const tip = commit(ref);
    const otherPaths = changes(tip).filter((path) => occurrencePath.test(path));
    if (otherPaths.some((path) => paths.includes(path)))
      throw new Error('Competing proposal changes the same occurrence');
    const otherRecords = changedOccurrences(git, baseId, tip, otherPaths);
    if (
      candidates.some(
        (candidate) => matchOccurrence(candidate, otherRecords).kind !== 'new',
      )
    )
      throw new Error(
        'Reconcile occurrence identities across competing proposals',
      );
  }
  return paths;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [base, head, reviewed, ...competing] = process.argv.slice(2);
  if (!reviewed)
    throw new Error(
      'Usage: node scripts/check-race-proposal.mjs BASE HEAD REVIEWED_COMMIT [COMPETING_HEAD ...]',
    );
  console.log(
    checkRaceProposal({ base, head, reviewed, competing }).join('\n'),
  );
}
