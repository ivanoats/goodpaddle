import { test, expect } from '@playwright/test';
import sharp from 'sharp';
test.use({ baseURL: 'http://127.0.0.1:4322' });
test.beforeEach(async ({ page }) => {
  const tile = await sharp({
    create: { width: 256, height: 256, channels: 3, background: '#aaddef' },
  })
    .png()
    .toBuffer();
  await page.route('https://tile.openstreetmap.org/**', (route) =>
    route.fulfill({ contentType: 'image/png', body: tile }),
  );
  await page.route('https://tiles.openfreemap.org/styles/**', (route) =>
    route.fulfill({
      json: {
        version: 8,
        sources: {},
        layers: [
          {
            id: 'water',
            type: 'background',
            paint: { 'background-color': '#aaddef' },
          },
        ],
      },
    }),
  );
});
test('waterway, venue and keyboard selection survive style changes and history', async ({
  page,
}) => {
  await page.goto('/races/map/');
  await expect(page.getByLabel('Basemap')).toHaveValue('osm');
  await page.getByLabel('Waterway').selectOption('Fixture Bay');
  const pin = page.getByRole('button', {
    name: /Fixture shore · Organizer-confirmed launch \/ Approximate venue/,
  });
  await pin.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/venue=fixture-shore/);
  await expect(page.locator('#venue-selection')).toContainText('Fixture shore');
  const race = page.locator('#race-list li:visible').first();
  await expect(
    race.getByRole('link', { name: 'Apple Maps directions' }),
  ).toHaveAttribute('href', 'https://maps.apple.com/?daddr=48.7,-122.48');
  await expect(
    race.getByRole('link', { name: 'Google Maps directions' }),
  ).toHaveAttribute(
    'href',
    'https://www.google.com/maps/dir/?api=1&destination=48.7,-122.48',
  );
  await page.getByLabel('Basemap').selectOption('bright');
  await expect(page.locator('#race-map')).toHaveAttribute('data-ready', 'true');
  await expect(pin).toBeVisible();
  await page.reload();
  await expect(page.locator('#race-list li:visible')).toHaveCount(2);
  await page.getByRole('button', { name: 'Show all venues' }).click();
  await page.goBack();
  await expect(page.locator('#venue-selection')).toBeVisible();
});
test('unavailable tiles leave the calendar and location evidence accessible', async ({
  page,
}) => {
  await page.route('https://tile.openstreetmap.org/**', (route) =>
    route.abort(),
  );
  await page.goto('/races/map/?venue=unknown');
  await expect(page.locator('#map-status')).toContainText('could not load');
  await expect(page.locator('#race-list li:visible')).toHaveCount(6);
  await expect(
    page.getByRole('link', { name: 'Organizer instructions' }),
  ).toHaveAttribute('href', /example.org/);
});
test('no WebGL leaves the race list and location evidence usable', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = new Proxy(getContext, {
      apply(target, canvas, args) {
        if (['webgl', 'webgl2', 'experimental-webgl'].includes(args[0]))
          return null;
        return Reflect.apply(target, canvas, args);
      },
    });
  });
  await page.goto('/races/map/?venue=unknown');
  await expect(page.locator('#map-status')).toContainText(
    'The interactive map is unavailable',
  );
  await expect(page.getByLabel('Basemap')).toBeDisabled();
  await expect(page.locator('#race-list li:visible')).toHaveCount(6);
  await page.getByLabel('Waterway').selectOption('Fixture Bay');
  await expect(page.locator('#race-list li:visible')).toHaveCount(2);
  await expect(
    page.getByRole('link', { name: 'Organizer instructions' }),
  ).toHaveAttribute('href', /example.org/);
});

test('returning from a waterway without pins clears the empty-map notice', async ({
  page,
}) => {
  await page.goto('/races/map/');
  await expect(page.locator('.venue-pin')).toHaveCount(4);
  await page.getByLabel('Waterway').selectOption('Unmapped Inlet');
  await expect(page.locator('#map-status')).toHaveText(
    'No mapped venues for this selection.',
  );
  await expect(page.locator('#race-list li:visible')).toHaveCount(1);
  await page.goBack();
  await expect(page.locator('.venue-pin')).toHaveCount(4);
  await expect(page.locator('#map-status')).toBeEmpty();
});

for (const [id, name, label, symbol] of [
  ['editor-launch', 'East ramp', 'Editor-confirmed launch', '✓'],
  ['editor-venue', 'West park', 'Editor-confirmed venue', '✓'],
  ['prior-venue', 'South beach', '2026 venue — unconfirmed for 2027', '?'],
]) {
  test(`${label} retains its evidence through style and history changes`, async ({
    page,
  }) => {
    await page.goto('/races/map/');
    const pin = page.getByRole('button', {
      name: `${name} · ${label}`,
      exact: true,
    });
    const row = page.locator(`#race-list li[data-venue="${id}"]`);
    const checkSelection = async () => {
      await expect(pin).toHaveText(symbol);
      await expect(pin).toHaveAttribute('aria-pressed', 'true');
      await expect(row).toBeVisible();
      await expect(row.locator('.atlas-precision strong')).toHaveText(label);
      if (id === 'prior-venue') {
        await expect(
          row.getByRole('link', { name: '2026 race details' }),
        ).toHaveAttribute('href', 'https://example.org/races/2026/south-beach');
      } else {
        await expect(row.locator('.atlas-precision')).toContainText(
          `Editor verified ${name} for 2027.`,
        );
        await expect(row.locator('.atlas-precision small')).toContainText(
          '2027',
        );
      }
    };
    await pin.focus();
    await page.keyboard.press('Enter');
    await checkSelection();
    await page.getByLabel('Basemap').selectOption('bright');
    await expect(page.locator('#race-map')).toHaveAttribute(
      'data-ready',
      'true',
    );
    await checkSelection();
    await page.getByRole('button', { name: 'Show all venues' }).click();
    await page.goBack();
    await checkSelection();
  });
}
