/**
 * AI-search / Bing readiness: Product offers, Organization entity, honest
 * sitemap lastmod, noindex on utility pages, permanent legacy redirects,
 * IndexNow payload + gating.
 * Run: npm run test:ai-search-seo
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import {
  buildProductSchema,
  ORGANIZATION_ID,
  onlineStoreSchema,
} from '../lib/structured-data';
import { buildIndexNowPayload, indexNowEnabled, indexNowKey } from '../lib/indexnow';
import { jsonLd } from '../lib/structured-data';
import { listingSeo } from '../lib/collection-seo';
import { collectionPageHref } from '../lib/category-filters';
import { LEGAL_LAST_UPDATED } from '../lib/legal-dates';

const base = {
  title: 'Tie-Dye Tee No. 01',
  handle: 'tie-dye-tee-01',
  description: 'Hand-dyed tee.',
  vendor: 'Wildenflower',
  tags: ['tie-dye'],
  images: { edges: [{ node: { url: 'https://cdn.shopify.com/a.jpg' } }] },
};

// 1. One price -> single Offer with price, condition, seller; no AggregateOffer.
const single = buildProductSchema(
  {
    ...base,
    priceRange: {
      minVariantPrice: { amount: '35.0', currencyCode: 'USD' },
      maxVariantPrice: { amount: '35.0', currencyCode: 'USD' },
    },
    variants: { edges: [{ node: { sku: 'WF-TD-01' } }] },
  },
  'https://schema.org/InStock'
);
assert.equal(single.offers!['@type'], 'Offer');
assert.equal((single.offers! as { price?: string }).price, '35.0');
assert.equal(single.offers!.itemCondition, 'https://schema.org/NewCondition');
assert.equal(single.offers!.availability, 'https://schema.org/InStock');
assert.deepEqual(single.offers!.seller, { '@type': 'Organization', '@id': ORGANIZATION_ID, name: 'Wildenflower' });
assert.equal(single.sku, 'WF-TD-01');
assert.equal(single.url, 'https://www.wildenflower.com/products/tie-dye-tee-01');

// 2. Price range -> AggregateOffer with offerCount; availability omitted when closed.
const range = buildProductSchema(
  {
    ...base,
    priceRange: {
      minVariantPrice: { amount: '20.0', currencyCode: 'USD' },
      maxVariantPrice: { amount: '40.0', currencyCode: 'USD' },
    },
    variants: { edges: [{ node: { sku: '' } }, { node: { sku: null } }] },
  },
  undefined
);
assert.equal(range.offers!['@type'], 'AggregateOffer');
assert.equal((range.offers! as { offerCount?: number }).offerCount, 2);
assert.equal((range.offers! as { lowPrice?: string }).lowPrice, '20.0');
assert.ok(!('availability' in range.offers!), 'no availability while orders are closed');
assert.ok(!('sku' in range), 'empty skus are not emitted');

// 3. One Organization entity with logo, return policy, and no PII.
assert.equal(onlineStoreSchema['@id'], ORGANIZATION_ID);
assert.ok(onlineStoreSchema.logo.url.endsWith('/assets/images/logo/logo-OG.png'));
assert.ok(existsSync('public/assets/images/logo/logo-OG.png'), 'logo file must exist');
assert.equal(
  onlineStoreSchema.hasMerchantReturnPolicy.returnPolicyCategory,
  'https://schema.org/MerchantReturnNotPermitted'
);
const storeJson = JSON.stringify(onlineStoreSchema);
assert.ok(!/telephone|streetAddress|email/i.test(storeJson), 'no address/phone/email');
assert.ok(
  !readFileSync('app/page.tsx', 'utf8').includes('organizationSchema'),
  'homepage emits one Organization entity'
);

// 4. Sitemap: no build-time lastmod; key info pages listed.
const sitemap = readFileSync('app/sitemap.ts', 'utf8');
assert.ok(!sitemap.includes('new Date()'), 'sitemap must not stamp lastmod with build time');
for (const route of ['/care-guides', '/booth', '/local']) {
  assert.ok(sitemap.includes('${baseUrl}' + route + '`'), `sitemap lists ${route}`);
}

// 5. Utility and account pages are noindex.
for (const route of ['login', 'register', 'wishlist', 'history', 'account', 'thank-you', 'offline']) {
  const file = existsSync(`app/${route}/layout.tsx`) ? `app/${route}/layout.tsx` : `app/${route}/page.tsx`;
  assert.match(readFileSync(file, 'utf8'), /robots:\s*\{\s*index:\s*false/, `${route} must be noindex`);
}

// 6. Legacy URLs redirect permanently (308), not 307.
for (const route of ['our-story', 'privacy', 'terms']) {
  const src = readFileSync(`app/${route}/page.tsx`, 'utf8');
  assert.ok(src.includes('permanentRedirect('), `${route} must use permanentRedirect`);
}

// 7. IndexNow: payload shape, dedupe, and off unless key + production.
const payload = buildIndexNowPayload(['/products/a', '/products/a', 'bad', '/collections/all'], 'abc12345abc');
assert.equal(payload.host, 'www.wildenflower.com');
assert.equal(payload.keyLocation, 'https://www.wildenflower.com/indexnow.txt');
assert.deepEqual(payload.urlList, [
  'https://www.wildenflower.com/products/a',
  'https://www.wildenflower.com/collections/all',
]);
assert.equal(indexNowKey({ INDEXNOW_KEY: 'abc12345abc' }), 'abc12345abc');
assert.equal(indexNowKey({ INDEXNOW_KEY: 'bad key!' }), null);
assert.equal(indexNowEnabled({ INDEXNOW_KEY: 'abc12345abc', VERCEL_ENV: 'preview' }), false);
assert.equal(indexNowEnabled({ VERCEL_ENV: 'production' }), false);
assert.equal(indexNowEnabled({ INDEXNOW_KEY: 'abc12345abc', VERCEL_ENV: 'production' }), true);

// 8. No opening hours anywhere public (online shop + markets; James 2026-12-31).
for (const file of ['app/contact/page.tsx', 'app/local/page.tsx']) {
  assert.ok(!/business hours|\d\s?(am|pm)\b/i.test(readFileSync(file, 'utf8')), `${file} must not list hours`);
}

// 9. Sold one-of-a-kind: no offer (its price is hidden on the page).
const soldSchema = buildProductSchema(
  { ...base, priceRange: { minVariantPrice: { amount: '35.0', currencyCode: 'USD' } } },
  'https://schema.org/OutOfStock',
  undefined,
  { sold: true }
);
assert.ok(!('offers' in soldSchema), 'sold one-of-a-kind emits no offers');
assert.match(readFileSync('app/products/[handle]/page.tsx', 'utf8'), /isSoldOneOfOne/);

// 10. JSON-LD cannot break out of its <script>.
const ld = jsonLd({ description: '</script><b>x</b>' });
assert.ok(!ld.includes('</script>'), 'escaped');
assert.equal(JSON.parse(ld).description, '</script><b>x</b>');
assert.ok(!('priceRange' in onlineStoreSchema), 'priceRange is a LocalBusiness field');

// 11. Listing pages: pagination indexable with own canonical; variations not.
assert.deepEqual(listingSeo('/collections/all', {}), { canonical: '/collections/all', page: 1, noindex: false });
assert.deepEqual(listingSeo('/collections/all', { page: '2' }), { canonical: '/collections/all?page=2', page: 2, noindex: false });
assert.deepEqual(listingSeo('/collections/all', { page: '1' }), { canonical: '/collections/all', page: 1, noindex: false });
for (const bad of ['0', '-1', 'abc', '2.5', '02']) {
  assert.equal(listingSeo('/collections/all', { page: bad }).noindex, true, `page=${bad} is noindex`);
}
assert.equal(listingSeo('/collections/all', { search: 'onesie' }).noindex, true);
assert.equal(listingSeo('/collections/all', { sort: 'price-asc' }).canonical, '/collections/all');
assert.equal(listingSeo('/collections/tie-dye', { color: 'rainbow', page: '2' }).canonical, '/collections/tie-dye');
assert.equal(listingSeo('/collections/all', { utm_source: 'ig' }).noindex, false);
assert.equal(listingSeo('/collections/leather', {}, { empty: true }).noindex, true);
assert.equal(listingSeo('/collections/frontpage', {}, { handle: 'frontpage' }).noindex, true);

// 12. Pagination renders crawlable links that keep filters.
assert.equal(collectionPageHref('/collections/all', 'color=red&page=3', 1), '/collections/all?color=red');
assert.equal(collectionPageHref('/collections/all', 'color=red', 2), '/collections/all?color=red&page=2');
assert.equal(collectionPageHref('/collections/all', '', 1), '/collections/all');
const grid = readFileSync('components/collection-content.tsx', 'utf8');
assert.ok(grid.includes('href={pageHref(page)}'), 'page numbers are links');
assert.ok(!grid.includes('handlePageChange'), 'no button-only pager left');

// 13. Sitemap legal dates match each policy's printed "Last updated" line.
for (const [slug, iso] of Object.entries(LEGAL_LAST_UPDATED)) {
  const line = readFileSync(`content/legal/${slug}.mdx`, 'utf8').match(/Last updated: ([A-Za-z]+ \d{1,2}, \d{4})/);
  assert.ok(line, `${slug} has a Last updated line`);
  const printed = new Date(`${line[1]} UTC`).toISOString().slice(0, 10);
  assert.equal(printed, iso, `${slug} sitemap date matches the page`);
}
assert.ok(readFileSync('components/footer.tsx', 'utf8').includes("href: '/care-guides'"), 'footer links care guides');

console.log('ai-search-seo: all checks passed');
