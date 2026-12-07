import { test, expect } from '@playwright/test';
test.use({ baseURL: 'http://127.0.0.1:4322' });
test('waterway, venue and keyboard selection survive style changes and history', async ({
  page,
}) => {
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
  await page.goto('/races/map/');
  await page.getByLabel('Waterway').selectOption('Fixture Bay');
  const pin = page.getByRole('button', {
    name: /Fixture shore · Organizer-confirmed launch \/ Approximate venue/,
  });
  await pin.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/venue=fixture-shore/);
  await expect(page.locator('#venue-selection')).toContainText('Fixture shore');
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
  await page.route('https://tiles.openfreemap.org/**', (route) =>
    route.abort(),
  );
  await page.goto('/races/map/?venue=unknown');
  await expect(page.locator('#map-status')).toContainText('could not load');
  await expect(page.locator('#race-list li:visible')).toHaveCount(3);
  await expect(
    page.getByRole('link', { name: 'Organizer instructions' }),
  ).toHaveAttribute('href', /example.org/);
});
test('returning from a waterway without pins clears the empty-map notice', async ({
  page,
}) => {
  await page.route('https://tiles.openfreemap.org/styles/**', (route) =>
    route.fulfill({ json: { version: 8, sources: {}, layers: [] } }),
  );
  await page.goto('/races/map/');
  await expect(page.locator('.venue-pin')).toHaveCount(1);
  await page.getByLabel('Waterway').selectOption('Unmapped Inlet');
  await expect(page.locator('#map-status')).toHaveText(
    'No mapped venues for this selection.',
  );
  await expect(page.locator('#race-list li:visible')).toHaveCount(1);
  await page.goBack();
  await expect(page.locator('.venue-pin')).toHaveCount(1);
  await expect(page.locator('#map-status')).toBeEmpty();
});
