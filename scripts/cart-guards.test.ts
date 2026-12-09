/**
 * One-of-one cart guard (lib/cart-guards.ts, enforced in lib/cart-store.ts).
 * Run: npm run test:cart-guards
 *
 * The store is the single choke point: every add-to-cart caller (PDP, sticky
 * bar, Quick View, cart cross-sell, wishlist preview, order-history reorder)
 * goes through addToCart / updateCartLine, so a one-of-one can't be added
 * twice even by a caller that forgets the UI check (Codex P2 on #157).
 */
import assert from 'node:assert/strict';
import type { ShopifyCart, ShopifyCartLine } from '../types/shopify';

process.env.NEXT_PUBLIC_ORDERS_OPEN = 'true';

const money = { amount: '120.0', currencyCode: 'USD' };
const line = (id: string, variantId: string, edition: string | null, quantity = 1) =>
  ({
    id,
    quantity,
    merchandise: {
      id: variantId,
      title: 'Default',
      availableForSale: true,
      price: money,
      compareAtPrice: null,
      selectedOptions: [],
      image: null,
      product: {
        id: `p-${variantId}`,
        handle: variantId,
        title: variantId,
        productType: 'Leather',
        vendor: 'Wildenflower',
        metafields: edition ? [{ key: 'edition', value: edition, namespace: 'custom', type: 'single_line_text_field' }, null] : [null],
      },
    },
    cost: { totalAmount: money },
  }) as unknown as ShopifyCartLine;

const cart = (...lines: ShopifyCartLine[]) =>
  ({
    id: 'gid://shopify/Cart/test',
    checkoutUrl: 'https://example.invalid/checkout',
    totalQuantity: lines.length,
    cost: { subtotalAmount: money, totalAmount: money },
    lines: { edges: lines.map((node) => ({ node })) },
  }) as unknown as ShopifyCart;

async function main() {
  const { isOneOfOneLine, oneOfOneAlreadyInCart, exceedsOneOfOne } = await import('../lib/cart-guards');
  const one = line('l1', 'v-one', 'one_of_one');
  const run = line('l2', 'v-run', 'small_run');
  const plain = line('l3', 'v-plain', null);

  // Pure guards.
  assert.equal(isOneOfOneLine(one), true, 'edition one_of_one');
  assert.equal(isOneOfOneLine(line('l4', 'v4', 'One of a kind')), true, 'edition aliases normalise');
  assert.equal(isOneOfOneLine(run), false, 'small run is not one-of-one');
  assert.equal(isOneOfOneLine(plain), false, 'no edition metafield is not one-of-one');
  assert.equal(oneOfOneAlreadyInCart(cart(one, run), 'v-one'), true, 'one-of-one in cart blocks re-add');
  assert.equal(oneOfOneAlreadyInCart(cart(run), 'v-run'), false, 'small run can be re-added');
  assert.equal(oneOfOneAlreadyInCart(null, 'v-one'), false, 'no cart: first add allowed');
  assert.equal(exceedsOneOfOne(one, 2), true, 'one-of-one cannot go to 2');
  assert.equal(exceedsOneOfOne(one, 1), false, 'one-of-one at 1 is fine');
  assert.equal(exceedsOneOfOne(run, 3), false, 'small run can increase');
  const legacy = line('l5', 'v-legacy', 'one_of_one', 3);
  assert.equal(exceedsOneOfOne(legacy, 2), false, 'legacy one-of-one at 3 can decrease to 2');
  assert.equal(exceedsOneOfOne(legacy, 4), true, 'legacy one-of-one at 3 cannot increase');

  // Store choke point: no Shopify request is made (none is configured here, so
  // a request would throw), and the cart opens instead.
  const { useCartStore } = await import('../lib/cart-store');
  useCartStore.setState({ cart: cart(one), isOpen: false });
  await useCartStore.getState().addToCart('v-one', 1);
  assert.equal(useCartStore.getState().isOpen, true, 'second add of a one-of-one opens the cart');
  assert.equal(useCartStore.getState().cart?.lines.edges[0].node.quantity, 1, 'quantity stays 1');
  await useCartStore.getState().updateCartLine('l1', 2);
  assert.equal(useCartStore.getState().cart?.lines.edges[0].node.quantity, 1, 'update to 2 is refused');

  // A decrease is never blocked: it reaches Shopify (none configured here, so
  // the request throws). The guard must not swallow it.
  useCartStore.setState({ cart: cart(legacy) });
  await assert.rejects(
    useCartStore.getState().updateCartLine('l5', 2),
    'legacy one-of-one 3 -> 2 is sent to Shopify, not refused'
  );

  console.log('cart-guards: 16 assertions passed');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
