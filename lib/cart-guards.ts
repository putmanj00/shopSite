import type { ShopifyCart, ShopifyCartLine } from '@/types/shopify';
import { editionFromMetafields } from '@/lib/product-entry';

// One-of-one pieces exist once. These guards are enforced in lib/cart-store
// (addToCart / updateCartLine), the single choke point every caller goes
// through: PDP, sticky bar, Quick View, cart cross-sell, wishlist preview,
// order-history reorder. Components only mirror them for UI state.

/** Is this cart line a one-of-one piece (custom.edition metafield)? */
export function isOneOfOneLine(line: ShopifyCartLine): boolean {
  return editionFromMetafields(line.merchandise.product.metafields) === 'one_of_one';
}

/** The cart already holds this variant as a one-of-one: adding again must not add. */
export function oneOfOneAlreadyInCart(cart: ShopifyCart | null, variantId: string): boolean {
  return !!cart?.lines.edges.some(
    ({ node }) => node.merchandise.id === variantId && isOneOfOneLine(node)
  );
}

/**
 * Would this update raise a one-of-one line above 1? Only increases are
 * blocked: a line already above 1 (e.g. persisted before this guard) can
 * always come back down.
 */
export function exceedsOneOfOne(line: ShopifyCartLine, quantity: number): boolean {
  return quantity > 1 && quantity > line.quantity && isOneOfOneLine(line);
}
