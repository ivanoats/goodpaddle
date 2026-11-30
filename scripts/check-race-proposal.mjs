// Offline rehearsal with local Git refs. Human sign-off is verified on the PR.
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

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
  if (
    paths.some(
      (path) =>
        !/^src\/content\/races\/[a-z0-9]+(?:-[a-z0-9]+)*\.json$/.test(path),
    )
  )
    throw new Error('Expected an occurrence-only proposal');
  for (const ref of competing)
    if (changes(commit(ref)).some((path) => paths.includes(path)))
      throw new Error('Competing proposal changes the same occurrence');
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
