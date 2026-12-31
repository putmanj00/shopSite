import { test, expect } from './support/test';
import { HERO_VARIANT_OPTIONS } from '../lib/hero-variant';

// Preview-only hero option routes (VERCEL_ENV is unset in CI/local builds;
// production disables /hero-options and ?hero= overrides, so intentionally
// omitted from @smoke).
test.describe('Hero options preview', () => {
  test('/hero-options returns 200 with noindex and lists every hero option', async ({ page }) => {
    const res = await page.goto('/hero-options');
    expect(res?.status()).toBe(200);

    const robots = await page.locator('meta[name="robots"]').getAttribute('content');
    expect(robots).toMatch(/noindex/i);

    const main = page.locator('main');
    await expect(
      main.getByRole('heading', { name: 'Home hero options and illustration reuse', level: 1 })
    ).toBeVisible();

    for (const option of HERO_VARIANT_OPTIONS) {
      const link = main.locator(`a[href="${option.href}"]`).filter({ hasText: option.label });
      await expect(link, `option ${option.id} link`).toBeVisible();
    }
  });

  test('/ renders default Option B hero with product image links', async ({ page }) => {
    await page.goto('/');
    const hero = page.getByTestId('hero-variant-b');
    await expect(hero).toBeVisible();
    await expect(
      hero.getByRole('heading', {
        name: /Hand-dyed tie-dye and stone jewelry from Northern Kentucky\./i,
        level: 1,
      })
    ).toBeVisible();

    const productImages = hero.locator('a[href^="/products/"] img');
    const count = await productImages.count();
    expect(count).toBeGreaterThanOrEqual(1);
    expect(count).toBeLessThanOrEqual(3);
    await expect(productImages.first()).toBeVisible();
  });

  test('/?hero=a renders Option A spotlight hero with a product image link', async ({ page }) => {
    await page.goto('/?hero=a');
    const hero = page.getByTestId('hero-variant-a');
    await expect(hero).toBeVisible();
    await expect(
      hero.getByRole('heading', { name: /Hand-dyed in Northern Kentucky/i, level: 1 })
    ).toBeVisible();

    const productImages = hero.locator('a[href^="/products/"] img');
    await expect(productImages).toHaveCount(1);
    await expect(productImages.first()).toBeVisible();
  });

  test('/?hero=c renders Option C split panel with product photo and botanical illustration', async ({
    page,
  }) => {
    await page.goto('/?hero=c');
    const hero = page.getByTestId('hero-variant-c');
    await expect(hero).toBeVisible();
    await expect(
      hero.getByRole('heading', { name: /Hand-dyed in Northern Kentucky/i, level: 1 })
    ).toBeVisible();

    const productImages = hero.locator('a[href^="/products/"] img');
    await expect(productImages).toHaveCount(1);
    await expect(productImages.first()).toBeVisible();
    await expect(hero.locator('img[src*="botanical-hero2-cutout"]')).toBeVisible();
  });

  test('/?hero=d renders Option D swipe strip with product image links', async ({ page }) => {
    await page.goto('/?hero=d');
    const hero = page.getByTestId('hero-variant-d');
    await expect(hero).toBeVisible();
    await expect(
      hero.getByRole('heading', { name: /Hand-dyed in Northern Kentucky/i, level: 1 })
    ).toBeVisible();
    await expect(hero.getByRole('list', { name: 'In-stock pieces' })).toBeVisible();

    const productImages = hero.locator('a[href^="/products/"] img');
    expect(await productImages.count()).toBeGreaterThanOrEqual(1);
    await expect(productImages.first()).toBeVisible();
  });

  test('/?hero=current renders the illustrated EnhancedHero', async ({ page }) => {
    await page.goto('/?hero=current');
    const hero = page.getByTestId('hero-variant-current');
    await expect(hero).toBeVisible();
    await expect(
      hero.getByRole('heading', {
        name: /Handmade tie-dye, leather, jewelry and more from Northern Kentucky\./i,
        level: 1,
      })
    ).toBeVisible();
    await expect(hero.locator('img[src*="botanical-hero2-cutout"]')).toBeVisible();
  });
});
