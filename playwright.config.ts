import { defineConfig, devices } from '@playwright/test'

const address = 'http://127.0.0.1:4173'

export default defineConfig({
  testDir: 'tests',
  timeout: 40_000,
  use: { baseURL: address, viewport: devices['iPhone 15'].viewport, hasTouch: true, locale: 'pt-BR' },
  webServer: { command: 'pnpm preview', url: address, reuseExistingServer: true },
})
