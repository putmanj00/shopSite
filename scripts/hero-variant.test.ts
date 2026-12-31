/**
 * Guard for home hero product-photo default and preview options (lib/hero-variant.ts).
 * Verifies production safety (VERCEL_ENV === 'production' always returns 'b'
 * and blocks /hero-options), preview overrides (?hero=a|c|d|current),
 * deterministic product photo selection by type, About hero wiring, and
 * Terms of Service copy.
 * Run: npm run test:hero-variant
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  HERO_VARIANT_OPTIONS,
  heroOptionsAccess,
  isHeroPreviewEnabled,
  loadHomeHero,
  mergeHeroProductPools,
  parseHeroVariant,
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

// 1. Production always ignores the ?hero param, returns 'b', and blocks /hero-options.
assert.equal(isHeroPreviewEnabled('production'), false);
assert.equal(isHeroPreviewEnabled('preview'), true);
assert.equal(isHeroPreviewEnabled('development'), true);
assert.equal(isHeroPreviewEnabled(undefined), true);

assert.equal(heroOptionsAccess('production'), 'notFound');
assert.equal(heroOptionsAccess('preview'), 'render');
assert.equal(heroOptionsAccess('development'), 'render');
assert.equal(heroOptionsAccess(undefined), 'render');

for (const raw of ['a', 'b', 'c', 'd', 'current', 'A', ['c'], undefined, '', 'z']) {
  assert.equal(
    parseHeroVariant(raw, 'production'),
    'b',
    `production must ignore param ${JSON.stringify(raw)} and return 'b'`
  );
}

// 2. Preview / dev / local accepts a|b|c|d|current (trimmed, case-insensitive, array-safe)
//    and defaults missing or unknown values to 'b'.
for (const env of ['preview', 'development', undefined]) {
  assert.equal(parseHeroVariant('a', env), 'a');
  assert.equal(parseHeroVariant('b', env), 'b');
  assert.equal(parseHeroVariant('c', env), 'c');
  assert.equal(parseHeroVariant('d', env), 'd');
  assert.equal(parseHeroVariant('current', env), 'current');
  assert.equal(parseHeroVariant(' CURRENT ', env), 'current');
  assert.equal(parseHeroVariant(' B ', env), 'b');
  assert.equal(parseHeroVariant(['c', 'a'], env), 'c');
  assert.equal(parseHeroVariant(undefined, env), 'b');
  assert.equal(parseHeroVariant(null, env), 'b');
  assert.equal(parseHeroVariant('', env), 'b');
  assert.equal(parseHeroVariant('z', env), 'b');
  assert.equal(parseHeroVariant('abc', env), 'b');
}

// 3. Variant metadata covers current + a..d, with B as '/' default and current at '/?hero=current'.
assert.deepEqual(
  HERO_VARIANT_OPTIONS.map((o) => o.id),
  ['current', 'a', 'b', 'c', 'd']
);
const optionB = HERO_VARIANT_OPTIONS.find((o) => o.id === 'b');
const optionCurrent = HERO_VARIANT_OPTIONS.find((o) => o.id === 'current');
assert.equal(optionB?.href, '/');
assert.match(optionB?.summary ?? '', /default/i);
assert.equal(optionCurrent?.href, '/?hero=current');
assert.match(optionCurrent?.summary ?? '', /about/i);

// 4. Sold, imageless, and test items are excluded; empty input falls back cleanly.
const unusableOnly: HeroProductCandidate[] = [
  makeProduct('sold-tee', { tags: ['garment:tee', 'color:rainbow'], availableForSale: false }),
  makeProduct('no-image-tee', { tags: ['garment:tee'], imageUrl: null }),
  makeProduct('blank-image', { tags: ['garment:tee'], imageUrl: '   ' }),
  makeProduct('test-ring', { title: 'Ring', productType: 'Jewelry', tags: ['jewelry-type:ring'] }),
  makeProduct('test-dye', { title: 'Generic Tiedye', tags: ['garment:tee'] }),
];
for (const v of ['a', 'b', 'c', 'd'] as const) {
  assert.deepEqual(pickHeroProducts([], v), [], `empty catalog returns [] for ${v}`);
  assert.deepEqual(
    pickHeroProducts(unusableOnly, v),
    [],
    `unusable catalog returns [] for ${v}`
  );
}

// 5. Catalog with tees, onesie, long sleeve, bracelet, pendant, plus sold pieces.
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

// Option A & C pick 1 bright available adult tee (skipping sold rainbow tee and youth tee).
const pickA = pickHeroProducts(catalog, 'a');
assert.equal(pickA.length, 1);
assert.equal(pickA[0].id, 'bright-tee');
assert.equal(pickA[0].availableForSale, true);

const pickC = pickHeroProducts(catalog, 'c');
assert.equal(pickC.length, 1);
assert.equal(pickC[0].id, 'bright-tee');

// Option B picks 3 distinct types: tee, onesie/long sleeve, bracelet/pendant.
const pickB = pickHeroProducts(catalog, 'b');
assert.equal(pickB.length, 3);
assert.deepEqual(
  pickB.map((p) => p.id),
  ['bright-tee', 'baby-onesie', 'amethyst-bracelet']
);
assert.ok(pickB.every((p) => p.availableForSale));

// When no onesie is in stock, Option B falls back to a long sleeve + pendant.
const noOnesieOrBracelet = catalog.filter(
  (p) => p.id !== 'baby-onesie' && p.id !== 'amethyst-bracelet'
);
const pickBAlt = pickHeroProducts(noOnesieOrBracelet, 'b');
assert.deepEqual(
  pickBAlt.map((p) => p.id),
  ['bright-tee', 'long-sleeve', 'labradorite-pendant']
);

// Option D picks 6 varied available items starting with the 3 core distinct types, no duplicates.
const pickD = pickHeroProducts(catalog, 'd');
assert.equal(pickD.length, 6);
assert.equal(new Set(pickD.map((p) => p.id)).size, 6, 'no duplicate products in strip');
assert.ok(pickD.every((p) => p.availableForSale), 'strip excludes sold items');
assert.deepEqual(
  pickD.slice(0, 3).map((p) => p.id),
  ['bright-tee', 'baby-onesie', 'amethyst-bracelet']
);

// Backfill when catalog only has tees: still returns up to 3 distinct tees without crashing.
const onlyTees: HeroProductCandidate[] = [
  makeProduct('tee-1', { tags: ['garment:tee', 'size:s', 'color:rainbow'] }),
  makeProduct('tee-2', { tags: ['garment:tee', 'size:m', 'color:blue'] }),
  makeProduct('tee-3', { tags: ['garment:tee', 'size:xl', 'color:green'] }),
  makeProduct('tee-sold', { tags: ['garment:tee', 'size:l'], availableForSale: false }),
];
const pickBOnlyTees = pickHeroProducts(onlyTees, 'b');
assert.equal(pickBOnlyTees.length, 3);
assert.equal(new Set(pickBOnlyTees.map((p) => p.id)).size, 3);
assert.ok(pickBOnlyTees.every((p) => p.availableForSale));

// Does not mutate input array.
assert.deepEqual(
  catalog.map((p) => p.id),
  snapshot
);

// 5b. Adult tee late in the pool still wins slot 1 for every variant (a, b, c, d),
//     even when onesies and jewelry appear earlier in the list.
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
for (const v of ['a', 'b', 'c', 'd'] as const) {
  const picked = pickHeroProducts(adultTeeLater, v);
  assert.equal(
    picked[0]?.id,
    'tie-dye-tee-adult-small-01',
    `variant ${v} must pick the adult tee for slot 1 when a tee is in the pool`
  );
}

// 5c. Merging targeted pools deduplicates by id while preserving order.
const merged = mergeHeroProductPools([
  [adultTeeLater[2], adultTeeLater[0]],
  [adultTeeLater[0], adultTeeLater[1]],
]);
assert.deepEqual(
  merged.map((p) => p.id),
  ['tie-dye-tee-adult-small-01', 'onesie-first', 'bracelet-second']
);

// 6. Home hero resolution & empty-pool / error fallback (executed behavior, not text grep).
assert.deepEqual(resolveHomeHero('current', catalog), { kind: 'illustrated' });
for (const v of ['a', 'b', 'c', 'd'] as const) {
  assert.deepEqual(
    resolveHomeHero(v, []),
    { kind: 'illustrated' },
    `empty pool must fall back to EnhancedHero for variant ${v}`
  );
  assert.deepEqual(
    resolveHomeHero(v, unusableOnly),
    { kind: 'illustrated' },
    `unusable pool must fall back to EnhancedHero for variant ${v}`
  );
}

const resolvedB = resolveHomeHero('b', catalog);
assert.equal(resolvedB.kind, 'photo');
assert.equal(resolvedB.variant, 'b');
assert.deepEqual(
  resolvedB.products.map((p) => p.id),
  ['bright-tee', 'baby-onesie', 'amethyst-bracelet']
);

async function runAsyncChecks() {
  // Production ignores ?hero=current / ?hero=a and renders Option B with loaded products.
  for (const param of ['current', 'a', 'c', 'd', undefined]) {
    const decision = await loadHomeHero({
      param,
      vercelEnv: 'production',
      loadPool: async () => catalog,
    });
    assert.equal(decision.kind, 'photo', `prod must render photo hero for param ${String(param)}`);
    assert.equal(decision.variant, 'b', `prod must force variant b for param ${String(param)}`);
    assert.equal(decision.products.length, 3);
  }

  // Production with an empty pool falls back to EnhancedHero.
  const prodEmpty = await loadHomeHero({
    param: undefined,
    vercelEnv: 'production',
    loadPool: async () => [],
  });
  assert.deepEqual(prodEmpty, { kind: 'illustrated' });

  // Pool loader error is caught, reported, and falls back to EnhancedHero.
  const errors: unknown[] = [];
  const boom = new Error('storefront unavailable');
  const prodError = await loadHomeHero({
    param: undefined,
    vercelEnv: 'production',
    loadPool: async () => {
      throw boom;
    },
    onError: (err) => errors.push(err),
  });
  assert.deepEqual(prodError, { kind: 'illustrated' });
  assert.deepEqual(errors, [boom]);

  // Preview ?hero=current selects EnhancedHero without hitting the product pool.
  let poolCalls = 0;
  const previewCurrent = await loadHomeHero({
    param: 'current',
    vercelEnv: 'preview',
    loadPool: async () => {
      poolCalls += 1;
      return catalog;
    },
  });
  assert.deepEqual(previewCurrent, { kind: 'illustrated' });
  assert.equal(poolCalls, 0, 'preview ?hero=current must skip product pool fetch');

  // Preview ?hero=a|c|d selects that photo variant; empty pool falls back to EnhancedHero.
  for (const v of ['a', 'c', 'd'] as const) {
    const previewVariant = await loadHomeHero({
      param: v,
      vercelEnv: 'preview',
      loadPool: async () => catalog,
    });
    assert.equal(previewVariant.kind, 'photo');
    assert.equal(previewVariant.variant, v);

    const previewEmpty = await loadHomeHero({
      param: v,
      vercelEnv: 'preview',
      loadPool: async () => [],
    });
    assert.deepEqual(previewEmpty, { kind: 'illustrated' });
  }
}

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
      'PASS — hero-variant prod guard, /hero-options access, type selection, empty/error fallback, About hero, and Terms checks'
    );
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
