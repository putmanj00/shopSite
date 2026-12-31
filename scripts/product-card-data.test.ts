/**
 * Card/grid payload trimming (lib/product-card-data.ts): strips heavy PDP-only
 * fields before serializing /collections/all to the client while keeping
 * everything ProductCard, CollectionContent, QuickView and Wishlist read.
 * Run: npm run test:product-card-data
 */
import assert from 'node:assert/strict';
import type { ShopifyCollection, ShopifyProduct } from '../types/shopify';
import { trimCollectionForGrid, trimProductForCard } from '../lib/product-card-data';

const money = { amount: '35.0', currencyCode: 'USD' };

const heavyProduct: ShopifyProduct = {
  id: 'gid://shopify/Product/1',
  handle: 'sunset-tee',
  title: 'Sunset Tee',
  description: 'Hand-dyed tee.',
  descriptionHtml: '<p>Hand-dyed tee with lots of HTML.</p>',
  availableForSale: true,
  priceRange: { minVariantPrice: money, maxVariantPrice: money },
  compareAtPriceRange: { minVariantPrice: { amount: '0.0', currencyCode: 'USD' }, maxVariantPrice: money },
  images: {
    edges: [
      { node: { url: 'https://cdn.shopify.com/1.jpg', altText: 'Front', width: 2000, height: 2500 } },
      { node: { url: 'https://cdn.shopify.com/2.jpg', altText: 'Back', width: 2000, height: 2500 } },
    ],
  },
  variants: {
    edges: [
      {
        node: {
          id: 'gid://shopify/ProductVariant/1',
          title: 'Default Title',
          availableForSale: true,
          price: money,
          compareAtPrice: null,
          selectedOptions: [{ name: 'Title', value: 'Default Title' }],
          image: { url: 'https://cdn.shopify.com/1.jpg', altText: 'Front', width: 2000, height: 2500 },
        },
      },
    ],
  },
  tags: ['garment:tee', 'size:m'],
  productType: 'Tie-Dye',
  vendor: 'Wildenflower',
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-30T00:00:00Z',
  metafields: [
    null,
    { key: 'entry_no', namespace: 'custom', value: '42', type: 'single_line_text_field' },
    { key: 'technique', namespace: 'custom', value: 'Hand-dyed', type: 'single_line_text_field' },
    { key: 'edition', namespace: 'custom', value: 'one_of_one', type: 'single_line_text_field' },
    { key: 'maker', namespace: 'custom', value: 'Karen', type: 'single_line_text_field' },
  ],
};

const slim = trimProductForCard(heavyProduct);
assert.equal('descriptionHtml' in slim, false, 'drops descriptionHtml');
assert.equal('updatedAt' in slim, false, 'drops updatedAt');
assert.equal('maxVariantPrice' in slim.priceRange, false, 'drops maxVariantPrice');
assert.equal(slim.images.edges.length, 1, 'keeps only first card image');
assert.equal('width' in slim.images.edges[0].node, false, 'drops image width/height');
assert.equal('image' in slim.variants.edges[0].node, false, 'drops variant image');
assert.deepEqual(slim.variants.edges[0].node.selectedOptions, [], 'single-variant drops default selectedOptions');
assert.deepEqual(
  slim.metafields,
  [
    { key: 'technique', value: 'Hand-dyed' },
    { key: 'edition', value: 'one_of_one' },
    { key: 'maker', value: 'Karen' },
  ],
  'keeps only technique, edition and maker metafields without nulls'
);

// Multi-variant product preserves selectedOptions for Quick View VariantSelector.
const multiVariant: ShopifyProduct = {
  ...heavyProduct,
  variants: {
    edges: [
      { ...heavyProduct.variants.edges[0], node: { ...heavyProduct.variants.edges[0].node, id: 'v1', selectedOptions: [{ name: 'Size', value: 'S' }] } },
      { ...heavyProduct.variants.edges[0], node: { ...heavyProduct.variants.edges[0].node, id: 'v2', selectedOptions: [{ name: 'Size', value: 'M' }] } },
    ],
  },
};
const slimMulti = trimProductForCard(multiVariant);
assert.deepEqual(slimMulti.variants.edges[1].node.selectedOptions, [{ name: 'Size', value: 'M' }]);

// Collection wrapper drops descriptionHtml and image.
const col: ShopifyCollection = {
  id: 'all-products',
  handle: 'all',
  title: 'Shop all',
  description: 'Everything in the shop',
  descriptionHtml: '<p>Everything</p>',
  image: { url: 'https://cdn.shopify.com/col.jpg', altText: null, width: 1000, height: 1000 },
  products: { edges: [{ node: heavyProduct }], pageInfo: { hasNextPage: false, hasPreviousPage: false } },
};
const slimCol = trimCollectionForGrid(col);
assert.equal('descriptionHtml' in slimCol, false);
assert.equal(slimCol.image, null);
assert.equal(slimCol.products.edges[0].node.images.edges.length, 1);

console.log('product-card-data: all assertions passed');
