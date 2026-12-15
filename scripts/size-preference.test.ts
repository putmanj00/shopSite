/**
 * Remembered size (fix 5): parse, restore rules, apparel-only scope.
 * Run: npm run test:size-preference
 */
import assert from 'node:assert/strict';
import {
  isApparelCollection,
  parseSizePreference,
  sizeToRestore,
} from '../lib/size-preference';

assert.deepEqual(parseSizePreference(null), []);
assert.deepEqual(parseSizePreference('M, l,,'), ['m', 'l']);

// URL size wins over the remembered one.
assert.equal(sizeToRestore('s', ['m'], ['s', 'm']), null);
// Remembered size restored when the collection stocks it.
assert.equal(sizeToRestore(undefined, ['m'], ['s', 'm']), 'm');
// Sizes the collection doesn't stock are dropped; none left -> leave URL alone.
assert.equal(sizeToRestore(undefined, ['m', '3xl'], ['m']), 'm');
assert.equal(sizeToRestore(undefined, ['3xl'], ['s', 'm']), null);
assert.equal(sizeToRestore(undefined, [], ['s']), null);

// Another filter or search in the URL (e.g. Browse similar -> onesies): leave it alone.
assert.equal(sizeToRestore(undefined, ['m'], ['s', 'm'], true), null);

// Only clothing collections use it; artwork "size" is a print size.
assert.equal(isApparelCollection('tie-dye'), true);
assert.equal(isApparelCollection('artwork'), false);

console.log('size-preference: all assertions passed');
