/**
 * Guard: shopping routes have their own on-brand loading states, and the error
 * boundary is in the journal's register with a way back. Before this, product
 * and collection navigation fell back to app/loading.tsx (homepage shape,
 * near-black zinc hero) and errors showed a generic red/gray alert.
 * Run: npm run test:route-states
 *
 * simple: source scan, because PDPs are SSG and prefetched, so a loading.tsx
 * rarely paints long enough for e2e to see it; upgrade to an e2e with a
 * throttled uncached route if one becomes reliable in CI.
 */
import { readFileSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';

const OFF_BRAND = /\b(?:bg|text|border)-(?:zinc|gray|slate|neutral|red|primary)-\d{2,3}\b/;

const loaders = ['app/products/[handle]/loading.tsx', 'app/collections/[handle]/loading.tsx'];
for (const file of loaders) {
  assert.ok(existsSync(file), `${file} exists (else the route falls back to app/loading.tsx)`);
  const src = readFileSync(file, 'utf8');
  assert.match(src, /role="status"/, `${file} announces loading once via role="status"`);
  assert.match(src, /aria-hidden="true"/, `${file} hides placeholder shapes from screen readers`);
  assert.match(src, /motion-reduce:animate-none/, `${file} respects reduced motion`);
  assert.doesNotMatch(src, OFF_BRAND, `${file} uses brand tones only`);
}

const skeleton = readFileSync('components/product-card-skeleton.tsx', 'utf8');
assert.match(skeleton, /aspect-\[4\/5\]/, 'card skeleton matches the 4:5 product plate');
assert.doesNotMatch(skeleton, OFF_BRAND, 'card skeleton uses brand tones only');

const error = readFileSync('app/error.tsx', 'utf8');
assert.doesNotMatch(error, OFF_BRAND, 'error page uses brand tones only');
assert.match(error, /onClick=\{reset\}/, 'error page offers a retry');
assert.match(error, /href="\/collections\/all"/, 'error page offers a way back to the shop');
assert.match(error, /Sentry\.captureException/, 'error page still reports to Sentry');

console.log('route-states: 16 assertions passed');
