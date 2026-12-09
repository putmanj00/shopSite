import { test, expect } from './support/test';

test.describe('/collections/all', { tag: '@smoke' }, () => {
  test('product grid is visible with at least one product', async ({ page }) => {
    await page.goto('/collections/all');
    // Wait for at least one product heading — auto-retry handles Shopify API latency
    await expect(page.getByRole('heading', { level: 3 }).first()).toBeVisible();
  });
});

// LCP guard: on a high-DPR phone the first product card must not pull a
// desktop-sized image. 412px @2.625 DPR picked w=1200 (316 KB) before the
// card's `sizes` capped phone density at ~2x; the cap selects w=750.
test.describe('product card image on a high-DPR phone', () => {
  test.use({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625 });

  test('first card fetches a phone-sized image', async ({ page }) => {
    await page.goto('/collections/all');
    const img = page.getByRole('list', { name: 'Products' }).locator('img').first();
    await expect(img).toBeVisible();
    await expect
      .poll(async () => {
        const src = await img.evaluate((el: HTMLImageElement) => el.currentSrc);
        return Number(new URL(src).searchParams.get('w'));
      })
      .toBeLessThanOrEqual(828);
  });
});
