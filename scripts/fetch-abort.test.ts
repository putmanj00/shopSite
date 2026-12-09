/**
 * Navigation-abort classification (lib/fetch-abort.ts). Run: npm run test:fetch-abort
 *
 * WebKit rejects fetches cancelled by leaving the page with
 * `TypeError: Load failed`; the auth check logged that as an error, which
 * failed WebKit e2e console guards. Only aborts are ignored, never real
 * failures while the page stays.
 */
import assert from 'node:assert/strict';
import { isNavigationAbort, unloadSignal } from '../lib/fetch-abort';

assert.equal(isNavigationAbort(new DOMException('aborted', 'AbortError')), true, 'AbortError is a navigation abort');
assert.equal(isNavigationAbort({ name: 'AbortError' }), true, 'AbortError-shaped (polyfills) counts');
assert.equal(isNavigationAbort(new TypeError('Load failed'), true), true, 'WebKit Load failed while unloading');
assert.equal(isNavigationAbort(new TypeError('Load failed'), false), false, 'network failure while staying is a real error');
assert.equal(isNavigationAbort(new Error('HTTP 500'), true), false, 'non-network errors are never swallowed');
assert.equal(isNavigationAbort(null), false, 'null is not an abort');
assert.equal(unloadSignal(), undefined, 'no signal on the server');
console.log('fetch-abort: 7 assertions passed');
