/**
 * Lightbox slide sources (lib/lightbox-slides.ts). Run: npm run test:lightbox
 */
import assert from 'node:assert/strict';
import { lightboxSlides, sizedUrl } from '../lib/lightbox-slides';

const SHOP = 'https://cdn.shopify.com/s/files/1/0/files/01.jpg?v=123';

assert.equal(
  sizedUrl(SHOP, 1200),
  'https://cdn.shopify.com/s/files/1/0/files/01.jpg?v=123&width=1200',
  'shopify url keeps v= and adds width'
);
assert.equal(sizedUrl('https://images.unsplash.com/x?w=1', 800), 'https://images.unsplash.com/x?w=1', 'non-shopify unchanged');
assert.equal(sizedUrl('not a url', 800), 'not a url', 'bad url unchanged');

const [big] = lightboxSlides([{ url: SHOP, altText: null, width: 2000, height: 2500 }], 'Tee');
assert.equal(big.alt, 'Tee', 'falls back to product title');
assert.deepEqual(big.srcSet.map((s) => s.width), [828, 1200, 1600, 2000], 'stops at source width');
assert.equal(big.srcSet.at(-1)?.src, SHOP, 'largest is the untouched original');
assert.equal(big.srcSet[0].height, 1035, 'keeps 4:5 aspect');

const [small] = lightboxSlides([{ url: SHOP, altText: 'Close-up', width: 700, height: 700 }], 'Tee');
assert.deepEqual(small.srcSet.map((s) => s.width), [700], 'never upscales');
assert.equal(small.alt, 'Close-up', 'uses alt text');

const [unknown] = lightboxSlides([{ url: SHOP, altText: null, width: 0, height: 0 }], 'Tee');
assert.equal(unknown.srcSet.length, 0, 'no dimensions: plain src');
console.log('lightbox-slides: 10/10 pass');
