import { existsSync } from 'node:fs';
import { test, expect } from './support/test';
import { TEST_PRODUCT_HANDLE } from './support/shopify-test-product';

// Screenshot comparison of the homepage and a product page at desktop and
// phone sizes, against approved baselines kept in the repo
// (e2e/visual.spec.ts-snapshots/). A broken, missing or stretched image
// changes the picture, so this fails even when no single check notices.
//
// Baselines are made on CI's Linux runner (fonts render differently on other
// machines): Actions → "Visual baselines" → Run workflow on the branch. It
// commits the PNGs. Re-run it after an intended visual change and review the
// committed images in the PR diff. Without baselines the test is skipped.
//
// CI-only: the fixture store (ci-* products) keeps the content stable.

const VIEWS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'phone', width: 390, height: 844 },
];
const PAGES = [
  { name: 'home', path: '/' },
  { name: 'product', path: `/products/${TEST_PRODUCT_HANDLE}` },
];

test.describe('Visual baselines', { tag: '@visual' }, () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'baselines are Chromium-only');
  test.skip(!!process.env.BASE_URL, 'baselines match the CI fixture store only');

  for (const view of VIEWS) {
    for (const pg of PAGES) {
      test(`${pg.name} at ${view.name}`, async ({ page, isMobile }, testInfo) => {
        test.skip(isMobile, 'viewport set explicitly; one run is enough');
        const file = `${pg.name}-${view.name}.png`;
        // Only an explicit --update-snapshots=all|changed run makes baselines.
        const updating = ['all', 'changed'].includes(testInfo.config.updateSnapshots);
        test.skip(
          !updating && !existsSync(testInfo.snapshotPath(file, { kind: 'screenshot' })),
          `no baseline yet (${file}); run the "Visual baselines" workflow`
        );
        await page.setViewportSize({ width: view.width, height: view.height });
        await page.goto(pg.path);
        await page.waitForLoadState('networkidle');
        // Load every lazy image, then settle back at the top.
        await page.evaluate(async () => {
          for (const img of document.querySelectorAll('img')) img.loading = 'eager';
          for (let y = 0; y < document.body.scrollHeight; y += 600) {
            window.scrollTo(0, y);
            await new Promise(r => setTimeout(r, 80));
          }
          window.scrollTo(0, 0);
          await Promise.all(
            [...document.querySelectorAll('img')].map(i =>
              i.complete ? null : i.decode().catch(() => null)
            )
          );
        });
        await expect(page).toHaveScreenshot(file, {
          fullPage: true,
          animations: 'disabled',
          caret: 'hide',
          maxDiffPixelRatio: 0.01,
          timeout: 30_000,
        });
      });
    }
  }
});
