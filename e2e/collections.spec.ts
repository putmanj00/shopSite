import { test, expect } from './support/test';

test.describe('/collections/all', { tag: '@smoke' }, () => {
  test('product grid is visible with at least one product', async ({ page }) => {
    await page.goto('/collections/all');
    // Wait for at least one product heading — auto-retry handles Shopify API latency
    await expect(page.getByRole('heading', { level: 3 }).first()).toBeVisible();
  });
});

// LCP guard: on a high-DPR phone the first product card must not pull a
// desktop-sized image. 412px @2.625 DPR picked w=1200 (316 KB) before the
// card's `sizes` capped phone density at ~2x (#153). The collection grid is
// now two-up on phones, so the half-width slot selects ~w=384.
test.describe('product card image on a high-DPR phone', () => {
  test.use({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625 });

  test('grid is two-up and the first card fetches a phone-sized image', async ({ page }) => {
    await page.goto('/collections/all');
    const cards = page.getByRole('list', { name: 'Products' }).getByRole('listitem');
    await expect(cards.nth(1)).toBeVisible();
    const [a, b] = await Promise.all([cards.nth(0).boundingBox(), cards.nth(1).boundingBox()]);
    expect(Math.round(a!.y)).toBe(Math.round(b!.y)); // same row
    const img = cards.first().locator('img').first();
    await expect(img).toBeVisible();
    await expect
      .poll(async () => {
        const src = await img.evaluate((el: HTMLImageElement) => el.currentSrc);
        return Number(new URL(src).searchParams.get('w'));
      })
      .toBeLessThanOrEqual(640);
  });
});

// The closed cart drawer is translated offscreen, not hidden, so its
// decorative images used to download on first visit and compete with the LCP
// image. They must only mount once the drawer opens. (/collections/all also
// shows the botanical header in the page itself, so only the drawer's own
// images are checked.)
test('closed cart drawer images are not fetched on page load', async ({ page }) => {
  const emptyCartRequests: string[] = [];
  page.on('request', (req) => {
    if (req.url().includes('empty-cart')) emptyCartRequests.push(req.url());
  });
  await page.goto('/collections/all');
  await expect(page.getByRole('heading', { level: 3 }).first()).toBeVisible();
  await page.waitForLoadState('load');
  await expect(page.getByTestId('cart-drawer').locator('img')).toHaveCount(0);
  expect(emptyCartRequests).toEqual([]);
});

// Touch: the card's hover-only Quick View button used to sit invisible
// (opacity 0) over the lower-middle of the photo, so a tap there opened the
// quick-view modal instead of the entry. Cards are now a stretched title link
// with no button nested inside a link, and Quick View is not shown on touch.
test.describe('product card on a touch phone', () => {
  test.use({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });

  test('tapping the photo opens the entry, never quick view', async ({ page, browserName }) => {
    test.skip(browserName === 'firefox', 'Firefox does not support isMobile');
    await page.goto('/collections/all');
    const grid = page.getByRole('list', { name: 'Products' });
    await expect(grid.locator('a button, a [role="button"]')).toHaveCount(0);
    await expect(grid.getByRole('button', { name: /^Quick view / }).first()).toBeHidden();

    // Centre the photo first: on the real page it starts below the fold, and a
    // tap low on it could land off-screen or on the fixed bottom nav.
    const photo = grid.locator('img').first();
    await photo.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    const box = await photo.boundingBox();
    if (!box) throw new Error('first card photo has no box');
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height * 0.85);
    await expect(page).toHaveURL(/\/products\//);
  });
});

// Every piece is one of a kind, so the grid does not badge it: the "One of
// one" pill over the photo was removed (the entry page states the edition).
test('grid cards carry no "One of one" pill', async ({ page }) => {
  await page.goto('/collections/all');
  const card = page.locator('article', { has: page.getByRole('heading', { name: 'CI One of One' }) });
  await expect(card).toBeVisible();
  await expect(card.getByText('One of one', { exact: true })).toHaveCount(0);
});

