/**
 * Tee measurements show only on adult tees with a known size tag.
 * Run: npm run test:shirt-measurements
 */
import assert from 'node:assert/strict';
import { TEE_MEASUREMENTS, hasKidsSize, teeSizeFromTags } from '../lib/shirt-measurements';
import { APPAREL_SIZE_ORDER } from '../lib/category-filters';

assert.equal(teeSizeFromTags(['garment:tee', 'size:m']), 'm');
assert.equal(teeSizeFromTags(['Garment:Tee', 'Size:2XL']), '2xl');
assert.equal(teeSizeFromTags(['garment:onesie', 'size:12m']), null, 'onesies: no chart yet');
assert.equal(teeSizeFromTags(['garment:long-sleeve', 'size:m']), null, 'long sleeves: no chart yet');
assert.equal(teeSizeFromTags(['garment:tee']), null);
assert.equal(teeSizeFromTags(['garment:tee', 'size:youth-m']), null, 'youth tees: adult chart must not show');
assert.equal(teeSizeFromTags(['garment:tee', 'size:youth-s']), null, 'youth S is not adult S');
assert.equal(teeSizeFromTags(['garment:tee', 'size:3t']), null, 'toddler tees: adult chart must not show');
assert.equal(TEE_MEASUREMENTS.m.chestWidth, 20, 'G640 M chest per ShirtSpace chart');
// PDP size guide (adult chart) is hidden on every kids' size and kept on every adult one.
const adult = new Set(['xs', 's', 'm', 'l', 'xl', '1x', '2xl', '3xl']);
for (const size of APPAREL_SIZE_ORDER) {
  assert.equal(hasKidsSize(['garment:tee', `size:${size}`]), !adult.has(size), `size:${size}`);
}
assert.equal(hasKidsSize(['design:spiral', 'color:pink']), false, 'no size tag: guide stays');
console.log('shirt-measurements: all assertions passed');
