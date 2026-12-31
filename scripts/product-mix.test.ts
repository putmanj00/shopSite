/**
 * Product mixing for homepage Featured shelf and Shop all default view (lib/product-mix.ts).
 * Run: npm run test:product-mix
 */
import assert from 'node:assert/strict';
import {
  mixProductsForVariety,
  productVarietyBucket,
  type MixableProduct,
} from '../lib/product-mix';

function makeProduct(
  id: string,
  tags: string[],
  productType = 'Tie-Dye',
  availableForSale = true
): MixableProduct {
  return { id, tags, productType, availableForSale };
}

// 1. Catalog starting with 12 adult Small tees + onesies + bracelets + pendants:
//    first row (4 items) spans distinct product kinds, and tees mix sizes instead of repeating S.
const catalog: MixableProduct[] = [
  ...Array.from({ length: 12 }, (_, i) =>
    makeProduct(`tee-s-${i}`, ['garment:tee', 'size:s'])
  ),
  ...Array.from({ length: 5 }, (_, i) =>
    makeProduct(`tee-m-${i}`, ['garment:tee', 'size:m'])
  ),
  ...Array.from({ length: 5 }, (_, i) =>
    makeProduct(`tee-xl-${i}`, ['garment:tee', 'size:xl'])
  ),
  ...Array.from({ length: 6 }, (_, i) =>
    makeProduct(`onesie-${i}`, ['garment:onesie', i < 3 ? 'size:0-3m' : 'size:12m'])
  ),
  ...Array.from({ length: 4 }, (_, i) =>
    makeProduct(`bracelet-${i}`, ['jewelry-type:bracelet', `stone:stone-${i}`], 'Jewelry')
  ),
  ...Array.from({ length: 3 }, (_, i) =>
    makeProduct(`pendant-${i}`, ['jewelry-type:pendant', `stone:gem-${i}`], 'Jewelry')
  ),
];

const homeShelf = mixProductsForVariety(catalog, { limit: 8 });
assert.equal(homeShelf.length, 8);
const firstRowBuckets = new Set(homeShelf.slice(0, 4).map(productVarietyBucket));
assert.equal(
  firstRowBuckets.size,
  4,
  `first row should span 4 distinct product kinds, got ${[...firstRowBuckets].join(', ')}`
);

// Tees appearing on the shelf should not all be size:s.
const teesOnShelf = homeShelf.filter((p) => p.tags.includes('garment:tee'));
assert.ok(teesOnShelf.length >= 2);
const teeSizes = new Set(teesOnShelf.map((p) => p.tags.find((t) => t.startsWith('size:'))));
assert.ok(teeSizes.size >= 2, 'tees in mixed shelf should vary across sizes');

// 2. Single garment type with many sizes still mixes sizes on page 1.
const onlyTees = [
  ...Array.from({ length: 12 }, (_, i) => makeProduct(`s-${i}`, ['garment:tee', 'size:s'])),
  ...Array.from({ length: 6 }, (_, i) => makeProduct(`m-${i}`, ['garment:tee', 'size:m'])),
  ...Array.from({ length: 6 }, (_, i) => makeProduct(`l-${i}`, ['garment:tee', 'size:l'])),
  ...Array.from({ length: 6 }, (_, i) => makeProduct(`xl-${i}`, ['garment:tee', 'size:xl'])),
];
const mixedTees = mixProductsForVariety(onlyTees, { limit: 12 });
const first4Sizes = new Set(mixedTees.slice(0, 4).map((p) => p.tags.find((t) => t.startsWith('size:'))));
assert.equal(first4Sizes.size, 4, 'first 4 tees should span 4 distinct sizes');

// 3. Sold items are excluded by default (home shelf), and kept at the tail when
//    includeUnavailableTail is true (Shop all pagination keeps sold-out small runs).
const withSold: MixableProduct[] = [
  makeProduct('sold-1', ['garment:tee', 'size:s'], 'Tie-Dye', false),
  makeProduct('avail-1', ['garment:tee', 'size:m'], 'Tie-Dye', true),
  makeProduct('sold-2', ['jewelry-type:bracelet'], 'Jewelry', false),
  makeProduct('avail-2', ['jewelry-type:bracelet'], 'Jewelry', true),
];

const homeOnlyAvail = mixProductsForVariety(withSold, { limit: 8 });
assert.deepEqual(
  homeOnlyAvail.map((p) => p.id),
  ['avail-1', 'avail-2'],
  'home shelf excludes unavailable products'
);

const shopAllMixed = mixProductsForVariety(withSold, { includeUnavailableTail: true });
assert.deepEqual(
  shopAllMixed.map((p) => p.id),
  ['avail-1', 'avail-2', 'sold-1', 'sold-2'],
  'Shop all puts available mix first and keeps unavailable tail without drops/duplicates'
);

// 4. Full permutation check: no duplicates, no dropped items.
const full = mixProductsForVariety(catalog, { includeUnavailableTail: true });
assert.equal(full.length, catalog.length);
assert.equal(new Set(full.map((p) => p.id)).size, catalog.length);

// 5. Empty input.
assert.deepEqual(mixProductsForVariety([]), []);

console.log('product-mix: all assertions passed');
