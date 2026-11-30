import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
test.use({ baseURL: 'http://127.0.0.1:4322' });

for (const scheme of ['light', 'dark'] as const) {
  test(`calendar reading order and accessibility in ${scheme}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    for (const width of [320, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      for (const path of ['/races/', '/empty-calendar.html']) {
        await page.goto(path);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        expect(
          (
            await new AxeBuilder({ page })
              .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
              .analyze()
          ).violations,
        ).toEqual([]);
      }
    }
  });
}
test.describe('static reading', () => {
  test.use({ javaScriptEnabled: false });
  test('opens Races by keyboard and follows the organizer source', async ({
    page,
    browserName,
  }) => {
    await page.goto('/');
    const next =
      browserName === 'webkit' && process.platform === 'darwin'
        ? 'Alt+Tab'
        : 'Tab';
    const link = page.getByRole('link', { name: 'Races', exact: true });
    for (
      let i = 0;
      i < 12 && !(await link.evaluate((el) => el === document.activeElement));
      i++
    )
      await page.keyboard.press(next);
    await expect(link).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/races\/$/);
    await page.keyboard.press(next);
    await expect(
      page.getByRole('link', { name: 'Skip to content' }),
    ).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('main')).toBeFocused();
    await expect(page.locator('#cancelled strong')).toHaveText('Cancelled');
    await page.locator('#bay summary').click();
    const url = 'https://example.org/schedule?edition=2027';
    await page.route(url, (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: 'Fixture organizer schedule',
      }),
    );
    await page
      .getByRole('link', { name: 'Fixture Bay Race organizer source' })
      .click();
    await expect(page).toHaveURL(url);
  });
});
