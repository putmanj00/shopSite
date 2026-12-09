import { test, expect } from './support/test';

// The sticky header slides out while scrolling down and returns on scroll up
// (scroll-state container query in globals.css; JS fallback in header.tsx for
// browsers without it). Assert on geometry so both paths are covered.
test.describe('Header hide-on-scroll', { tag: '@smoke' }, () => {
  test('hides on scroll down, returns on scroll up', async ({ page, isMobile }) => {
    test.skip(isMobile, 'mouse.wheel is not available in mobile emulation');
    await page.goto('/');
    const header = page.locator('header.site-header');
    const bottomEdge = async () => {
      const box = await header.boundingBox();
      return box ? box.y + box.height : 0;
    };

    await expect(header).toBeVisible();

    // Move focus off the header so :focus-within does not pin it.
    await page.locator('main').focus();
    for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 300);
    await expect.poll(bottomEdge, { timeout: 5000 }).toBeLessThanOrEqual(1);

    await page.mouse.wheel(0, -200);
    await expect.poll(bottomEdge, { timeout: 5000 }).toBeGreaterThan(40);
  });
});
