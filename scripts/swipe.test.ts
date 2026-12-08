/**
 * Gallery swipe decision (lib/swipe.ts). Run: npm run test:swipe
 */
import assert from 'node:assert/strict';
import { swipeTarget, SWIPE_MIN_PX } from '../lib/swipe';

assert.equal(swipeTarget(-80, 5, 0, 4), 1, 'swipe left = next');
assert.equal(swipeTarget(80, 5, 1, 4), 0, 'swipe right = previous');
assert.equal(swipeTarget(-80, 0, 3, 4), 0, 'next wraps to first');
assert.equal(swipeTarget(80, 0, 0, 4), 3, 'previous wraps to last');
assert.equal(swipeTarget(-(SWIPE_MIN_PX - 1), 0, 0, 4), null, 'short move = tap');
assert.equal(swipeTarget(-60, 120, 0, 4), null, 'mostly vertical = page scroll');
assert.equal(swipeTarget(-80, 0, 0, 1), null, 'single photo: no swipe');
console.log('swipe: 7/7 pass');
