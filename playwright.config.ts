import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './tests/browser',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:4321',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    ...(process.env.CROSS_BROWSER
      ? [
          {
            name: 'firefox',
            use: {
              ...devices['Desktop Firefox'],
              // Use the virtual display in Linux CI for software WebGL2.
              headless: !process.env.CI || process.platform !== 'linux',
              launchOptions: {
                // Firefox blocks WebGL2 by default on GPU-less CI runners.
                firefoxUserPrefs: { 'webgl.force-enabled': true },
              },
            },
          },
          { name: 'webkit', use: { ...devices['Desktop Safari'] } },
        ]
      : []),
  ],
  webServer: [
    {
      command: 'npm run preview -- --host 127.0.0.1 --port 4321 --ignore-lock',
      url: 'http://127.0.0.1:4321',
      reuseExistingServer: !process.env.CI,
    },
    {
      command: 'node tests/fixtures/calendar-site.mjs',
      url: 'http://127.0.0.1:4322/races/',
      reuseExistingServer: false,
    },
  ],
});
