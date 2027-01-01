import type { Page, APIRequestContext } from 'playwright/test';
import { test, expect } from './support/test';
import { TEST_PRODUCT_HANDLE } from './support/shopify-test-product';

// Sold products (James, 2026-12-29, option C, one-of-a-kind only):
//
//   - A sold ONE-OF-A-KIND piece (edition one_of_one) leaves the shop grids,
//     is listed on /sold as "Sold" with no price, and keeps its own product
//     page ("Sold", no price, add-to-cart off, link to what is for sale).
//   - A sold-out SMALL RUN or unmarked product stays in the shop grid with
//     its price and "Sold out", is not on /sold, and its page keeps its price
//     with add-to-cart off.
//
// Which product is which comes from Shopify's Storefront API (availableForSale
// + custom.edition), so the same checks run on the CI store and on prod.
// Needs Storefront credentials in env (CI has them; prod smoke gets them from
// repo secrets). The served-HTML check catches a stale cached page.

const SAMPLE = 6;

type CatalogItem = { handle: string; availableForSale: boolean; oneOfOne: boolean };

function storefrontEnv() {
  const domain = process.env.SHOPIFY_STORE_DOMAIN || process.env.NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN;
  const token =
    process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN ||
    process.env.NEXT_PUBLIC_SHOPIFY_STOREFRONT_ACCESS_TOKEN;
  return domain && token ? { domain, token } : null;
}

async function catalog(request: APIRequestContext): Promise<CatalogItem[]> {
  const env = storefrontEnv()!;
  const res = await request.post(`https://${env.domain}/api/2026-04/graphql.json`, {
    headers: { 'X-Shopify-Storefront-Access-Token': env.token, 'Content-Type': 'application/json' },
    data: {
      query: `{ products(first: 250) { edges { node {
        handle availableForSale
        images(first: 1) { edges { node { url } } }
        edition: metafield(namespace: "custom", key: "edition") { value }
      } } } }`,
    },
  });
  expect(res.ok(), `Storefront API ${res.status()}`).toBeTruthy();
  const body = (await res.json()) as {
    data: {
      products: {
        edges: {
          node: {
            handle: string;
            availableForSale: boolean;
            images: { edges: unknown[] };
            edition: { value: string } | null;
          };
        }[];
      };
    };
  };
  return (
    body.data.products.edges
      .map(e => e.node)
      // Products with no photo are never listed (lib/product-filters isShowableProduct).
      .filter(n => n.images.edges.length > 0)
      .map(n => ({
        handle: n.handle,
        availableForSale: n.availableForSale,
        oneOfOne: n.edition?.value === 'one_of_one',
      }))
  );
}

/** Walk a paged grid (12 per page, paged client-side), page by page. */
async function* gridPages(page: Page, path: string) {
  for (let n = 1; n <= 40; n++) {
    await page.goto(`${path}?page=${n}`);
    const grid = page.getByRole('list', { name: 'Products' });
    await expect(grid.getByRole('listitem').first()).toBeVisible();
    yield grid;
    // Pager is real links; on the last page "Next" is a plain disabled span.
    const next = page.getByRole('link', { name: 'Go to next page' });
    if (!(await next.isVisible())) return;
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

async function findCard(page: Page, path: string, handle: string) {
  for await (const grid of gridPages(page, path)) {
    const card = grid.locator('article', { has: page.locator(`a[href="/products/${handle}"]`) });
    if ((await card.count()) > 0) return card.first();
  }
  throw new Error(`no card for ${handle} on ${path}`);
}

/**
 * The served HTML (cached copy) must reflect the sale; one stale copy may settle.
 * A sold small run carries OutOfStock in its Product JSON-LD. A sold
 * one-of-a-kind hides its price, so its JSON-LD has no offer at all.
 */
async function expectServedOutOfStock(
  request: APIRequestContext,
  handle: string,
  kind: 'small-run' | 'one-of-one' = 'small-run'
) {
  await expect
    .poll(
      async () => {
        const html = await (await request.get(`/products/${handle}`)).text();
        if (html.includes('schema.org/InStock')) return 'served as InStock';
        if (kind === 'one-of-one') {
          if (!html.includes('"@type":"Product"')) return 'no Product JSON-LD in HTML';
          if (/"offers":/.test(html) || /product:price:amount/.test(html)) return 'sold piece still has an offer or price';
          return 'ok';
        }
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
}

async function expectPdpSoldOneOfOne(page: Page, handle: string) {
  await page.goto(`/products/${handle}`);
  await expect(page.getByTestId('stock-status')).toHaveText('Sold');
  const main = page.locator('#main-add-to-cart');
  await expect(main).toBeDisabled();
  await expect(main).toHaveText('Sold');
  await expect(page.getByRole('button', { name: 'Add to Cart' })).toHaveCount(0);
  await expect(page.getByTestId('product-info')).not.toContainText('$');
  await expect(page.getByTestId('shop-available')).toBeVisible();
}

async function expectPdpSoldOutSmallRun(page: Page, handle: string) {
  await page.goto(`/products/${handle}`);
  await expect(page.getByTestId('stock-status')).toHaveText('Sold out');
  const main = page.locator('#main-add-to-cart');
  await expect(main).toBeDisabled();
  await expect(main).toHaveText('Sold out');
  await expect(page.getByRole('button', { name: 'Add to Cart' })).toHaveCount(0);
  await expect(page.getByTestId('product-info')).toContainText('$');
  await expect(page.getByTestId('shop-available')).toHaveCount(0);
}

test.describe('sold products follow the one-of-a-kind rule', { tag: '@smoke' }, () => {
  let items: CatalogItem[] = [];

  test.beforeEach(async ({ request }) => {
    test.skip(!storefrontEnv(), 'Storefront credentials not in env; these checks need them');
    items = await catalog(request);
  });

  test('sold one-of-a-kind pieces: off the shop grid, on /sold, page says Sold', async ({
    page,
    request,
  }) => {
    test.setTimeout(150_000);
    const sold = items.filter(i => !i.availableForSale && i.oneOfOne).map(i => i.handle);
    // Fail, don't skip: a store with no sold one-of-a-kind piece leaves this unchecked.
    expect(sold.length, 'Shopify reported no sold one-of-a-kind pieces').toBeGreaterThan(0);
    const sample = sold.slice(0, SAMPLE);

    const shop = await gridHandles(page, '/collections/all');
    expect(shop.size).toBeGreaterThan(0);
    expect(
      sample.filter(h => shop.has(h)),
      'sold one-of-a-kind pieces in the shop'
    ).toEqual([]);
    await expect(page.getByTestId('sold-link')).toHaveAttribute('href', '/sold');

    const card = await findCard(page, '/sold', sample[0]);
    await expect(card).toContainText('Sold');
    await expect(card).not.toContainText('$');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sold pieces');

    for (const handle of sample) {
      await expectServedOutOfStock(request, handle, 'one-of-one');
      await expectPdpSoldOneOfOne(page, handle);
    }
  });

  test('sold-out small runs: stay in the shop with price + "Sold out", not on /sold', async ({
    page,
    request,
  }) => {
    test.setTimeout(150_000);
    const soldOut = items.filter(i => !i.availableForSale && !i.oneOfOne).map(i => i.handle);
    test.skip(soldOut.length === 0, 'No sold-out small-run product in this store to check');
    const sample = soldOut.slice(0, SAMPLE);

    const shop = await gridHandles(page, '/collections/all');
    expect(
      sample.filter(h => !shop.has(h)),
      'sold-out small runs missing from the shop'
    ).toEqual([]);
    const card = await findCard(page, '/collections/all', sample[0]);
    await expect(card).toContainText('Sold out');
    await expect(card).toContainText('$');

    // /sold may hold nothing at all (then it has no grid): that also passes.
    const archived = await gridHandles(page, '/sold').catch(() => new Set<string>());
    expect(
      sample.filter(h => archived.has(h)),
      'small runs listed on /sold'
    ).toEqual([]);

    for (const handle of sample) {
      await expectServedOutOfStock(request, handle);
      await expectPdpSoldOutSmallRun(page, handle);
    }
  });
});

// A cached PDP rendered while the piece was for sale must turn itself off when
// Shopify's live answer says it sold. The live answer is stubbed so an
// in-stock one-of-a-kind fixture can stand in for a stale page. CI store only.
test('stale "available" page turns to Sold when the live check says so', async ({ page }) => {
  await page.route(`**/api/availability/${TEST_PRODUCT_HANDLE}`, route =>
    route.fulfill({
      json: { availableForSale: false, variants: {} },
      headers: { 'cache-control': 'no-store' },
    })
  );
  await expectPdpSoldOneOfOne(page, TEST_PRODUCT_HANDLE);
});
