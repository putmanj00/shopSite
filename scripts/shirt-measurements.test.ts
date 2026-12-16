/**
 * Tee measurements show only on adult tees with a known size tag.
 * Run: npm run test:shirt-measurements
 */
import assert from 'node:assert/strict';
import { TEE_MEASUREMENTS, teeSizeFromTags } from '../lib/shirt-measurements';

assert.equal(teeSizeFromTags(['garment:tee', 'size:m']), 'm');
assert.equal(teeSizeFromTags(['Garment:Tee', 'Size:2XL']), '2xl');
assert.equal(teeSizeFromTags(['garment:onesie', 'size:12m']), null, 'onesies: no chart yet');
assert.equal(teeSizeFromTags(['garment:long-sleeve', 'size:m']), null, 'long sleeves: no chart yet');
assert.equal(teeSizeFromTags(['garment:tee']), null);
assert.equal(TEE_MEASUREMENTS.m.chestWidth, 20, 'G640 M chest per ShirtSpace chart');
console.log('shirt-measurements: all assertions passed');
