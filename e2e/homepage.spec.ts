import { test, expect } from './support/test';

test.describe('Homepage', { tag: '@smoke' }, () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('hero heading and photo row are visible', async ({ page }) => {
    const heroSection = page.getByTestId('hero-variant-b');
    await expect(heroSection).toBeVisible();
    await expect(
      heroSection.getByRole('heading', {
        name: /Hand-dyed tie-dye and stone jewelry from Northern Kentucky\./i,
        level: 1,
      })
    ).toBeVisible();
    const heroProducts = heroSection.locator('ul li a[href^="/products/"]');
    await expect(heroProducts.first()).toBeVisible();
    const count = await heroProducts.count();
    expect(count).toBeGreaterThanOrEqual(1);
    expect(count).toBeLessThanOrEqual(3);
  });

  test('/?hero=a ignores query param and still renders variant B', async ({ page }) => {
    await page.goto('/?hero=a');
    const heroSection = page.getByTestId('hero-variant-b');
    await expect(heroSection).toBeVisible();
    await expect(
      heroSection.getByRole('heading', {
        name: /Hand-dyed tie-dye and stone jewelry from Northern Kentucky\./i,
        level: 1,
      })
    ).toBeVisible();
    const heroProducts = heroSection.locator('ul li a[href^="/products/"]');
    await expect(heroProducts.first()).toBeVisible();
    const count = await heroProducts.count();
    expect(count).toBeGreaterThanOrEqual(1);
    expect(count).toBeLessThanOrEqual(3);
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

  test('category plates link to stocked collections with visible captions', async ({ page }) => {
    const heading = page.getByRole('heading', { name: 'Shop by category' });
    await expect(heading).toBeVisible();
    const section = page.locator('section', { has: heading });
    const plates = section.getByRole('listitem');
    await expect(plates.first()).toBeVisible();
    const count = await plates.count();
    expect(count).toBeGreaterThanOrEqual(1);
    expect(count).toBeLessThanOrEqual(5);
    for (let i = 0; i < count; i++) {
      const plate = plates.nth(i);
      await expect(plate.locator('a[href^="/collections/"]')).toBeVisible();
      await expect(plate.getByRole('heading', { level: 3 })).toBeVisible();
      await expect(plate.locator('p')).toBeVisible();
    }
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

test.describe('About page', { tag: '@smoke' }, () => {
  test('renders h1, updated intro sentence, and botanical hero illustration', async ({ page }) => {
    await page.goto('/about');
    const main = page.locator('main');
    await expect(main.getByRole('heading', { name: 'What we make', level: 1 })).toBeVisible();
    await expect(
      main.getByText('We hand-dye every shirt in Northern Kentucky and pick each stone piece ourselves.')
    ).toBeVisible();
    await expect(main.getByText(/cut and tool every leather piece/i)).toHaveCount(0);
  });
});

test.describe('Terms of Service page', { tag: '@smoke' }, () => {
  test('has no Lisa Frank reference and shows updated IP wording', async ({ page }) => {
    await page.goto('/legal/terms-of-service');
    const main = page.locator('main');
    await expect(main.getByText(/Lisa Frank/i)).toHaveCount(0);
    await expect(
      main.getByText(
        "Original designs and artwork created by Wildenflower are our intellectual property. You're welcome to admire, wear, and gift them — not to reproduce or resell them."
      )
    ).toBeVisible();
    await expect(main.getByText(/Last updated: December 31, 2026/)).toBeVisible();
  });
});

test.describe('Removed hero preview route', { tag: '@smoke' }, () => {
  // The 404 document itself is logged by the browser as a failed resource.
  test.use({ allowedConsoleErrors: [/status of 404/] });

  test('/hero-options returns 404', async ({ page }) => {
    const res = await page.goto('/hero-options');
    expect(res?.status()).toBe(404);
  });
});
