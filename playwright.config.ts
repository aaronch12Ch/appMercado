import { defineConfig, devices } from '@playwright/test';

const api = 'http://127.0.0.1:8299';

export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.spec.ts',
  // La API simulada guarda estado: las pruebas van de una en una.
  workers: 1,
  forbidOnly: !!process.env['CI'],
  use: { baseURL: 'http://localhost:4300', trace: 'retain-on-failure', contextOptions: { reducedMotion: 'reduce' } },
  projects: [
    { name: 'computer', use: { ...devices['Desktop Chrome'], channel: process.env['BROWSER_CHANNEL'] } },
    { name: 'phone', use: { ...devices['Pixel 7'], channel: process.env['BROWSER_CHANNEL'] } },
  ],
  webServer: [
    { command: 'node e2e/MockApi.mjs', url: `${api}/api/v1/zones`, reuseExistingServer: false },
    {
      command: 'node dist/appMercado/server/server.mjs',
      url: 'http://localhost:4300/health',
      env: { PORT: '4300', API_URL: api },
      reuseExistingServer: false,
    },
  ],
});
