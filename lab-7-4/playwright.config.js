const { defineConfig, devices } = require('@playwright/test');

const baseURL = new URL(process.env.JUICE_SHOP_URL || 'http://127.0.0.1:3000');
if (baseURL.protocol !== 'http:' || !['localhost', '127.0.0.1', '[::1]'].includes(baseURL.hostname)) {
  throw new Error('JUICE_SHOP_URL must point to a local Juice Shop instance');
}

module.exports = defineConfig({
  testDir: './tests',
  workers: 1,
  timeout: 45_000,
  reporter: [
    ['list'],
    ['html', { open: 'never' }],
    ['json', { outputFile: 'test-results/results.json' }],
  ],
  use: {
    ...devices['Desktop Chrome'],
    baseURL: baseURL.origin,
    viewport: { width: 1440, height: 1000 },
    locale: 'en-US',
    actionTimeout: 8_000,
    navigationTimeout: 15_000,
    screenshot: 'only-on-failure',
    trace: 'on',
  },
});
