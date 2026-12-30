import { test, expect } from './support/test';

test.describe('Homepage', { tag: '@smoke' }, () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('hero heading is visible', async ({ page }) => {
    await expect(
      page.getByRole('heading', { name: /Handmade tie-dye, leather, jewelry and more from Northern Kentucky\./i, level: 1 })
    ).toBeVisible();
  });

  test('main navigation is visible', async ({ page }) => {
    await expect(
      page.getByRole('navigation', { name: 'Main navigation' })
    ).toBeVisible();
  });

  test('featured products section is visible', async ({ page }) => {
    await expect(
      page.getByRole('heading', { name: /^Featured$/i })
    ).toBeVisible();
  });

  test('category plates link to all five collections with visible captions', async ({ page }) => {
    const section = page.locator('section', {
      has: page.getByRole('heading', { name: 'Shop by category' }),
    });
    const plates = section.getByRole('listitem');
    await expect(plates).toHaveCount(5);
    for (const [handle, title] of [
      ['tie-dye', 'Tie-Dye'],
      ['leather', 'Leather'],
      ['jewelry', 'Jewelry'],
      ['crystals', 'Crystals'],
      ['artwork', 'Artwork'],
    ]) {
      const link = section.locator(`a[href="/collections/${handle}"]`);
      await expect(link.getByRole('heading', { name: title, level: 3 })).toBeVisible();
    }
    // Descriptions are always shown (they used to appear on hover only).
    await expect(section.getByText('Handmade art.')).toBeVisible();
  });

  test('lifetime-repair band is gone (removed Dec 14)', async ({ page }) => {
    await expect(page.getByText(/lifetime repair/i)).toHaveCount(0);
    await expect(page.getByText(/free shipping/i)).toHaveCount(0);
  });

  test('newsletter signup is visible', async ({ page }) => {
    await expect(
      page.getByRole('heading', { name: /Get our newsletter/i })
    ).toBeVisible();
  });
});

test.describe('Shipping & Returns policy', { tag: '@smoke' }, () => {
  // Wording mirrors Shopify admin > Settings > Policies (updated 2026-12-30).
  test('matches the Shopify refund and shipping policies', async ({ page }) => {
    await page.goto('/shipping-returns');
    const main = page.locator('main');
    await expect(main.getByText(/lifetime repair/i)).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Shipping Policy' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Refund Policy' })).toBeVisible();
    await expect(
      main.getByText(/We don.t take returns or exchanges for a change of mind, fit or color preference/)
    ).toBeVisible();
    await expect(main.getByText(/refund your order in full, including shipping, if:/)).toBeVisible();
    await expect(main.getByText('it arrived damaged,')).toBeVisible();
    await expect(main.getByText('we sent the wrong item, or')).toBeVisible();
    await expect(main.getByText(/Email us within 7 days of delivery/)).toBeVisible();
    await expect(main.getByText(/we.ll email you a\s+prepaid label/)).toBeVisible();
    await expect(main.getByText(/email us\s+within 14 days of the ship date/)).toBeVisible();
    await expect(main.getByText(/orders ship within 1 to 2 business days/)).toBeVisible();
    await expect(
      main.getByText(/can.t ship within 5 business days, we.ll email you a new ship date, and you can cancel for a full refund/)
    ).toBeVisible();
    await expect(main.getByText(/Email us before your order ships and we.ll cancel it with a full refund/)).toBeVisible();
  });

  test('old no-refunds and carrier-rate wording is gone', async ({ page }) => {
    for (const path of ['/shipping-returns', '/legal/refund-policy', '/faq', '/about']) {
      await page.goto(path);
      const main = page.locator('main');
      await expect(main.getByText(/don.t (accept returns|offer refunds)/i), path).toHaveCount(0);
      await expect(main.getByText(/no returns or refunds/i), path).toHaveCount(0);
      await expect(main.getByText(/carrier.s rate/i), path).toHaveCount(0);
    }
  });
});

test.describe('Refund policy page', { tag: '@smoke' }, () => {
  test('matches the Shopify refund policy', async ({ page }) => {
    await page.goto('/legal/refund-policy');
    await expect(page).toHaveTitle(/Refund Policy/);
    const main = page.locator('main');
    await expect(main.getByRole('heading', { name: 'Refund Policy', level: 1 })).toBeVisible();
    await expect(
      main.getByText(/We don't take returns or exchanges for a change of mind, fit or color preference/)
    ).toBeVisible();
    await expect(main.getByText('it arrived damaged,')).toBeVisible();
    await expect(main.getByText('we sent the wrong item, or')).toBeVisible();
    await expect(main.getByText(/it was lost in the mail/)).toBeVisible();
    await expect(main.getByText(/Email us within 7 days of delivery/)).toBeVisible();
    await expect(main.getByText(/we'll email you a prepaid label/)).toBeVisible();
    await expect(main.getByText(/Once it has shipped, it can't be cancelled/)).toBeVisible();
    await expect(main.getByText(/don't offer refunds/i)).toHaveCount(0);
  });
});
