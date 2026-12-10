import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  use: { baseURL: 'http://127.0.0.1:8090', screenshot: process.env.CI ? 'off' : 'only-on-failure' },
  webServer: {
    command: 'python3 -m http.server 8090 --bind 127.0.0.1 --directory dist',
    url: 'http://127.0.0.1:8090',
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: 'phone-portrait', use: { viewport: { width: 390, height: 844 } } },
    { name: 'phone-landscape', use: { viewport: { width: 844, height: 390 } } },
    { name: 'tablet', use: { viewport: { width: 1024, height: 768 } } },
    { name: 'small-landscape', use: { viewport: { width: 568, height: 320 } } },
    { name: 'small-portrait', use: { viewport: { width: 320, height: 568 } } },
    { name: 'duo-open', use: { viewport: { width: 720, height: 540 } } },
  ],
});
