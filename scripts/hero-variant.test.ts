/**
 * Guard for the three-photo home hero selection and fallback (lib/hero-variant.ts),
 * removal of the /hero-options preview route, About hero wiring, and Terms copy.
 * Run: npm run test:hero-variant
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import {
  loadHomeHero,
  mergeHeroProductPools,
  pickHeroProducts,
  resolveHomeHero,
  type HeroProductCandidate,
} from '../lib/hero-variant';

function makeProduct(
  id: string,
  opts: {
    title?: string;
    productType?: string;
    tags?: string[];
    availableForSale?: boolean;
    imageUrl?: string | null;
    altText?: string | null;
    amount?: string;
  } = {}
): HeroProductCandidate {
  const imageUrl = opts.imageUrl === undefined ? `https://cdn.shopify.com/${id}.jpg` : opts.imageUrl;
  return {
    id,
    handle: id,
    title: opts.title ?? `Product ${id}`,
    availableForSale: opts.availableForSale ?? true,
    productType: opts.productType ?? 'Tie-Dye',
    tags: opts.tags ?? [],
    images: {
      edges: imageUrl
        ? [{ node: { url: imageUrl, altText: opts.altText ?? `${id} photo` } }]
        : [],
    },
    priceRange: {
      minVariantPrice: {
        amount: opts.amount ?? '32.00',
        currencyCode: 'USD',
      },
    },
  };
}

// 1. Preview route is removed (never served in any environment).
assert.equal(existsSync('app/hero-options'), false, 'app/hero-options route must be deleted');

// 2. Sold, imageless, and test items are excluded; empty input falls back cleanly.
const unusableOnly: HeroProductCandidate[] = [
  makeProduct('sold-tee', { tags: ['garment:tee', 'color:rainbow'], availableForSale: false }),
  makeProduct('no-image-tee', { tags: ['garment:tee'], imageUrl: null }),
  makeProduct('blank-image', { tags: ['garment:tee'], imageUrl: '   ' }),
  makeProduct('test-ring', { title: 'Ring', productType: 'Jewelry', tags: ['jewelry-type:ring'] }),
  makeProduct('test-dye', { title: 'Generic Tiedye', tags: ['garment:tee'] }),
];
assert.deepEqual(pickHeroProducts([]), [], 'empty catalog returns []');
assert.deepEqual(pickHeroProducts(unusableOnly), [], 'unusable catalog returns []');

// 3. Catalog with tees, onesie, long sleeve, bracelet, pendant, plus sold pieces.
const catalog: HeroProductCandidate[] = [
  makeProduct('sold-rainbow-tee', {
    title: 'Sold Rainbow Tee',
    tags: ['garment:tee', 'size:l', 'color:rainbow'],
    availableForSale: false,
  }),
  makeProduct('plain-tee', {
    title: 'Black & White Spiral Tee',
    tags: ['garment:tee', 'size:s', 'color:black'],
  }),
  makeProduct('bright-tee', {
    title: 'Rainbow Spiral Tee',
    tags: ['garment:tee', 'size:m', 'color:rainbow'],
  }),
  makeProduct('youth-tee', {
    title: 'Youth Rainbow Tee',
    tags: ['garment:tee', 'size:youth-m', 'color:rainbow'],
  }),
  makeProduct('sold-onesie', {
    title: 'Sold Onesie',
    tags: ['garment:onesie', 'size:6-9m'],
    availableForSale: false,
  }),
  makeProduct('baby-onesie', {
    title: 'Rainbow Swirl Onesie',
    tags: ['garment:onesie', 'size:12m', 'color:rainbow'],
  }),
  makeProduct('long-sleeve', {
    title: 'Sunset Long Sleeve',
    tags: ['garment:long-sleeve', 'size:l', 'color:orange'],
  }),
  makeProduct('sold-bracelet', {
    title: 'Sold Agate Bracelet',
    productType: 'Jewelry',
    tags: ['jewelry-type:bracelet', 'stone:moss-agate'],
    availableForSale: false,
  }),
  makeProduct('amethyst-bracelet', {
    title: 'Amethyst Bead Bracelet',
    productType: 'Jewelry',
    tags: ['jewelry-type:bracelet', 'stone:amethyst'],
  }),
  makeProduct('labradorite-pendant', {
    title: 'Wire-Wrapped Labradorite Pendant',
    productType: 'Jewelry',
    tags: ['jewelry-type:pendant', 'stone:labradorite'],
  }),
];

const snapshot = catalog.map((p) => p.id);

// Picks 3 distinct types: bright adult tee, onesie/long sleeve, bracelet/pendant.
const pickB = pickHeroProducts(catalog);
assert.equal(pickB.length, 3);
assert.deepEqual(
  pickB.map((p) => p.id),
  ['bright-tee', 'baby-onesie', 'amethyst-bracelet']
);
assert.ok(pickB.every((p) => p.availableForSale));

// When no onesie/bracelet is in stock, falls back to a long sleeve + pendant.
const noOnesieOrBracelet = catalog.filter(
  (p) => p.id !== 'baby-onesie' && p.id !== 'amethyst-bracelet'
);
const pickBAlt = pickHeroProducts(noOnesieOrBracelet);
assert.deepEqual(
  pickBAlt.map((p) => p.id),
  ['bright-tee', 'long-sleeve', 'labradorite-pendant']
);

// Backfill when catalog only has tees: still returns up to 3 distinct tees without crashing.
const onlyTees: HeroProductCandidate[] = [
  makeProduct('tee-1', { tags: ['garment:tee', 'size:s', 'color:rainbow'] }),
  makeProduct('tee-2', { tags: ['garment:tee', 'size:m', 'color:blue'] }),
  makeProduct('tee-3', { tags: ['garment:tee', 'size:xl', 'color:green'] }),
  makeProduct('tee-sold', { tags: ['garment:tee', 'size:l'], availableForSale: false }),
];
const pickBOnlyTees = pickHeroProducts(onlyTees);
assert.equal(pickBOnlyTees.length, 3);
assert.equal(new Set(pickBOnlyTees.map((p) => p.id)).size, 3);
assert.ok(pickBOnlyTees.every((p) => p.availableForSale));

// Does not mutate input array.
assert.deepEqual(
  catalog.map((p) => p.id),
  snapshot
);

// Adult tee late in the pool still wins slot 1 even when onesies and jewelry appear earlier.
const adultTeeLater: HeroProductCandidate[] = [
  makeProduct('onesie-first', {
    title: 'Rainbow Onesie',
    tags: ['garment:onesie', 'size:6-9m', 'color:rainbow'],
  }),
  makeProduct('bracelet-second', {
    title: 'Moss Agate Bracelet',
    productType: 'Jewelry',
    tags: ['jewelry-type:bracelet', 'stone:moss-agate'],
  }),
  makeProduct('tie-dye-tee-adult-small-01', {
    title: 'Rainbow Spiral Tee — Small',
    tags: ['garment:tee', 'size:s', 'color:rainbow'],
    availableForSale: true,
  }),
];
assert.equal(
  pickHeroProducts(adultTeeLater)[0]?.id,
  'tie-dye-tee-adult-small-01',
  'must pick the adult tee for slot 1 when a tee is in the pool'
);

// Merging targeted pools deduplicates by id while preserving order.
const merged = mergeHeroProductPools([
  [adultTeeLater[2], adultTeeLater[0]],
  [adultTeeLater[0], adultTeeLater[1]],
]);
assert.deepEqual(
  merged.map((p) => p.id),
  ['tie-dye-tee-adult-small-01', 'onesie-first', 'bracelet-second']
);

// 4. Home hero resolution & empty-pool / error fallback.
assert.deepEqual(resolveHomeHero([]), { kind: 'illustrated' });
assert.deepEqual(resolveHomeHero(unusableOnly), { kind: 'illustrated' });

const resolvedB = resolveHomeHero(catalog);
assert.equal(resolvedB.kind, 'photo');
assert.deepEqual(
  resolvedB.products.map((p) => p.id),
  ['bright-tee', 'baby-onesie', 'amethyst-bracelet']
);

async function runAsyncChecks() {
  // Populated pool resolves to the three-photo hero.
  const loaded = await loadHomeHero({
    loadPool: async () => catalog,
  });
  assert.equal(loaded.kind, 'photo');
  assert.equal(loaded.products.length, 3);

  // Empty pool falls back to EnhancedHero.
  const empty = await loadHomeHero({
    loadPool: async () => [],
  });
  assert.deepEqual(empty, { kind: 'illustrated' });

  // Pool loader error is caught, reported, and falls back to EnhancedHero.
  const errors: unknown[] = [];
  const boom = new Error('storefront unavailable');
  const failed = await loadHomeHero({
    loadPool: async () => {
      throw boom;
    },
    onError: (err) => errors.push(err),
  });
  assert.deepEqual(failed, { kind: 'illustrated' });
  assert.deepEqual(errors, [boom]);
}

// 5. About hero and Terms of Service content guards.
const aboutHero = readFileSync('components/about/about-hero.tsx', 'utf8');
assert.match(aboutHero, /HeroArtStoryBanner/, 'AboutHero must build from HeroArtStoryBanner');
assert.match(aboutHero, /headingLevel="h1"/, 'AboutHero must render an h1');
assert.match(aboutHero, /What we make/, 'AboutHero must keep heading "What we make"');
assert.match(
  aboutHero,
  /We hand-dye every shirt in Northern Kentucky and pick each stone piece ourselves\./,
  'AboutHero must use the updated description'
);
assert.doesNotMatch(
  aboutHero,
  /cut and tool every leather piece|botanical-header-large-about/,
  'AboutHero must not retain the old false sentence or old backdrop'
);

const terms = readFileSync('content/legal/terms-of-service.mdx', 'utf8');
assert.doesNotMatch(terms, /Lisa Frank/i, 'terms-of-service must not reference Lisa Frank');
assert.match(
  terms,
  /Original designs and artwork created by Wildenflower are our intellectual property\. You're welcome to admire, wear, and gift them — not to reproduce or resell them\./,
  'terms-of-service must contain the updated IP sentence'
);
assert.match(terms, /Last updated: December 31, 2026/, 'terms-of-service must carry the updated date');

runAsyncChecks()
  .then(() => {
    console.log(
      'PASS — home hero selection, empty/error fallback, preview removal, About hero, and Terms checks'
    );
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
