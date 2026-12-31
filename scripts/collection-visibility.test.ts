/**
 * Empty collection visibility across nav, category cards, filters and sitemap
 * (lib/collection-visibility.ts & lib/category-filters.ts).
 * Run: npm run test:collection-visibility
 */
import assert from 'node:assert/strict';
import {
  filterSitemapCollectionHandles,
  filterStockedByHandle,
  filterStockedNavItems,
  getStockedHandlesFromCollections,
  type CollectionStockEntry,
} from '../lib/collection-visibility';
import { getStockedCategoryConfigs } from '../lib/category-filters';
import { GET_COLLECTIONS_WITH_STOCK_QUERY } from '../lib/shopify-queries';

const img = { edges: [{ node: { url: 'https://cdn.shopify.com/p.jpg', altText: null } }] };
const noImg = { edges: [] };

const collections: CollectionStockEntry[] = [
  {
    handle: 'tie-dye',
    products: [{ title: 'Tie-Dye Tee No. 01', availableForSale: true, images: img }],
  },
  {
    handle: 'jewelry',
    products: [{ title: 'Fire Agate Pendant', availableForSale: true, images: img }],
  },
  {
    handle: 'crystals',
    products: [{ title: 'Amethyst Bead Bracelet', availableForSale: true, images: img }],
  },
  {
    handle: 'leather',
    products: [], // empty
  },
  {
    handle: 'artwork',
    products: [
      { title: 'Sold Drawing', availableForSale: false, images: img }, // unavailable only
      { title: 'No Photo Draft', availableForSale: true, images: noImg }, // imageless only
      { title: 'ring', availableForSale: true, images: img }, // test product only
    ],
  },
  {
    handle: 'frontpage',
    products: [{ title: 'Tie-Dye Tee No. 01', availableForSale: true, images: img }],
  },
];

// 1. Stocked handles exclude empty Leather, empty/unshowable Artwork, and frontpage.
const stocked = getStockedHandlesFromCollections(collections);
assert.deepEqual([...stocked].sort(), ['crystals', 'jewelry', 'tie-dye']);

// 2. Category cards filter hides empty collections; null falls back gracefully.
const cards = [
  { handle: 'tie-dye', title: 'Tie-Dye' },
  { handle: 'leather', title: 'Leather' },
  { handle: 'jewelry', title: 'Jewelry' },
  { handle: 'crystals', title: 'Crystals' },
  { handle: 'artwork', title: 'Artwork' },
];
assert.deepEqual(
  filterStockedByHandle(cards, stocked).map((c) => c.handle),
  ['tie-dye', 'jewelry', 'crystals']
);
assert.equal(filterStockedByHandle(cards, null).length, 5, 'null fallback keeps all categories');

// 3. Nav items filter hides empty collections while preserving /collections/all and non-collection links.
const nav = [
  { label: 'Shop all', href: '/collections/all' },
  { label: 'Tie-Dye', href: '/collections/tie-dye' },
  { label: 'Leather', href: '/collections/leather' },
  { label: 'Jewelry', href: '/collections/jewelry' },
  { label: 'Artwork', href: '/collections/artwork' },
  { label: 'Our Story', href: '/about' },
];
assert.deepEqual(
  filterStockedNavItems(nav, stocked).map((n) => n.href),
  ['/collections/all', '/collections/tie-dye', '/collections/jewelry', '/about']
);

// 4. Category filter configs respect stocked handles.
assert.deepEqual(Object.keys(getStockedCategoryConfigs(stocked)).sort(), ['jewelry', 'tie-dye']);

// 5. Sitemap collection handles omit empty collections, frontpage, and all.
assert.deepEqual(
  filterSitemapCollectionHandles([
    ...collections,
    { handle: 'all', products: [{ title: 'Any', availableForSale: true, images: img }] },
  ]),
  ['tie-dye', 'jewelry', 'crystals']
);

// 6. Storefront stock query filters server-side to available products so sold
//    one-of-a-kind pieces cannot crowd out available stock.
assert.match(
  GET_COLLECTIONS_WITH_STOCK_QUERY,
  /products\([^)]*filters:\s*\[\s*\{\s*available:\s*true\s*\}\s*\][^)]*\)/,
  'GET_COLLECTIONS_WITH_STOCK_QUERY must filter collection products by available: true'
);

console.log('collection-visibility: all assertions passed');
