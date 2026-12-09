import { test, expect } from './support/test';
import {
  TEST_PRODUCT_HANDLE,
  TEST_PRODUCT_TITLE,
} from './support/shopify-test-product';

const PHONE_VIEWPORT = { width: 390, height: 664 };

test.describe('Add to cart', { tag: '@full' }, () => {
  // Clear storage state before each test so cart starts empty (count = 0)
  // This ensures clicking Add to Cart always produces count = 1
  test.use({ storageState: { cookies: [], origins: [] } });

  test.beforeEach(async ({ page }) => {
    await page.goto(`/products/${TEST_PRODUCT_HANDLE}`);
  });

  test('cart count updates and drawer opens after adding item', async ({ page }) => {
    // Click Add to Cart — triggers Shopify Storefront API call
    await page.getByRole('button', { name: 'Add to Cart' }).click();

    // Cart store sets isOpen: true on addItem — drawer opens automatically
    // Wait for drawer heading to confirm both the API call completed and the drawer opened
    await expect(
      page.getByRole('heading', { name: /Your Gathering/i })
    ).toBeVisible();

    // Cart count badge appears once Zustand hydrates and itemCount > 0
    await expect(page.getByTestId('cart-count')).toBeVisible();
    await expect(page.getByTestId('cart-count')).toHaveText('1');
  });
});

test.describe('Cart drawer on a phone-sized screen', { tag: '@full' }, () => {
  // Real customer flow on mobile: add an item, then view and remove it.
  test.use({
    storageState: { cookies: [], origins: [] },
    viewport: PHONE_VIEWPORT,
  });

  test('added item, its Remove control, and checkout stay visible and usable', async ({
    page,
  }) => {
    await page.goto(`/products/${TEST_PRODUCT_HANDLE}`);
    await page.getByRole('button', { name: 'Add to Cart' }).click();

    await expect(
      page.getByRole('heading', { name: /Your Gathering/i })
    ).toBeVisible();

    // Field-journal line-item plate (S6): the entry title reads in the catalog
    // voice. Scope to the drawer — the PDP behind it shows the same title.
    const drawer = page.getByTestId('cart-drawer');
    await expect(
      drawer.getByText(new RegExp(TEST_PRODUCT_TITLE, 'i')).first()
    ).toBeVisible();

    // Entry-№ eyebrow is invariant to the live catalog's metafield state (which
    // SHOP-01 will change): if the fetched product has `custom.entry_no` it
    // renders "Entry № <n>"; if not, no eyebrow. Either is correct — assert only
    // that a rendered eyebrow is well-formed (never a bare "№" / dangling
    // "Entry"). The deterministic null→empty fallback is covered in
    // scripts/product-entry.test.ts, not against mutable Shopify data.
    const entryEyebrow = drawer.getByTestId('cart-entry-no');
    if (await entryEyebrow.count()) {
      await expect(entryEyebrow.first()).toHaveText(/Entry № \d+/);
    }

    // Regression guard (drawer items pane collapsing to 0 height behind the
    // tall pinned footer on short viewports): the Remove control and the
    // checkout CTA must both be visible at the same time on a phone.
    const remove = page.getByRole('button', { name: /^Remove$/ });
    await expect(remove).toBeVisible();
    await expect(
      page.getByRole('button', { name: /Proceed to Checkout/i })
    ).toBeVisible();

    // ...and Remove must be actually clickable — Playwright's click enforces
    // actionability (visible, stable, not obscured by another element), so this
    // fails if the footer overlaps the item row again.
    await remove.click();
    await expect(page.getByText(/basket is empty/i)).toBeVisible();
    await expect(page.getByTestId('cart-count')).toHaveCount(0);
  });
});

// Mobile sticky bar: shown whenever the main CTA is out of view (it starts
// below the fold on a phone), sitting ON TOP of the mobile bottom nav rather
// than under it, and hidden while the main CTA is visible.
test.describe('Sticky add-to-cart on a phone', { tag: '@full' }, () => {
  test.use({ viewport: { width: 412, height: 915 } });

  test('appears with the CTA out of view, above the bottom nav', async ({ page }) => {
    await page.goto(`/products/${TEST_PRODUCT_HANDLE}`);
    const bar = page.getByRole('region', { name: 'Quick add to cart' });
    const cta = page.locator('#main-add-to-cart');

    await cta.scrollIntoViewIfNeeded();
    await expect(bar).toBeHidden(); // aria-hidden while the CTA is visible

    // Scroll the CTA just above the viewport.
    await page.evaluate(() => {
      const r = document.getElementById('main-add-to-cart')!.getBoundingClientRect();
      window.scrollBy(0, r.bottom + 40);
    });
    await expect(bar).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(() => {
          const s = document.querySelector('[aria-label="Quick add to cart"]')!.getBoundingClientRect();
          const n = document.getElementById('mobile-bottom-nav')!.getBoundingClientRect();
          return Math.round(s.bottom - n.top);
        }),
      )
      .toBeLessThanOrEqual(1);
  });
});

// Cart drawer on a phone: the pinned bar holds only subtotal + checkout, so
// the line items keep the room (tax, badges and the gift note scroll).
test.describe('Cart drawer pinned bar on a phone', { tag: '@full' }, () => {
  test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 412, height: 915 } });

  test('first line sits fully above a compact pinned bar', async ({ page }) => {
    await page.goto(`/products/${TEST_PRODUCT_HANDLE}`);
    await page.locator('#main-add-to-cart').click();
    const drawer = page.getByTestId('cart-drawer');
    await expect(drawer).toHaveAttribute('data-state', 'open');
    const line = drawer.getByTestId('cart-line').first();
    const pinned = drawer.getByTestId('cart-pinned');
    await expect(line).toBeVisible();
    const lineBox = (await line.boundingBox())!;
    const pinBox = (await pinned.boundingBox())!;
    expect(lineBox.y + lineBox.height).toBeLessThanOrEqual(pinBox.y);
    expect(pinBox.height).toBeLessThanOrEqual(180);
    await expect(pinned.getByRole('button', { name: 'Proceed to Checkout' })).toBeVisible();
    await expect(pinned.getByRole('button', { name: 'Continue Shopping' })).toHaveCount(0);
  });
});
