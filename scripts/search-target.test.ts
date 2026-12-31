/**
 * Structured data SearchAction target, /search redirect, closed-orders offer
 * availability, canonical product breadcrumbs, and sitemap cleanup.
 * Run: npm run test:search-target
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import {
  onlineStoreSchema,
  productBreadcrumbItems,
  productOfferAvailability,
  SEARCH_ACTION_TARGET,
  SEARCH_TARGET_PATH,
  searchRedirectTarget,
} from '../lib/structured-data';

// 1. SearchAction targets the real catalog search URL, not a 404ing /search?q=.
assert.equal(onlineStoreSchema.potentialAction.target, SEARCH_ACTION_TARGET);
assert.ok(
  SEARCH_ACTION_TARGET.includes(`${SEARCH_TARGET_PATH}?search={search_term_string}`),
  `expected SearchAction to target ${SEARCH_TARGET_PATH}?search=...`
);
assert.ok(
  !onlineStoreSchema.potentialAction.target.includes('/search?q='),
  'SearchAction must not target /search?q='
);

// 2. Target route (/collections/[handle]) and /search redirect route both exist on disk.
assert.ok(
  existsSync('app/collections/[handle]/page.tsx'),
  'app/collections/[handle]/page.tsx must exist for /collections/all'
);
assert.ok(
  existsSync('app/search/page.tsx'),
  'app/search/page.tsx redirect route must exist'
);

// 3. /search redirect maps ?q= and ?search= to /collections/all?search=...
assert.equal(searchRedirectTarget({ q: 'spiral tee' }), '/collections/all?search=spiral%20tee');
assert.equal(searchRedirectTarget({ search: '  amethyst  ' }), '/collections/all?search=amethyst');
assert.equal(searchRedirectTarget({ q: ['first', 'second'] }), '/collections/all?search=first');
assert.equal(searchRedirectTarget({}), '/collections/all?focus=search');
assert.equal(searchRedirectTarget({ q: '   ' }), '/collections/all?focus=search');

// 4. PDP offer availability: never InStock or PreOrder while orders are closed.
assert.equal(productOfferAvailability(true, false), undefined, 'closed + available omits availability');
assert.equal(
  productOfferAvailability(false, false),
  'https://schema.org/OutOfStock',
  'closed + sold stays OutOfStock'
);
assert.equal(
  productOfferAvailability(true, true),
  'https://schema.org/InStock',
  'open + available emits InStock'
);
assert.equal(
  productOfferAvailability(false, true),
  'https://schema.org/OutOfStock',
  'open + sold emits OutOfStock'
);

// 5. Canonical PDP breadcrumbs: never emit a dead /collections link.
const crumbs = productBreadcrumbItems({
  title: 'Tie-Dye Tee No. 01',
  handle: 'tie-dye-tee-01',
  productType: 'Tie-Dye',
});
assert.deepEqual(
  crumbs.map((c) => c.href),
  ['/', '/collections/all', '/collections/tie-dye', '/products/tie-dye-tee-01']
);
assert.ok(crumbs.every((c) => c.href !== '/collections'), 'must never link to dead /collections');

// Only app/products/[handle]/page.tsx emits BreadcrumbList JSON-LD (not components/breadcrumbs.tsx).
const breadcrumbsSrc = readFileSync('components/breadcrumbs.tsx', 'utf8');
assert.doesNotMatch(
  breadcrumbsSrc,
  /application\/ld\+json/,
  'components/breadcrumbs.tsx must not emit a duplicate BreadcrumbList JSON-LD script'
);

// 6. Sitemap excludes /our-story (redirects to /about) from route URL entries.
const sitemapSrc = readFileSync('app/sitemap.ts', 'utf8');
assert.doesNotMatch(
  sitemapSrc,
  /\$\{baseUrl\}\/our-story/,
  'sitemap must not emit a /our-story URL entry'
);

console.log('search-target: all assertions passed');
