// Runs the built page (`npm run build` first) and the real seller. Only the visitor's AI Wallet is played.

import { defineConfig, devices } from '@playwright/test';

const WEB = 'http://localhost:3100';
// The address `npm run build` wrote into the page's rewrite, unless SELLER_URL named another.
const SELLER = 'http://127.0.0.1:8000';
const python = process.platform === 'win32' ? '.venv\\Scripts\\python.exe' : '.venv/bin/python';

export default defineConfig({
  testDir: './e2e',
  testMatch: '*.e2e.ts',
  fullyParallel: true,
  workers: 3,
  timeout: 20_000,
  forbidOnly: Boolean(process.env.CI),
  use: { baseURL: WEB, actionTimeout: 5_000, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: `${python} -m haggle_seller`,
      cwd: '../seller',
      url: `${SELLER}/healthz`,
      env: { PORT: '8000', HAGGLE_HOSTS: '127.0.0.1:8000', HAGGLE_ORIGINS: WEB },
    },
    { command: 'npm start -- -p 3100', url: WEB },
  ],
});
