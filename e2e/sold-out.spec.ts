import type { Page, APIRequestContext } from 'playwright/test';
import { test, expect } from './support/test';
import { TEST_PRODUCT_HANDLE } from './support/shopify-test-product';

// Sold pieces (James, 2026-12-29, option C): they leave the shop grids, are
// listed on /sold with the label "Sold" and no price, and each keeps its own
// product page (status "Sold", no price, add-to-cart off, link to what is for
// sale). Two layers:
//
//   1. A known sold piece. CI store: ci-sold-out-product (permanent, see
//      support/shopify-test-product.ts). Prod smoke: set E2E_SOLD_OUT_HANDLE.
//   2. Drift: ask Shopify's Storefront API which products are NOT
//      availableForSale and check the site agrees, including the served HTML
//      (the cached copy), so a stale page claiming "Available" fails.
//      Needs Storefront credentials in env (CI has them; prod smoke gets them
//      from repo secrets).

// Deployed targets (BASE_URL) have no CI fixture; they must name their own.
const SOLD_OUT_HANDLE =
  process.env.E2E_SOLD_OUT_HANDLE || (process.env.BASE_URL ? '' : 'ci-sold-out-product');
const DRIFT_SAMPLE = 6;

/** Walk a paged grid (12 per page, paged client-side), page by page. */
async function* gridPages(page: Page, path: string) {
  for (let n = 1; n <= 40; n++) {
    await page.goto(`${path}?page=${n}`);
    const grid = page.getByRole('list', { name: 'Products' });
    await expect(grid.getByRole('listitem').first()).toBeVisible();
    yield grid;
    const next = page.getByRole('button', { name: 'Go to next page' });
    if (!(await next.isVisible()) || (await next.isDisabled())) return;
  }
}

async function gridHandles(page: Page, path: string): Promise<Set<string>> {
  const handles = new Set<string>();
  for await (const grid of gridPages(page, path)) {
    const hrefs = await grid
      .locator('article a[href^="/products/"]')
      .evaluateAll(as => as.map(a => a.getAttribute('href') ?? ''));
    hrefs.forEach(h => handles.add(h.replace('/products/', '')));
  }
  return handles;
}

async function findSoldCard(page: Page, handle: string) {
  for await (const grid of gridPages(page, '/sold')) {
    const card = grid.locator('article', { has: page.locator(`a[href="/products/${handle}"]`) });
    if ((await card.count()) > 0) return card.first();
  }
  throw new Error(`no card for ${handle} on /sold`);
}

async function expectPdpSold(page: Page, handle: string) {
  await page.goto(`/products/${handle}`);
  const status = page.getByTestId('stock-status');
  await expect(status).toHaveText('Sold');
  const main = page.locator('#main-add-to-cart');
  await expect(main).toBeDisabled();
  await expect(main).toHaveText('Sold');
  // Sticky bar (phones) and any other add button on the page: none may be live.
  await expect(page.getByRole('button', { name: 'Add to Cart' })).toHaveCount(0);
  // No price for a sold piece, and a way on to what is for sale.
  await expect(page.getByTestId('product-info')).not.toContainText('$');
  await expect(page.getByTestId('shop-available')).toBeVisible();
}

test.describe('sold piece', { tag: '@smoke' }, () => {
  test.beforeEach(() => {
    test.skip(!SOLD_OUT_HANDLE, 'Set E2E_SOLD_OUT_HANDLE to a sold product on this target');
  });

  test('is not in the shop grid, which links to the sold pieces', async ({ page }) => {
    const handles = await gridHandles(page, '/collections/all');
    expect(handles.size).toBeGreaterThan(0);
    expect([...handles]).not.toContain(SOLD_OUT_HANDLE);
    await expect(page.getByTestId('sold-link')).toHaveAttribute('href', '/sold');
  });

  test('is on /sold, labelled "Sold" with no price', async ({ page }) => {
    const card = await findSoldCard(page, SOLD_OUT_HANDLE);
    await expect(card).toContainText('Sold');
    await expect(card).not.toContainText('$');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sold pieces');
  });

  test('keeps its product page: "Sold", no price, add-to-cart off', async ({ page }) => {
    await expectPdpSold(page, SOLD_OUT_HANDLE);
  });
});

// --- Drift: Shopify vs the site ----------------------------------------------

function storefrontEnv() {
  const domain = process.env.SHOPIFY_STORE_DOMAIN || process.env.NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN;
  const token =
    process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN ||
    process.env.NEXT_PUBLIC_SHOPIFY_STOREFRONT_ACCESS_TOKEN;
  return domain && token ? { domain, token } : null;
}

async function soldOutHandles(request: APIRequestContext): Promise<string[]> {
  const env = storefrontEnv()!;
  const res = await request.post(`https://${env.domain}/api/2026-04/graphql.json`, {
    headers: { 'X-Shopify-Storefront-Access-Token': env.token, 'Content-Type': 'application/json' },
    data: {
      query: `{ products(first: 250) {
        edges { node { handle availableForSale } } } }`,
    },
  });
  expect(res.ok(), `Storefront API ${res.status()}`).toBeTruthy();
  const body = (await res.json()) as {
    data: { products: { edges: { node: { handle: string; availableForSale: boolean } }[] } };
  };
  // Filter here: the Storefront search filter for availability matched nothing on the CI store.
  return body.data.products.edges.filter(e => !e.node.availableForSale).map(e => e.node.handle);
}

test.describe('Shopify availability matches the site', { tag: '@smoke' }, () => {
  test.beforeEach(() => {
    test.skip(!storefrontEnv(), 'Storefront credentials not in env; drift check needs them');
  });

  test('every sold product shows Sold in the served HTML and on the page', async ({
    page,
    request,
  }) => {
    test.setTimeout(120_000);
    const handles = (await soldOutHandles(request)).slice(0, DRIFT_SAMPLE);
    // The CI store always has ci-sold-out-product, so an empty list is a broken query, not a pass.
    expect(handles.length, 'Shopify reported no sold-out products').toBeGreaterThan(0);

    // None of them may be offered in the shop grid.
    const shop = await gridHandles(page, '/collections/all');
    expect(
      handles.filter(h => shop.has(h)),
      'sold pieces listed in the shop'
    ).toEqual([]);

    for (const handle of handles) {
      // Served HTML = the cached copy. ISR may hand out one stale copy while it
      // regenerates, so allow a short settle; a copy that stays stale fails.
      await expect
        .poll(
          async () => {
            const html = await (await request.get(`/products/${handle}`)).text();
            // The PDP's Product JSON-LD carries the availableForSale it was rendered with.
            if (html.includes('schema.org/InStock')) return 'served as InStock';
            if (!html.includes('schema.org/OutOfStock')) return 'no availability in HTML';
            return 'ok';
          },
          {
            message: `${handle}: cached page still says available`,
            timeout: 30_000,
            intervals: [2_000, 5_000],
          }
        )
        .toBe('ok');
      await expectPdpSold(page, handle);
    }
  });
});

// A cached PDP rendered while the piece was for sale must turn itself off when
// Shopify's live answer says it sold. The live answer is stubbed so an
// in-stock fixture can stand in for a stale page. CI store only (not @smoke).
test('stale "available" page turns to Sold when the live check says so', async ({ page }) => {
  await page.route(`**/api/availability/${TEST_PRODUCT_HANDLE}`, route =>
    route.fulfill({
      json: { availableForSale: false, variants: {} },
      headers: { 'cache-control': 'no-store' },
    })
  );
  await expectPdpSold(page, TEST_PRODUCT_HANDLE);
});
