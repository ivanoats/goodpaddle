import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, rm, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { load } from 'cheerio';
import { build, createSite, populate } from '../fixtures/calendar-site.mjs';

test('calendar publishes reviewed occurrences through the installed Astro loader', async () => {
  const dir = await createSite();
  const output = () => readFile(join(dir, 'dist/races/index.html'), 'utf8');
  const race = (name) => join(dir, 'src/content/races', name);
  try {
    build(dir);
    assert.match(await output(), /No verified upcoming dated races/);
    await populate(dir);
    build(dir);
    const map = load(
      await readFile(join(dir, 'dist/races/map/index.html'), 'utf8'),
    );
    assert.deepEqual(
      map('#race-list li strong')
        .map((_, el) => map(el).text())
        .get(),
      [
        'Organizer-confirmed launch',
        'Approximate venue',
        'Location to be mapped',
      ],
    );
    const html = await output(),
      document = load(html);
    assert.equal(document('h1').length, 1);
    const graph = JSON.parse(
      document('script[type="application/ld+json"]').text(),
    );
    assert.equal(graph['@graph'].length, 5);
    const feed = await readFile(join(dir, 'dist/races/calendar.ics'), 'utf8');
    assert.match(feed, /UID:bay@goodpaddle.com/);
    assert.doesNotMatch(feed, /Unpublished fixture/);
    assert.equal(document('a[download]').attr('href'), '/races/calendar.ics');
    assert.equal(document('nav a[href="/races/"]').length, 1);
    assert.equal(
      document('link[rel=canonical]').attr('href'),
      'https://www.goodpaddle.com/races/',
    );
    assert.deepEqual(
      document('main li[id]')
        .map((_, e) => e.attribs.id)
        .get(),
      ['bay', 'cancelled', 'postponed', 'past'],
    );
    assert.match(document('#postponed').text(), /Previously announced/);
    assert.match(document('#bay').text(), /Closing date not announced/);
    assert.equal(document('a[href="https://example.org/entry"]').length, 1);
    assert.doesNotMatch(html, /Unpublished fixture/);
    const sitemap = await readFile(join(dir, 'dist/sitemap-0.xml'), 'utf8');
    const racePaths = load(sitemap, { xmlMode: true })('loc')
      .map((_, loc) => new URL(loc.children[0].data).pathname)
      .get()
      .filter((path) => path.startsWith('/races/'));
    assert.deepEqual(racePaths.sort(), [
      '/races/',
      '/races/map/',
      '/races/submit/',
    ]);
    const intake = load(
      await readFile(join(dir, 'dist/races/submit/index.html'), 'utf8'),
    );
    assert.deepEqual(
      intake('form[method="post"][data-netlify="true"]')
        .map((_, form) => form.attribs.name)
        .get(),
      ['race-venue', 'race-story'],
    );
    assert.deepEqual(
      intake('form[method="post"]')
        .map((_, form) => form.attribs.action)
        .get(),
      ['/races/submit/thanks/', '/races/submit/thanks/'],
    );
    const thanks = await readFile(
      join(dir, 'dist/races/submit/thanks/index.html'),
      'utf8',
    );
    assert.match(thanks, /<meta name="robots" content="noindex"/);
    assert.match(
      thanks,
      /<link rel="canonical" href="https:\/\/www\.goodpaddle\.com\/races\/submit\/thanks\/"/,
    );
    assert.doesNotMatch(sitemap, /pending/);
    const source = JSON.parse(await readFile(race('bay.json'), 'utf8'));
    await writeFile(
      race('bay.json'),
      JSON.stringify({ ...source, start: '2027-03-20' }),
    );
    build(dir);
    assert.match(load(await output())('#bay').text(), /March 20, 2027/);
    await writeFile(
      race('bay.json'),
      JSON.stringify({ ...source, editorialState: 'pending' }),
    );
    build(dir);
    assert.doesNotMatch(await output(), /Fixture Bay Race/);
    await mkdir(race('nested'));
    await writeFile(race('nested/bay.json'), JSON.stringify(source));
    assert.throws(() => build(dir), /Invalid race filename/);
    await rm(race('nested'), { recursive: true });
    await writeFile(
      join(dir, 'src/content/pages/races.md'),
      '---\ntitle: Collision\ndescription: Collision\n---\n',
    );
    assert.throws(() => build(dir), /Reserved page route/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('race and series stories link back to their approved editions', async () => {
  const dir = await createSite();
  try {
    await populate(dir);
    for (const [slug, subject] of Object.entries({
      'race-account': { kind: 'race', id: 'bay', edition: '2027' },
      'series-account': {
        kind: 'series',
        id: 'fixture-series',
        editions: ['2027'],
      },
    })) {
      await writeFile(
        join(dir, 'src/content/posts', `${slug}.md`),
        [
          '---',
          `title: ${slug}`,
          'description: Editorial test fixture',
          'published: 2026-12-06',
          `story: ${JSON.stringify({
            byline: 'Fixture paddler',
            subject,
            results: 'https://pnw.paddlerace.org/',
          })}`,
          '---',
          'A story in the test fixture.',
        ].join('\n'),
      );
    }
    build(dir);
    const html = async (path) =>
      load(await readFile(join(dir, 'dist', path, 'index.html'), 'utf8'));
    const calendar = await html('races');
    assert.equal(calendar('#bay a[href^="/blog/"]').length, 2);
    assert.equal(calendar('#cancelled a[href^="/blog/"]').length, 1);
    const series = await html('blog/series-account');
    assert.match(series('article').text(), /Fixture paddler/);
    assert.equal(series('article a[href^="/races/#"]').length, 2);
    assert.equal(
      series('a[href="https://pnw.paddlerace.org/"]').text(),
      'Series standings on PaddleRace',
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
