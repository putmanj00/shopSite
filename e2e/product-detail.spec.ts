import { test, expect } from './support/test';
import {
  TEST_PRODUCT_HANDLE,
  TEST_PRODUCT_TITLE,
} from './support/shopify-test-product';

test.describe('Product detail page', { tag: '@smoke' }, () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(`/products/${TEST_PRODUCT_HANDLE}`);
  });

  test('product title heading is visible', async ({ page }) => {
    await expect(
      page.getByRole('heading', { name: TEST_PRODUCT_TITLE, level: 1 })
    ).toBeVisible();
  });

  test('product image is visible', async ({ page }) => {
    // Next.js Image component renders an <img> — first image on the page is the product image
    await expect(page.getByRole('img').first()).toBeVisible();
  });

  // Lightbox (components/image-gallery.tsx → product-lightbox.tsx): tapping
  // the main photo opens a full-screen zoomable viewer loaded on demand.
  test('main photo opens the lightbox and the close button closes it', async ({ page }) => {
    const trigger = page.getByRole('button', { name: /^Enlarge photo 1 of \d+$/ });
    // Named lookup: the cart drawer is also role=dialog (always mounted).
    const dialog = page.getByRole('dialog', { name: `${TEST_PRODUCT_TITLE} photos` });
    await expect(dialog).toHaveCount(0);
    await trigger.click();
    await expect(dialog).toBeVisible();
    // Full-size source: largest srcset entry is the untouched Shopify original.
    await expect(dialog.getByRole('img').first()).toHaveAttribute('srcset', /\d+w/);
    await dialog.getByRole('button', { name: 'Close photo viewer' }).click();
    await expect(dialog).toHaveCount(0);
  });

  test('lightbox arrow keys move between photos', async ({ page }) => {
    const trigger = page.getByRole('button', { name: /^Enlarge photo 1 of \d+$/ });
    const total = Number((await trigger.getAttribute('aria-label'))?.match(/of (\d+)$/)?.[1]);
    test.skip(total < 2, 'test product has a single photo');
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: `${TEST_PRODUCT_TITLE} photos` });
    await expect(dialog.getByRole('group', { name: `Photo 1 of ${total}` })).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await expect(dialog.getByRole('group', { name: `Photo 2 of ${total}` })).toBeVisible();
    await page.keyboard.press('Escape');
    // The page gallery follows the photo last viewed in the lightbox.
    await expect(page.getByRole('button', { name: `Enlarge photo 2 of ${total}` })).toBeVisible();
  });

  // Facets replace the old "Category:" / "Tags:" rows: shoppers see catalog
  // labels ("Rainbow · Yin-Yang"), never raw Shopify tags like garment:tee.
  test('no raw tags; facets link to the filtered category', async ({ page }) => {
    const main = page.getByRole('main');
    await expect(main.getByText(/^Tags:$/)).toHaveCount(0);
    const text = await main.innerText();
    expect(text).not.toMatch(/\b(color|design|garment|size|material|stone|style):[a-z0-9-]+\b/);
    const facets = page.getByRole('list', { name: 'Catalogued under' }).getByRole('link');
    if ((await facets.count()) === 0) return; // fixture without catalog tags
    const href = await facets.first().getAttribute('href');
    expect(href).toMatch(/^\/collections\/[a-z-]+\?[a-z]+=/);
    await facets.first().click();
    await expect(page).toHaveURL(new RegExp(href!.replace(/[?]/g, '\\?')));
    await expect(page.getByRole('heading', { name: TEST_PRODUCT_TITLE })).toBeVisible();
  });

  test('add to cart button is visible and enabled', async ({ page }) => {
    // The main CTA; on phones the sticky bar renders a second Add to Cart.
    const addToCartButton = page.locator('#main-add-to-cart');
    await expect(addToCartButton).toBeVisible();
    await expect(addToCartButton).toBeEnabled();
  });

  test('reviews section renders with a working submit form', async ({ page }) => {
    // Reviews heading is always present (Judge.me widget when reviews exist,
    // honest brand zero-state otherwise).
    await expect(
      page.getByRole('heading', { name: 'Reviews', level: 2 })
    ).toBeVisible();

    // The brand-native "Write a note" form opens and exposes a rating control.
    const openForm = page.getByRole('button', { name: 'Write a note' });
    await expect(openForm).toBeVisible();
    await openForm.click();

    await expect(page.getByRole('radiogroup', { name: 'Star rating' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Submit note' })).toBeVisible();
  });
});

// LCP guard: on a high-DPR phone the PDP main photo must not pull a
// desktop-sized image. 412px @2.625 DPR picked w=1200 (316 KB) before the
// gallery's `sizes` capped phone density at ~2x; the cap selects w=750.
test.describe('product main image on a high-DPR phone', () => {
  test.use({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625 });

  test('main photo fetches a phone-sized image', async ({ page }) => {
    await page.goto(`/products/${TEST_PRODUCT_HANDLE}`);
    const img = page.getByRole('button', { name: /^Enlarge photo 1 of \d+$/ }).locator('img');
    await expect(img).toBeVisible();
    await expect
      .poll(async () => {
        const src = await img.evaluate((el: HTMLImageElement) => el.currentSrc);
        return Number(new URL(src).searchParams.get('w'));
      })
      .toBeLessThanOrEqual(828);
  });
});
