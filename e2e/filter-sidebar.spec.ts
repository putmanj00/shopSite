import { test, expect } from './support/test';

// Filter sidebar contract (Phase 1 + Phase 2):
//  - Desktop <aside> holds a bounded, independently scrollable sticky wrapper
//    (`desktop-filter-scroll`) while the shared panels themselves are not sticky.
//  - Collapsible filter sections start collapsed so every heading is visible
//    above the fold on laptop viewports (1366x768, 1280x720).
//  - When the sidebar content exceeds the viewport height, it scrolls
//    independently without scrolling the page.
//  - Apparel Size sections render a compact grouped grid (Adult / Youth /
//    Infant & Toddler) backed by accessible native checkboxes.
//  - Active selections stay visible as removable filter chips above the product
//    grid and count badges on collapsed headers; Clear all resets selections.
//  - MobileFilterDrawer renders the shared panel without sticky positioning or
//    a second nested scroll container.

test.describe('Desktop filter sidebar', { tag: '@smoke' }, () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test.beforeEach(({ isMobile }) => {
    test.skip(isMobile, 'desktop filter sidebar');
  });

  test('sticky scroll wrapper bounds sidebar and all headings start collapsed in view', async ({
    page,
  }) => {
    for (const viewport of [
      { width: 1280, height: 720 },
      { width: 1366, height: 768 },
    ]) {
      await page.setViewportSize(viewport);
      await page.goto('/collections/tie-dye');
      await page.waitForLoadState('networkidle');

      const aside = page.getByRole('complementary', { name: 'Product filters' });
      await expect(aside).toBeVisible();

      const scroller = aside.getByTestId('desktop-filter-scroll');
      await expect(scroller).toBeVisible();

      const styles = await scroller.evaluate((el) => {
        const cs = getComputedStyle(el);
        const inner = el.firstElementChild ? getComputedStyle(el.firstElementChild) : null;
        return {
          position: cs.position,
          overflowY: cs.overflowY,
          overscrollBehaviorY: cs.overscrollBehaviorY,
          maxHeightPx: parseFloat(cs.maxHeight),
          viewportHeight: window.innerHeight,
          innerPosition: inner?.position ?? null,
        };
      });

      expect(styles.position).toBe('sticky');
      expect(styles.overflowY).toBe('auto');
      expect(styles.overscrollBehaviorY).toBe('contain');
      expect(styles.maxHeightPx).toBeGreaterThan(0);
      expect(styles.maxHeightPx).toBeLessThanOrEqual(styles.viewportHeight);
      expect(styles.innerPosition).not.toBe('sticky');

      const toggles = aside.locator('button[aria-expanded]');
      const count = await toggles.count();
      // On deployed/populated catalogs Tie-Dye always has category filter groups;
      // on the minimal CI dev store a fixture may omit group:value tags.
      if (process.env.BASE_URL) expect(count).toBeGreaterThan(0);

      for (let i = 0; i < count; i++) {
        const btn = toggles.nth(i);
        await expect(btn).toHaveAttribute('aria-expanded', 'false');
        await expect(btn).toBeInViewport();
      }
    }
  });

  test('overflowing sidebar scrolls independently without scrolling the page', async ({ page }) => {
    // Compact viewport height guarantees overflow (max-h-[calc(100dvh-6rem)] ≈ 164px)
    // even on the small CI development store where only the header + PriceFilter render.
    await page.setViewportSize({ width: 1280, height: 260 });
    await page.goto('/collections/all');
    await page.waitForLoadState('networkidle');

    const aside = page.getByRole('complementary', { name: 'Product filters' });
    const scroller = aside.getByTestId('desktop-filter-scroll');
    await expect(scroller).toBeVisible();

    // Expand every collapsible section if present so long lists are tested too.
    const toggles = aside.locator('button[aria-expanded]');
    const count = await toggles.count();
    for (let i = 0; i < count; i++) {
      await toggles.nth(i).click();
      await expect(toggles.nth(i)).toHaveAttribute('aria-expanded', 'true');
    }

    await scroller.scrollIntoViewIfNeeded();

    const metricsBefore = await scroller.evaluate((el) => ({
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
      scrollTop: el.scrollTop,
      pageScrollY: window.scrollY,
    }));
    expect(metricsBefore.scrollHeight).toBeGreaterThan(metricsBefore.clientHeight);

    // Scroll the sidebar to its bottom while keeping the page scroll position unchanged.
    const metricsAfter = await scroller.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
      return {
        scrollTop: el.scrollTop,
        pageScrollY: window.scrollY,
      };
    });
    expect(metricsAfter.scrollTop).toBeGreaterThan(0);
    expect(metricsAfter.pageScrollY).toBe(metricsBefore.pageScrollY);
  });

  test('apparel size grid, removable active chips, collapsed badge, and Clear all', async ({
    page,
  }) => {
    await page.goto('/collections/tie-dye');
    await page.waitForLoadState('networkidle');

    const aside = page.getByRole('complementary', { name: 'Product filters' });
    const toggles = aside.locator('button[aria-expanded]');
    if ((await toggles.count()) === 0) {
      test.skip(!process.env.BASE_URL, 'CI fixture has no catalog group:value tags');
    }

    const sizeToggle = aside.getByRole('button', { name: /^Size/ });
    if (await sizeToggle.isVisible()) {
      await sizeToggle.click();
      await expect(sizeToggle).toHaveAttribute('aria-expanded', 'true');
      await expect(aside.getByTestId('apparel-size-grid')).toBeVisible();
    } else {
      await toggles.first().click();
      await expect(toggles.first()).toHaveAttribute('aria-expanded', 'true');
    }

    const activeToggle = (await sizeToggle.isVisible()) ? sizeToggle : toggles.first();
    const firstCheckbox = aside.locator('input[type="checkbox"]').first();
    await expect(firstCheckbox).toBeVisible();
    await firstCheckbox.check();
    await expect(firstCheckbox).toBeChecked();

    // Removable active filter chip appears above the product grid.
    const chipsRegion = page.getByTestId('active-filter-chips');
    await expect(chipsRegion).toBeVisible();

    // Collapse the section: badge "1" must remain visible on the header.
    await activeToggle.click();
    await expect(activeToggle).toHaveAttribute('aria-expanded', 'false');
    await expect(activeToggle.getByText('1', { exact: true })).toBeVisible();

    // Removing the chip clears the selection and hides the chip bar.
    await chipsRegion.locator('button[aria-label^="Remove "]').first().click();
    await expect(activeToggle.getByText('1', { exact: true })).toHaveCount(0);
    await expect(chipsRegion).toHaveCount(0);
  });

  test('price filter renders a removable chip and clears cleanly', async ({ page }) => {
    await page.goto('/collections/all?minPrice=20&maxPrice=80');
    await page.waitForLoadState('networkidle');

    const chipsRegion = page.getByTestId('active-filter-chips');
    await expect(chipsRegion).toBeVisible();
    const priceChip = chipsRegion.getByRole('button', { name: 'Remove Price: $20–$80' });
    await expect(priceChip).toBeVisible();
    await priceChip.click();
    await expect(page).not.toHaveURL(/minPrice=|maxPrice=/);
    await expect(chipsRegion).toHaveCount(0);
  });

  test('keyboard opens a collapsed section and reaches its first control', async ({ page }) => {
    await page.goto('/collections/all');
    await page.waitForLoadState('networkidle');

    const aside = page.getByRole('complementary', { name: 'Product filters' });
    const toggles = aside.locator('button[aria-expanded]');
    if ((await toggles.count()) === 0) {
      // Fall back to /collections/frontpage (uses FilterPanel, which always has Price Range)
      await page.goto('/collections/frontpage');
      await page.waitForLoadState('networkidle');
    }

    const firstToggle = aside.locator('button[aria-expanded]').first();
    await expect(firstToggle).toBeVisible();
    await expect(firstToggle).toHaveAttribute('aria-expanded', 'false');

    await firstToggle.focus();
    await page.keyboard.press('Enter');
    await expect(firstToggle).toHaveAttribute('aria-expanded', 'true');

    await page.keyboard.press('Tab');
    const firstControl = aside.locator('input').first();
    await expect(firstControl).toBeFocused();
  });
});

test.describe('Mobile filter drawer', { tag: '@smoke' }, () => {
  test.use({ viewport: { width: 412, height: 915 } });

  test('shared panel has no sticky positioning or nested scroll container inside the drawer', async ({
    page,
  }) => {
    await page.goto('/collections/all');
    await page.waitForLoadState('networkidle');

    const open = page.getByRole('button', { name: 'Open filters' });
    const dialog = page.getByRole('dialog', { name: 'Filters' });
    await expect(async () => {
      if (!(await dialog.isVisible())) await open.click();
      await expect(dialog).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 15_000 });

    const stickyOrNestedScroll = await dialog.evaluate((el) => {
      // The drawer itself has one scrollable body (`flex-1 overflow-y-auto`).
      // Nothing inside that body should be sticky or create a second scrollport.
      const scrollBody = el.querySelector('.overflow-y-auto');
      if (!scrollBody) return { error: 'missing drawer scroll body' };
      const descendants = Array.from(scrollBody.querySelectorAll('*'));
      const stickyCount = descendants.filter(
        (node) => getComputedStyle(node).position === 'sticky',
      ).length;
      const nestedScrollCount = descendants.filter((node) => {
        const ov = getComputedStyle(node).overflowY;
        return ov === 'auto' || ov === 'scroll';
      }).length;
      return { stickyCount, nestedScrollCount };
    });

    expect(stickyOrNestedScroll).toEqual({ stickyCount: 0, nestedScrollCount: 0 });
  });
});
