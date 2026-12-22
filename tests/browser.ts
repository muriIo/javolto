import { test as base, chromium } from '@playwright/test'

/** Uses an already running Chrome when CHROME_URL is set (see scripts/test-app-on-windows.sh). */
export const test = base.extend<object, object>({
  browser: [
    async ({ browserName: _ }, use) => {
      const url = process.env.CHROME_URL
      const browser = url ? await chromium.connectOverCDP(url) : await chromium.launch()
      await use(browser)
      await browser.close()
    },
    { scope: 'worker' },
  ],
})

export { expect } from '@playwright/test'
