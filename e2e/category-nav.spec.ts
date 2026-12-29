import type { Page } from 'playwright/test';
import { test, expect } from './support/test';

// The Shop menu is a disclosure navigation menu (WAI-ARIA APG): a "Shop"
// button that shows a list of category links. Hover opens it on desktop; it
// must survive the pointer travelling from "Shop" down into the list. Dec 2026
// it closed in the gap between the two, because the list sat `mt-1` below the
// hover area. Playwright's mouse normally jumps in one move and skips the gap,
// so these tests move it in small steps, like a hand does.

async function centre(page: Page, selector: ReturnType<Page['locator']>) {
  const box = (await selector.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test.describe('Category navigation', { tag: '@smoke' }, () => {
  test.beforeEach(({ isMobile }) => {
    // The desktop header holds this menu; phones use the drawer/bottom nav.
    test.skip(isMobile, 'desktop header menu');
  });

  const shopButton = (page: Page) =>
    page
      .getByRole('navigation', { name: 'Primary navigation' })
      .getByRole('button', { name: 'Shop' });
  const categoryLinks = (page: Page) => page.locator('#shop-dropdown a');

  test('hover Shop, move down into the menu, click a category', async ({ page }) => {
    await page.goto('/');
    const from = await centre(page, shopButton(page));
    await page.mouse.move(from.x, from.y, { steps: 5 });
    const first = categoryLinks(page).first();
    await expect(first).toBeVisible();
    const href = await first.getAttribute('href');
    const to = await centre(page, first);
    // Straight down then across, through the gap between button and list.
    await page.mouse.move(from.x, to.y, { steps: 20 });
    await page.mouse.move(to.x, to.y, { steps: 10 });
    await expect(first, 'menu stays open while the pointer travels into it').toBeVisible();
    await page.mouse.down();
    await page.mouse.up();
    await expect(page).toHaveURL(new RegExp(href!.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$'), {
      timeout: 30_000, // `next dev` compiles the collection page on first hit
    });
  });

  test('clicking Shop after hovering keeps the menu open; clicking again closes it', async ({
    page,
  }) => {
    await page.goto('/');
    await shopButton(page).hover();
    await expect(categoryLinks(page).first()).toBeVisible();
    await shopButton(page).click();
    await expect(categoryLinks(page).first()).toBeVisible();
    await expect(shopButton(page)).toHaveAttribute('aria-expanded', 'true');
    await shopButton(page).click();
    await expect(categoryLinks(page)).toHaveCount(0);
  });

  test('menu closes when the pointer leaves it', async ({ page }) => {
    await page.goto('/');
    await shopButton(page).hover();
    await expect(categoryLinks(page).first()).toBeVisible();
    await page.mouse.move(5, 600, { steps: 10 });
    await expect(categoryLinks(page)).toHaveCount(0);
  });

  test('keyboard: Enter opens, Tab reaches the links, Escape closes and returns focus', async ({
    page,
  }) => {
    await page.goto('/');
    await shopButton(page).focus();
    await page.keyboard.press('Enter');
    await expect(shopButton(page)).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Tab');
    await expect(categoryLinks(page).first()).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(categoryLinks(page)).toHaveCount(0);
    await expect(shopButton(page)).toBeFocused();
  });
});
