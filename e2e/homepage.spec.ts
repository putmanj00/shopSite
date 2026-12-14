import { test, expect } from './support/test';

test.describe('Homepage', { tag: '@smoke' }, () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('hero heading is visible', async ({ page }) => {
    await expect(
      page.getByRole('heading', { name: /Tie-dye, leather and jewelry we make in Northern Kentucky, plus crystals\./i, level: 1 })
    ).toBeVisible();
  });

  test('main navigation is visible', async ({ page }) => {
    await expect(
      page.getByRole('navigation', { name: 'Main navigation' })
    ).toBeVisible();
  });

  test('featured products section is visible', async ({ page }) => {
    await expect(
      page.getByRole('heading', { name: /Freshly Gathered/i })
    ).toBeVisible();
  });

  test('category plates link to all five collections with visible captions', async ({ page }) => {
    const section = page.locator('section', {
      has: page.getByRole('heading', { name: 'Find Your Wild' }),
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
    await expect(section.getByText('Ink drawings by us, sold as prints and stickers.')).toBeVisible();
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
  test('publishes 14-day returns and no lifetime-repair promise', async ({ page }) => {
    await page.goto('/shipping-returns');
    await expect(page.getByText(/lifetime repair/i)).toHaveCount(0);
    await expect(
      page.getByRole('heading', { name: /14-Day Returns/i })
    ).toBeVisible();
  });
});
