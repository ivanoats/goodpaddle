import { execFileSync, spawn } from 'node:child_process';
import {
  cp,
  mkdtemp,
  mkdir,
  readFile,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export async function createSite() {
  const dir = await mkdtemp(join(tmpdir(), 'goodpaddle-calendar-'));
  const fixtureFiles = [
    'src',
    'public',
    'styled-system',
    'package.json',
    'tsconfig.json',
    'panda.config.ts',
    'postcss.config.cjs',
  ];
  await Promise.all(
    fixtureFiles.map((path) =>
      cp(resolve(path), join(dir, path), { recursive: true }),
    ),
  );
  await cp(resolve('astro.config.mjs'), join(dir, 'site.config.mjs'));
  // Astro and Vite normally cache under node_modules, which these sites share.
  await writeFile(
    join(dir, 'astro.config.mjs'),
    "import site from './site.config.mjs'; export default {...site,cacheDir:'./.cache/astro',vite:{...site.vite,cacheDir:'./.cache/vite'}};",
  );
  await symlink(resolve('node_modules'), join(dir, 'node_modules'), 'dir');
  const races = join(dir, 'src/content/races');
  await rm(races, { recursive: true, force: true });
  await mkdir(races);
  return dir;
}

export function build(dir) {
  execFileSync(
    process.execPath,
    [resolve('node_modules/astro/bin/astro.mjs'), 'build'],
    {
      cwd: dir,
      stdio: 'pipe',
      env: {
        ...process.env,
        ASTRO_TELEMETRY_DISABLED: '1',
        CALENDAR_BUILD_AT: '2027-03-14T12:00:00Z',
      },
    },
  );
}

export async function populate(dir) {
  const base = JSON.parse(
    await readFile(new URL('./races/example.json', import.meta.url), 'utf8'),
  );
  await mkdir(join(dir, 'src/content/venues'), { recursive: true });
  await writeFile(
    join(dir, 'src/content/venues/fixture-shore.json'),
    JSON.stringify({
      name: 'Fixture shore',
      waterways: ['Fixture Bay'],
      point: [-122.48, 48.7],
      source: 'https://example.org/location',
      checked: '2027-03-01',
    }),
  );
  const changes = {
    bay: {
      venueId: 'fixture-shore',
      seriesId: 'fixture-series',
      confirmedLaunch: {
        venueId: 'fixture-shore',
        source: base.sources[0].url,
      },
      sources: [
        { ...base.sources[0], facts: [...base.sources[0].facts, 'launch'] },
      ],
    },
    cancelled: {
      name: 'Cancelled fixture',
      venueId: 'fixture-shore',
      seriesId: 'fixture-series',
      status: 'cancelled',
      changeNote: 'The host cancelled this race.',
    },
    postponed: {
      name: 'Postponed fixture',
      waterways: ['Unmapped Inlet'],
      status: 'postponed',
      start: undefined,
      previousStart: base.start,
      changeNote: 'Awaiting a replacement date.',
    },
    past: { name: 'Past fixture', start: '2027-03-13' },
    pending: { name: 'Unpublished fixture', editorialState: 'pending' },
  };
  await Promise.all(
    Object.entries(changes).map(([id, overrides]) =>
      writeFile(
        join(dir, 'src/content/races', `${id}.json`),
        JSON.stringify({ ...base, ...overrides, aliases: [] }),
      ),
    ),
  );
}

async function populateMapLabels(dir) {
  const base = JSON.parse(
    await readFile(new URL('./races/example.json', import.meta.url), 'utf8'),
  );
  const venues = [
    ['editor-launch', 'East ramp', [-122.42, 48.72]],
    ['editor-venue', 'West park', [-122.62, 48.75]],
    ['prior-venue', 'South beach', [-122.54, 48.58]],
  ];
  await Promise.all(
    venues.flatMap(([id, name, point]) => {
      const source = 'https://example.org/location/' + id;
      const race = {
        ...base,
        name: name + ' race',
        venue: name,
        venueId: id,
        aliases: [],
        sources: [...base.sources],
      };
      if (id === 'prior-venue') {
        race.priorVenue = {
          edition: '2026',
          source: 'https://example.org/races/2026/south-beach',
        };
      } else {
        const facts = ['place'];
        if (id === 'editor-launch') {
          facts.push('launch');
          race.confirmedLaunch = { venueId: id, source };
        }
        race.sources.push({
          role: 'editor',
          edition: base.edition,
          checked: base.verified,
          url: source,
          description: 'Editor verified ' + name + ' for 2027.',
          facts,
        });
      }
      return [
        writeFile(
          join(dir, 'src/content/venues', id + '.json'),
          JSON.stringify({
            name,
            point,
            source,
            waterways: ['Fixture Sound'],
            checked: base.verified,
          }),
        ),
        writeFile(
          join(dir, 'src/content/races', id + '.json'),
          JSON.stringify(race),
        ),
      ];
    }),
  );
}

// Playwright serves only this temporary site's output on its fixture port.
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = await createSite();
  try {
    build(dir);
    await cp(
      join(dir, 'dist/races/index.html'),
      join(dir, 'public/empty-calendar.html'),
    );
    await populate(dir);
    await populateMapLabels(dir);
    build(dir);
    const preview = spawn(
      process.execPath,
      [
        resolve('node_modules/astro/bin/astro.mjs'),
        'preview',
        '--host',
        '127.0.0.1',
        '--port',
        '4322',
        '--ignore-lock',
      ],
      { cwd: dir, stdio: 'inherit' },
    );
    for (const signal of ['SIGINT', 'SIGTERM'])
      process.on(signal, () => preview.kill(signal));
    await new Promise((done) => preview.once('exit', done));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
