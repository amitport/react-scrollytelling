import { defineConfig } from '@playwright/test';

const consumer = process.env.SCROLLYTELLING_TEST_CONSUMER;
if (!consumer) throw new Error('Run consumer browser tests through npm run test:package');

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  workers: 2,
  fullyParallel: true,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4176',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4176 --strictPort',
    cwd: consumer,
    url: 'http://127.0.0.1:4176',
    reuseExistingServer: false,
  },
});
