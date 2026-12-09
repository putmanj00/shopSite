/**
 * Guard for browse-only mode (lib/orders-open.ts). CI e2e builds with
 * NEXT_PUBLIC_ORDERS_OPEN=true so cart flows stay tested, which means the
 * default *closed* state is never rendered there — this test covers it.
 * Run: npm run test:orders-open
 *
 * simple: static check that every add-to-cart / checkout caller reads
 * ORDERS_OPEN; upgrade to a second e2e build with the flag unset if a gate
 * ever needs behavior beyond hide/disable.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { parseOrdersOpen } from '../lib/orders-open';

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(p) ? [p] : [];
  });
}

// 1. Default is closed: only the exact string 'true' opens ordering.
assert.equal(parseOrdersOpen(undefined), false, 'unset must mean closed');
for (const v of ['', 'false', '0', 'TRUE', 'yes', '1']) assert.equal(parseOrdersOpen(v), false, `"${v}" must mean closed`);
assert.equal(parseOrdersOpen('true'), true);

// 2. The store-level guard covers every caller, even ones added later.
const store = readFileSync('lib/cart-store.ts', 'utf8');
assert.match(store, /addToCart: async[^\n]*\n\s*if \(!ORDERS_OPEN\) throw/, 'cart-store addToCart must refuse while closed');

// 3. Every UI surface that adds to cart or sends to checkout must gate on the flag,
//    so closed mode shows no live buy buttons (and no unhandled rejections).
const callers = [...walk('app'), ...walk('components')].filter((f) => {
  const src = readFileSync(f, 'utf8');
  return /\baddToCart\(|\bcheckoutUrl\b/.test(src);
});
// Floor of known callers (5 since the mobile sticky bar renders
// AddToCartButton instead of calling addToCart itself).
assert.ok(callers.length >= 5, `expected the known callers, found ${callers.length}`);
const ungated = callers.filter((f) => !/\bORDERS_OPEN\b/.test(readFileSync(f, 'utf8')));
assert.deepEqual(ungated, [], `add-to-cart/checkout callers without an ORDERS_OPEN gate: ${ungated.join(', ')}`);

// 4. The banner is mounted site-wide.
assert.match(readFileSync('app/layout.tsx', 'utf8'), /<OrdersPausedBanner \/>/, 'layout must render the banner');

console.log(`PASS — closed by default; ${callers.length} cart/checkout callers gated; banner mounted`);
