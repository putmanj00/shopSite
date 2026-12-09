import { test, expect } from './support/test';

test.describe('Homepage', { tag: '@smoke' }, () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('hero heading is visible', async ({ page }) => {
    await expect(
      page.getByRole('heading', { name: /Made by hand\. Found by heart\./i, level: 1 })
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
    await expect(section.getByText('Original pieces — no prints, no copies.')).toBeVisible();
  });

  test('lifetime-repair band is visible and links to the policy', async ({ page }) => {
    await expect(
      page.getByRole('heading', { name: /We repair it/i })
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: /Read the full promise/i })
    ).toHaveAttribute('href', '/shipping-returns');
  });

  test('Inner Circle signup is visible', async ({ page }) => {
    await expect(
      page.getByRole('heading', { name: /Join the Inner Circle/i })
    ).toBeVisible();
  });
});

test.describe('Shipping & Returns policy', { tag: '@smoke' }, () => {
  test('publishes the lifetime-repair promise and 14-day returns', async ({ page }) => {
    await page.goto('/shipping-returns');
    await expect(
      page.getByRole('heading', { name: /Lifetime Repair/i })
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: /14-Day Returns/i })
    ).toBeVisible();
  });
});
