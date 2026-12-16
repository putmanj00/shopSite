import type { Page } from 'playwright/test';

/**
 * Call before leaving a page. WebKit logs link prefetches cancelled by a
 * navigation as page errors, which the shared guard in ./test fails on.
 * The pause covers links that scroll into view after the page first went idle
 * (networkidle resolves at once if it was already reached).
 */
export async function settle(page: Page) {
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(500);
  await page.waitForLoadState('networkidle');
}
