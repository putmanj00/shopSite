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

    // Move focus off the header so :focus-within does not pin it, and put the
    // pointer over page content: wheel events target the element under it.
    await page.locator('main').focus();
    const viewport = page.viewportSize() ?? { width: 1280, height: 720 };
    await page.mouse.move(viewport.width / 2, viewport.height / 2);

    for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 300);
    await expect.poll(bottomEdge, { timeout: 5000 }).toBeLessThanOrEqual(1);

    // WebKit can drop or coalesce a single synthetic wheel right after a burst
    // (CI flake, PR #157), so keep nudging upward until the header is back,
    // like a reader scrolling up.
    await expect(async () => {
      await page.mouse.wheel(0, -200);
      expect(await bottomEdge()).toBeGreaterThan(40);
    }).toPass({ timeout: 8000, intervals: [300, 500, 1000] });
  });
});
