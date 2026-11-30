import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { reviewRace } from '../../scripts/review-race.mjs';
import { checkRaceProposal } from '../../scripts/check-race-proposal.mjs';

test('rehearse data-only review against exact revisions and competing proposals', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'goodpaddle-review-'));
  const git = (...args) =>
    execFileSync(
      'git',
      [
        '-c',
        'user.name=Fixture',
        '-c',
        'user.email=fixture@example.org',
        '-c',
        'commit.gpgsign=false',
        '-c',
        'core.hooksPath=/dev/null',
        ...args,
      ],
      { cwd, encoding: 'utf8' },
    ).trim();
  const save = () => {
    git('add', '.');
    git('commit', '-qm', 'Fixture change');
    return git('rev-parse', 'HEAD');
  };
  const path = 'src/content/races/bay.json';
  try {
    git('init', '-q');
    git('commit', '--allow-empty', '-qm', 'Fixture base');
    const base = git('rev-parse', 'HEAD');
    await mkdir(join(cwd, 'src/content/races'), { recursive: true });
    const original = await readFile(
      new URL('../fixtures/races/example.json', import.meta.url),
      'utf8',
    );
    await writeFile(join(cwd, path), original);
    const collection = join(cwd, 'src/content/races');
    const observation = join(cwd, 'bay.json');
    const observe = (data) =>
      writeFile(
        observation,
        JSON.stringify({ ...JSON.parse(original), ...data }),
      );
    await observe({
      verified: '2027-03-02',
      sources: JSON.parse(original).sources.map((source) => ({
        ...source,
        checked: '2027-03-02',
      })),
    });
    assert.deepEqual(await reviewRace(observation, collection), {
      kind: 'unchanged',
      id: 'bay',
    });
    await observe({ start: '2027-03-15' });
    assert.deepEqual(await reviewRace(observation, collection), {
      kind: 'update',
      id: 'bay',
    });
    assert.equal(
      (await reviewRace(observation, collection, [join(cwd, path)])).kind,
      'review',
    );
    const altName = join(cwd, 'bay-race.json');
    const sample = JSON.parse(original);
    await writeFile(altName, JSON.stringify({ ...sample, aliases: [] }));
    assert.deepEqual(await reviewRace(observation, collection, [altName]), {
      kind: 'review',
    });
    await rm(altName);
    await rm(observation);
    const approved = save();
    const check = (head, reviewed, competing = []) =>
      checkRaceProposal({ cwd, base, head, reviewed, competing });
    assert.deepEqual(check(approved, approved), [path]);
    await writeFile(join(cwd, path), original);
    assert.equal(git('status', '--porcelain'), '');
    const update = (start) =>
      writeFile(
        join(cwd, path),
        JSON.stringify({ ...JSON.parse(original), start }),
      );
    await update('2027-03-21');
    const corrected = save();
    assert.throws(() => check(corrected, approved), /latest revision/);
    git('checkout', '--detach', '-q', approved);
    await update('2027-03-22');
    const competing = save();
    assert.throws(
      () => check(corrected, corrected, [competing]),
      /same occurrence/,
    );
    await writeFile(join(cwd, 'unrelated.js'), '// fixture');
    const mixed = save();
    assert.throws(() => check(mixed, mixed), /occurrence-only/);
    git('checkout', '--detach', '-q', base);
    await mkdir(collection, { recursive: true });
    const alternative = join(collection, 'bay-race.json');
    await writeFile(alternative, original);
    const sameAlias = save();
    assert.throws(
      () => check(approved, approved, [sameAlias]),
      /Reconcile occurrence identities/,
    );
    await writeFile(alternative, JSON.stringify({ ...sample, aliases: [] }));
    const plausibleMatch = save();
    assert.throws(
      () => check(approved, approved, [plausibleMatch]),
      /Reconcile occurrence identities/,
    );
    await writeFile(
      alternative,
      JSON.stringify({
        ...sample,
        edition: '2028',
        editorialState: 'pending',
        aliases: [],
      }),
    );
    const anotherEdition = save();
    assert.deepEqual(check(approved, approved, [anotherEdition]), [path]);
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
});
