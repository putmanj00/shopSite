import type { Page } from 'playwright/test';
import { test, expect } from './support/test';

// Favorite (heart) button and wishlist removal.
// Look: tapping the heart used to leave a square ring/box around it. The only
// state change allowed is the heart filling with brand terracotta (DESIGN.md).
// Wishlist data lives in localStorage, so these specs never write to the store.

const TERRACOTTA = 'rgb(200, 100, 42)';
const TRANSPARENT = 'rgba(0, 0, 0, 0)';

test.describe('Favorite button', { tag: '@smoke' }, () => {
  test('tapping fills the heart with no box around it', async ({ page }) => {
    await page.goto('/collections/all');
    const card = page.getByRole('list', { name: 'Products' }).getByRole('listitem').first();
    await card.getByRole('button', { name: 'Add to wishlist' }).click();

    const saved = card.getByRole('button', { name: 'Remove from wishlist' });
    await expect(saved).toBeVisible();

    // The pointer is still over the button, so this covers hover and focus too.
    await expect(saved).toHaveCSS('box-shadow', 'none');
    await expect(saved).toHaveCSS('background-color', TRANSPARENT);
    await expect(saved).toHaveCSS('border-top-width', '0px');
    await expect(saved).toHaveCSS('outline-style', 'none');
    await expect(saved.locator('svg')).toHaveCSS('fill', TERRACOTTA);

    const box = (await saved.boundingBox())!;
    expect(Math.round(box.width)).toBeGreaterThanOrEqual(44);
    expect(Math.round(box.height)).toBeGreaterThanOrEqual(44);
  });

  test('keyboard focus still shows a round focus ring', async ({ page }) => {
    await page.goto('/collections/all');
    const card = page.getByRole('list', { name: 'Products' }).getByRole('listitem').first();
    const heart = card.getByRole('button', { name: 'Add to wishlist' });
    await heart.focus();
    await page.keyboard.press('Enter');
    const saved = card.getByRole('button', { name: 'Remove from wishlist' });
    await expect(saved).toBeFocused();
    await expect(saved).toHaveCSS('outline-style', 'solid');
    const radius = await saved.evaluate((el) => parseFloat(getComputedStyle(el).borderTopLeftRadius));
    expect(radius).toBeGreaterThanOrEqual(22);
  });

  test('a favorite survives reload, shows on the wishlist, and can be removed', async ({ page }) => {
    await page.goto('/collections/all');
    const card = page.getByRole('list', { name: 'Products' }).getByRole('listitem').first();
    const title = (await card.getByRole('heading', { level: 3 }).innerText()).trim();
    await card.getByRole('button', { name: 'Add to wishlist' }).click();
    await settle(page);
    await page.reload();
    await expect(card.getByRole('button', { name: 'Remove from wishlist' })).toBeVisible();

    await settle(page);
    await page.goto('/wishlist');
    await expect(page.getByRole('heading', { level: 3, name: title })).toBeVisible();
    await page.getByRole('button', { name: 'Remove from wishlist' }).click();
    await expect(page.getByRole('heading', { name: 'Your wishlist is empty' })).toBeVisible();
  });
});

// WebKit logs link prefetches cancelled by a navigation as page errors, which
// the shared guard fails on. Let them finish before leaving the page.
const settle = (page: Page) => page.waitForLoadState('networkidle');

const money = { amount: '35.0', currencyCode: 'USD' };
const wishlistItem = (n: number) => ({
  id: `gid://shopify/Product/${n}`,
  handle: `sample-${n}`,
  title: `Sample piece ${n}`,
  description: '',
  descriptionHtml: '',
  availableForSale: true,
  priceRange: { minVariantPrice: money, maxVariantPrice: money },
  compareAtPriceRange: { minVariantPrice: money, maxVariantPrice: money },
  images: { edges: [] },
  variants: { edges: [] },
  tags: [],
  productType: '',
  vendor: '',
  createdAt: '',
  updatedAt: '',
});

async function openAccountWishlist(page: Page) {
  await page.route('**/api/auth/customer/me', (route) =>
    route.fulfill({
      json: {
        authenticated: true,
        customer: { id: '1', firstName: 'Test', lastName: 'Shopper', email: 'test@example.com' },
      },
    }),
  );
  await page.route('**/api/customer/orders**', (route) => route.fulfill({ json: { orders: [] } }));
  // Seed once per tab: a reload must keep what the test removed.
  await page.addInitScript(
    (items) => {
      if (sessionStorage.getItem('wishlist-seeded')) return;
      sessionStorage.setItem('wishlist-seeded', '1');
      localStorage.setItem('shopsite-wishlist', JSON.stringify({ state: { items }, version: 0 }));
    },
    [wishlistItem(1), wishlistItem(2)],
  );
  await page.goto('/account');
  await page.getByRole('button', { name: 'Wishlist' }).click();
}

test.describe('Account wishlist on a phone', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    // The seeded items are made up, so Next's link prefetch to them 404s.
    allowedConsoleErrors: [/\/products\/sample-\d/],
  });

  test('each item has a visible Remove button that removes only that item', async ({ page }) => {
    await openAccountWishlist(page);
    await expect(page.getByText('2 items saved')).toBeVisible();

    const remove = page.getByRole('button', { name: 'Remove Sample piece 1 from wishlist' });
    await expect(remove).toBeVisible();
    // toBeVisible ignores opacity, which is how the old hover-only button hid.
    const opacity = await remove.evaluate((el) => {
      let o = 1;
      for (let n: Element | null = el; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity);
      return o;
    });
    expect(opacity).toBe(1);
    expect(await remove.evaluate((el) => el.closest('a'))).toBeNull();
    expect(Math.round((await remove.boundingBox())!.height)).toBeGreaterThanOrEqual(44);

    await remove.click();
    await expect(page).toHaveURL(/\/account/);
    await expect(page.getByText('Sample piece 1')).toHaveCount(0);
    await expect(page.getByText('Sample piece 2')).toBeVisible();
    await expect(page.getByText('1 item saved')).toBeVisible();

    await settle(page);
    await page.reload();
    await page.getByRole('button', { name: 'Wishlist' }).click();
    await expect(page.getByText('1 item saved')).toBeVisible();
    await page.getByRole('button', { name: 'Remove Sample piece 2 from wishlist' }).click();
    await expect(page.getByText('Your wishlist is empty')).toBeVisible();
  });
});
