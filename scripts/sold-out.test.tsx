/**
 * Sold-out pieces must never read as available (listing card, PDP, buttons),
 * and the freshness plumbing must purge and overlay correctly.
 * Run: npm run test:sold-out
 *
 * Renders the real components to static HTML (react-dom/server) with a
 * sold-out product fixture — no Shopify, no browser. The e2e twin
 * (e2e/sold-out.spec.ts) checks the same on the built site against Shopify.
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ShopifyProduct, ShopifyProductVariant } from '../types/shopify';
import ProductCard from '../components/product-card';
import ProductInfo from '../components/product-info';
import AddToCartButton from '../components/add-to-cart-button';
import { QuickViewContent } from '../components/quick-view-modal';
import { CurrencyProvider } from '../lib/currency-context';
import { applyLiveAvailability } from '../lib/live-availability';
import { splitBySale, isForSale, isListedInShop, isSoldOneOfOne } from '../lib/product-filters';
import { soldStateLabel, parseEntry } from '../lib/product-entry';
import {
  isCatalogTopic,
  warmPaths,
  productIdsFromPayload,
  handleFromPayload,
  AVAILABILITY_ROUTES,
} from '../lib/catalog-revalidate';
import { handleCatalogWebhook } from '../lib/catalog-webhook';
import { handleAvailabilityRequest } from '../lib/availability-route';
import { collectProducts } from '../lib/for-sale';

let failures = 0;
function check(name: string, fn: () => void) {
  try {
    fn();
    console.log(`✅ ${name}`);
  } catch (err) {
    failures += 1;
    console.error(`❌ ${name}\n   ${(err as Error).message}`);
  }
}

const money = (amount: string) => ({ amount, currencyCode: 'USD' });

function variant(id: string, availableForSale: boolean, title = 'L'): ShopifyProductVariant {
  return {
    id,
    title,
    availableForSale,
    price: money('35.0'),
    compareAtPrice: null,
    selectedOptions: [{ name: 'Size', value: title }],
    image: null,
  } as ShopifyProductVariant;
}

function product(
  availableForSale: boolean,
  variants = [variant('gid://v/1', availableForSale)]
): ShopifyProduct {
  return {
    id: 'gid://shopify/Product/1',
    handle: 'tie-dye-tee-adult-large-01',
    title: 'Tie-Dye Tee No. 01 · Adult Large',
    description: 'One-of-a-kind hand-dyed tee.',
    descriptionHtml: '<p>One-of-a-kind hand-dyed tee.</p>',
    availableForSale,
    vendor: 'Wildenflower',
    productType: 'Tie-Dye',
    tags: [],
    priceRange: { minVariantPrice: money('35.0'), maxVariantPrice: money('35.0') },
    compareAtPriceRange: { minVariantPrice: money('0.0'), maxVariantPrice: money('0.0') },
    images: { edges: [] },
    variants: { edges: variants.map(node => ({ node })) },
    metafields: [
      { namespace: 'custom', key: 'edition', value: 'one_of_one', type: 'single_line_text_field' },
    ],
  } as unknown as ShopifyProduct;
}

/** A small-run (restockable) product: edition small_run, or no edition at all. */
function smallRun(
  availableForSale: boolean,
  edition: 'small_run' | null = 'small_run'
): ShopifyProduct {
  return {
    ...product(availableForSale),
    id: `gid://shopify/Product/sr-${edition ?? 'none'}`,
    handle: 'sunstone-pendant',
    title: 'Sunstone Pendant',
    productType: 'Jewelry',
    priceRange: { minVariantPrice: money('48.0'), maxVariantPrice: money('48.0') },
    variants: {
      edges: [{ node: { ...variant('gid://v/sr', availableForSale), price: money('48.0') } }],
    },
    metafields: edition
      ? [{ namespace: 'custom', key: 'edition', value: edition, type: 'single_line_text_field' }]
      : [],
  } as unknown as ShopifyProduct;
}

const html = (el: Parameters<typeof renderToStaticMarkup>[0]) =>
  renderToStaticMarkup(createElement(CurrencyProvider, null, el));
const text = (markup: string) => markup.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

// --- Listing card ------------------------------------------------------------

check('listing card: sold-out product says "Sold" and hides the price', () => {
  const t = text(html(createElement(ProductCard, { product: product(false) })));
  assert.match(t, /Sold/);
  assert.doesNotMatch(t, /\$35\.00/);
  assert.doesNotMatch(t, /\bAvailable\b/);
});

check('listing card: available product shows its price, no sold label', () => {
  const t = text(html(createElement(ProductCard, { product: product(true) })));
  assert.match(t, /\$35\.00/);
  assert.doesNotMatch(t, /Sold/);
});

// --- Product page ------------------------------------------------------------

check('PDP: sold-out product shows "Sold", never "Available"', () => {
  const markup = html(createElement(ProductInfo, { product: product(false) }));
  const status = markup.match(/data-testid="stock-status">(.*?)<\/div><\/div>/)?.[1] ?? '';
  assert.match(text(status), /Sold/);
  assert.doesNotMatch(text(markup), /Available · one of one|\bAvailable\b/);
  assert.doesNotMatch(text(markup), /Add to Cart/);
});

check('PDP: every add-to-cart button is disabled for a sold-out product', () => {
  const markup = html(createElement(ProductInfo, { product: product(false) }));
  const buttons = [...markup.matchAll(/<button[^>]*>.*?<\/button>/g)]
    .map(m => m[0])
    .filter(b => /Sold|Add to Cart/.test(b));
  assert.ok(buttons.length >= 1, 'expected at least the main add-to-cart button');
  for (const b of buttons) {
    assert.match(b, /\sdisabled(=""|\s|>)/, `button not disabled: ${b.slice(0, 120)}`);
  }
});

check('add-to-cart button: sold-out variant is disabled and labelled "Sold"', () => {
  const markup = html(
    createElement(AddToCartButton, { variant: variant('v', false), soldLabel: 'Sold' })
  );
  assert.match(markup, /\sdisabled/);
  assert.match(text(markup), /Sold/);
});

check('PDP: sold piece shows no price and links to what is for sale', () => {
  const markup = html(createElement(ProductInfo, { product: product(false) }));
  assert.doesNotMatch(text(markup), /\$35\.00/);
  assert.match(markup, /data-testid="shop-available"[^>]*>Shop available Tie-Dye</);
  assert.match(markup, /href="\/collections\/all\?type=Tie-Dye"/);
});

check('PDP: available piece keeps its price and has no sold link', () => {
  const markup = html(createElement(ProductInfo, { product: product(true) }));
  assert.match(text(markup), /\$35\.00/);
  assert.doesNotMatch(markup, /shop-available/);
});

check('label: sold pieces say exactly "Sold"', () => {
  assert.equal(soldStateLabel(parseEntry(product(false))), 'Sold');
});

// --- Small run: none of the one-of-a-kind rules apply --------------------------

for (const edition of ['small_run', null] as const) {
  const kind = edition ?? 'unmarked';

  check(`${kind}: sold-out card keeps its price and says "Sold out"`, () => {
    const t = text(html(createElement(ProductCard, { product: smallRun(false, edition) })));
    assert.match(t, /\$48\.00/);
    assert.match(t, /Sold out/);
    assert.doesNotMatch(t, /\bSold\b(?! out)/);
  });

  check(`${kind}: sold-out PDP keeps its price, says "Sold out", button off, no sold link`, () => {
    const markup = html(createElement(ProductInfo, { product: smallRun(false, edition) }));
    assert.match(text(markup), /\$48\.00/);
    const status = markup.match(/data-testid="stock-status">(.*?)<\/div><\/div>/)?.[1] ?? '';
    assert.equal(text(status).trim(), 'Sold out');
    assert.doesNotMatch(markup, /shop-available/);
    const main = markup.match(/<button[^>]*id="main-add-to-cart"[^>]*>/)?.[0] ?? '';
    assert.match(main, /\sdisabled/);
  });

  check(`${kind}: sold-out product stays in the shop grid and off /sold`, () => {
    const p = smallRun(false, edition);
    const { shop, sold } = splitBySale([p]);
    assert.deepEqual([shop.length, sold.length], [1, 0]);
    assert.equal(isListedInShop(p), true);
    assert.equal(isSoldOneOfOne(p), false);
  });
}

check('one-of-a-kind sold → /sold; in stock either kind → shop', () => {
  assert.equal(isSoldOneOfOne(product(false)), true);
  assert.equal(isListedInShop(product(false)), false);
  assert.equal(isListedInShop(product(true)), true);
  assert.equal(isListedInShop(smallRun(true)), true);
});

check('label: small run and unmarked say "Sold out"', () => {
  assert.equal(soldStateLabel(parseEntry(smallRun(false))), 'Sold out');
  assert.equal(soldStateLabel(parseEntry(smallRun(false, null))), 'Sold out');
});

// --- Ordering on: labels come from sale state, sticky bar follows the rule ----
// Run with NEXT_PUBLIC_ORDERS_OPEN=true (npm run test:sold-out). Static render
// disables every button before hydration, so the label is the signal here;
// e2e/sold-out.spec.ts checks the button is really disabled after hydration.

check(
  'ordering on: an available piece offers "Add to Cart" (so "Sold" comes from sale state)',
  () => {
    assert.equal(process.env.NEXT_PUBLIC_ORDERS_OPEN, 'true', 'run via npm run test:sold-out');
    const t = text(html(createElement(ProductInfo, { product: product(true) })));
    assert.match(t, /Add to Cart/);
    assert.doesNotMatch(t, /\bSold\b/);
  }
);

const hasStickyBar = (markup: string) => /class="[^"]*lg:hidden fixed bottom-0/.test(markup);

check('sticky bar: none for a sold one-of-a-kind piece', () => {
  assert.equal(hasStickyBar(html(createElement(ProductInfo, { product: product(false) }))), false);
});

check('sticky bar: kept (button off) for an available piece and a sold-out small run', () => {
  assert.equal(hasStickyBar(html(createElement(ProductInfo, { product: product(true) }))), true);
  const sr = html(createElement(ProductInfo, { product: smallRun(false) }));
  assert.equal(hasStickyBar(sr), true);
});

// --- Quick view: same price rule as the product page --------------------------

const quickView = (p: ShopifyProduct) =>
  text(html(createElement(QuickViewContent, { product: p, onClose: () => {} })));

check('quick view: sold one-of-a-kind hides its price', () => {
  const t = quickView(product(false));
  assert.doesNotMatch(t, /\$35\.00/);
  assert.match(t, /\bSold\b/);
});

check('quick view: available one-of-a-kind keeps its price', () => {
  assert.match(quickView(product(true)), /\$35\.00/);
});

for (const edition of ['small_run', null] as const) {
  check(`quick view: sold-out ${edition ?? 'unmarked'} keeps its price`, () => {
    const t = quickView(smallRun(false, edition));
    assert.match(t, /\$48\.00/);
    assert.match(t, /Sold out/);
  });
}

// --- Shop grids vs /sold -----------------------------------------------------

check('splitBySale: sold pieces leave the shop list, order kept', () => {
  const a = product(true);
  const b = { ...product(false), id: 'b' } as ShopifyProduct;
  const c = { ...product(true), id: 'c' } as ShopifyProduct;
  const { shop, sold } = splitBySale([a, b, c]);
  assert.deepEqual(
    shop.map(p => p.id),
    [a.id, 'c']
  );
  assert.deepEqual(
    sold.map(p => p.id),
    ['b']
  );
  assert.equal(isForSale(b), false);
  assert.equal(isForSale({ availableForSale: undefined as unknown as boolean }), false);
});

// --- Live overlay (stale cached page vs Shopify) -----------------------------

check('live overlay: Shopify saying sold out beats a cached "available" page', () => {
  const cached = [variant('a', true)];
  const out = applyLiveAvailability(cached, { availableForSale: false, variants: { a: false } });
  assert.equal(out[0].availableForSale, false);
});

check(
  'live overlay: product not for sale wins even if a variant is missing from the answer',
  () => {
    const out = applyLiveAvailability([variant('a', true), variant('b', true, 'M')], {
      availableForSale: false,
      variants: { a: true },
    });
    assert.deepEqual(
      out.map(v => v.availableForSale),
      [false, false]
    );
  }
);

check('live overlay: per-variant flags apply; unmentioned keep cached; null is a no-op', () => {
  const cached = [variant('a', true), variant('b', true, 'M')];
  const out = applyLiveAvailability(cached, { availableForSale: true, variants: { a: false } });
  assert.deepEqual(
    out.map(v => v.availableForSale),
    [false, true]
  );
  assert.equal(applyLiveAvailability(cached, null), cached);
  assert.equal(out[1], cached[1], 'unchanged variants keep identity');
});

// --- Catalog purge ------------------------------------------------------------

check('catalog topics: inventory and product events purge; others do not', () => {
  for (const t of [
    'inventory_levels/update',
    'products/update',
    'products/create',
    'products/delete',
  ]) {
    assert.ok(isCatalogTopic(t), t);
  }
  for (const t of ['orders/create', 'customers/create', '', null])
    assert.ok(!isCatalogTopic(t), String(t));
});

check('purge covers home, collections, PDPs and the sold pages', () => {
  const routes = AVAILABILITY_ROUTES.map(([p]) => p);
  assert.deepEqual(routes.sort(), [
    '/',
    '/collections/[handle]',
    '/products/[handle]',
    '/sold/[[...handle]]',
  ]);
});

check('warm paths: home, collections, sold pages, named PDPs; deduped, junk dropped', () => {
  assert.deepEqual(warmPaths(['tie-dye', 'all', '../x'], ['tee-01', 'tee-01', 'bad handle']), [
    '/',
    '/collections/all',
    '/collections/tie-dye',
    '/sold',
    '/sold/tie-dye',
    '/products/tee-01',
  ]);
});

check('payload → product ids: products/update and orders/create line items', () => {
  assert.deepEqual(
    productIdsFromPayload('products/update', {
      id: 15755887804640,
      admin_graphql_api_id: 'gid://shopify/Product/15755887804640',
    }),
    ['gid://shopify/Product/15755887804640']
  );
  assert.deepEqual(
    productIdsFromPayload('orders/create', {
      line_items: [{ product_id: 1 }, { product_id: 1 }, { product_id: null }, { product_id: 2 }],
    }),
    ['gid://shopify/Product/1', 'gid://shopify/Product/2']
  );
  assert.deepEqual(productIdsFromPayload('inventory_levels/update', { inventory_item_id: 9 }), []);
  assert.equal(
    handleFromPayload({ handle: 'tie-dye-tee-adult-large-01' }),
    'tie-dye-tee-adult-large-01'
  );
  assert.equal(handleFromPayload({ handle: '../etc' }), null);
});

// --- Catalog webhook handler -------------------------------------------------

const SECRET = 'test_catalog_secret';
const sign = (body: string, secret = SECRET) =>
  crypto.createHmac('sha256', secret).update(body, 'utf8').digest('base64');

function delivery(body: string, topic: string | null, hmac: string | null) {
  const headers = new Headers({ 'content-type': 'application/json' });
  if (topic) headers.set('x-shopify-topic', topic);
  if (hmac) headers.set('x-shopify-hmac-sha256', hmac);
  return new Request('https://shopsite-prod.vercel.app/api/webhooks/catalog-update', {
    method: 'POST',
    headers,
    body,
  });
}

function fakeDeps() {
  const calls: { refresh: [string, unknown, string][]; scheduled: number } = {
    refresh: [],
    scheduled: 0,
  };
  return {
    calls,
    deps: {
      refresh: (topic: string, payload: unknown, origin: string) => {
        calls.refresh.push([topic, payload, origin]);
        return async () => {};
      },
      schedule: () => {
        calls.scheduled += 1;
      },
    },
  };
}

async function checkAsync(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`✅ ${name}`);
  } catch (err) {
    failures += 1;
    console.error(`❌ ${name}\n   ${(err as Error).message}`);
  }
}

const BODY = JSON.stringify({ id: 1, handle: 'tie-dye-tee-adult-large-01' });

async function webhookChecks() {
  const prev = process.env.SHOPIFY_WEBHOOK_SECRET;

  await checkAsync('webhook: no secret configured → 500, nothing purged', async () => {
    delete process.env.SHOPIFY_WEBHOOK_SECRET;
    const { calls, deps } = fakeDeps();
    const res = await handleCatalogWebhook(delivery(BODY, 'products/update', sign(BODY)), deps);
    assert.equal(res.status, 500);
    assert.equal(calls.refresh.length + calls.scheduled, 0);
  });

  process.env.SHOPIFY_WEBHOOK_SECRET = SECRET;

  await checkAsync('webhook: bad or missing signature → 401, nothing purged', async () => {
    for (const hmac of [sign(BODY, 'wrong'), null]) {
      const { calls, deps } = fakeDeps();
      const res = await handleCatalogWebhook(delivery(BODY, 'products/update', hmac), deps);
      assert.equal(res.status, 401);
      assert.equal(calls.refresh.length + calls.scheduled, 0);
    }
  });

  await checkAsync(
    'webhook: signed but unsupported topic → 200 skipped, nothing purged',
    async () => {
      for (const topic of ['customers/create', null]) {
        const { calls, deps } = fakeDeps();
        const res = await handleCatalogWebhook(delivery(BODY, topic, sign(BODY)), deps);
        assert.equal(res.status, 200);
        assert.deepEqual(await res.json(), { received: true, skipped: 'topic' });
        assert.equal(calls.refresh.length + calls.scheduled, 0);
      }
    }
  );

  await checkAsync(
    'webhook: signed inventory/product events purge once and schedule the warm',
    async () => {
      for (const topic of ['inventory_levels/update', 'products/update']) {
        const { calls, deps } = fakeDeps();
        const res = await handleCatalogWebhook(delivery(BODY, topic, sign(BODY)), deps);
        assert.equal(res.status, 200);
        assert.deepEqual(await res.json(), { received: true, revalidated: true });
        assert.deepEqual(calls.refresh, [
          [topic, JSON.parse(BODY), 'https://shopsite-prod.vercel.app'],
        ]);
        assert.equal(calls.scheduled, 1);
      }
    }
  );

  await checkAsync('webhook: signed but unparseable body still purges', async () => {
    const { calls, deps } = fakeDeps();
    const res = await handleCatalogWebhook(
      delivery('not json', 'products/update', sign('not json')),
      deps
    );
    assert.equal(res.status, 200);
    assert.deepEqual(calls.refresh, [
      ['products/update', null, 'https://shopsite-prod.vercel.app'],
    ]);
  });

  if (prev === undefined) delete process.env.SHOPIFY_WEBHOOK_SECRET;
  else process.env.SHOPIFY_WEBHOOK_SECRET = prev;
}

async function availabilityRouteChecks() {
  const live = { availableForSale: false, variants: { 'gid://v/1': false } };
  const noStore = (res: Response) => assert.equal(res.headers.get('cache-control'), 'no-store');

  await checkAsync('availability route: live sold-out answer, no-store', async () => {
    const asked: string[] = [];
    const res = await handleAvailabilityRequest('tie-dye-tee-adult-large-01', async h => {
      asked.push(h);
      return live;
    });
    assert.equal(res.status, 200);
    noStore(res);
    assert.deepEqual(await res.json(), live);
    assert.deepEqual(asked, ['tie-dye-tee-adult-large-01']);
  });

  await checkAsync('availability route: invalid handle → 400 without asking Shopify', async () => {
    for (const h of ['../x', '', 'a b', 'x'.repeat(300)]) {
      let asked = false;
      const res = await handleAvailabilityRequest(h, async () => {
        asked = true;
        return live;
      });
      assert.equal(res.status, 400, h);
      noStore(res);
      assert.equal(asked, false);
    }
  });

  await checkAsync('availability route: unknown product → 404, no-store', async () => {
    const res = await handleAvailabilityRequest('gone', async () => null);
    assert.equal(res.status, 404);
    noStore(res);
  });

  await checkAsync(
    'availability route: Shopify failure → 502, no-store (PDP keeps its flags)',
    async () => {
      const orig = console.error;
      console.error = () => {};
      try {
        const res = await handleAvailabilityRequest('tee', async () => {
          throw new Error('boom');
        });
        assert.equal(res.status, 502);
        noStore(res);
      } finally {
        console.error = orig;
      }
    }
  );
}

async function pagingChecks() {
  // 60 best sellers, all sold, then pieces for sale on later pages: the Codex #174 case.
  const sold = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ ...product(false), id: `s${i}` }) as ShopifyProduct);
  const avail = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ ...product(true), id: `a${i}` }) as ShopifyProduct);
  const pages = [
    { products: sold(50), hasNextPage: true, endCursor: 'c1' },
    { products: [...sold(10), ...avail(3)], hasNextPage: true, endCursor: 'c2' },
    { products: avail(20), hasNextPage: false, endCursor: 'c3' },
  ];

  await checkAsync(
    'paging: finds pieces for sale past a full page of sold best sellers',
    async () => {
      const asked: (string | undefined)[] = [];
      const got = await collectProducts(
        async after => {
          asked.push(after);
          return pages[asked.length - 1];
        },
        isForSale,
        8
      );
      assert.equal(got.length, 8);
      assert.ok(got.every(isForSale));
      assert.deepEqual(asked, [undefined, 'c1', 'c2']);
    }
  );

  await checkAsync('paging: stops at the end of the listing and at maxPages', async () => {
    let calls = 0;
    const got = await collectProducts(
      async () => {
        calls += 1;
        return { products: sold(50), hasNextPage: true, endCursor: `c${calls}` };
      },
      isListedInShop,
      4,
      3
    );
    assert.equal(got.length, 0);
    assert.equal(calls, 3);
    calls = 0;
    await collectProducts(
      async () => {
        calls += 1;
        return { products: sold(5), hasNextPage: false };
      },
      isForSale,
      4
    );
    assert.equal(calls, 1);
  });

  await checkAsync('paging: stops fetching once it has enough', async () => {
    let calls = 0;
    const got = await collectProducts(
      async () => {
        calls += 1;
        return { products: avail(50), hasNextPage: true, endCursor: 'x' };
      },
      isListedInShop,
      8
    );
    assert.equal(got.length, 8);
    assert.equal(calls, 1);
  });
}

webhookChecks()
  .then(availabilityRouteChecks)
  .then(pagingChecks)
  .then(() => {
    console.log(`\n${failures === 0 ? 'PASS' : 'FAIL'} — ${failures} failing check(s)`);
    process.exit(failures === 0 ? 0 : 1);
  });
