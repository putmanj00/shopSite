import type { ShopifyProduct } from '@/types/shopify';
import { parseEntry, isOneOfOne } from '@/lib/product-entry';

// PRDS-01: Vendor display normalization
// Maps known incorrect Shopify vendor values to correct brand display names.
const VENDOR_OVERRIDES: Record<string, string> = {
  'My Store': 'Wildenflower',
  'Artisan Collective': 'Wildenflower',
};

export function normalizeVendor(vendor: string): string {
  return VENDOR_OVERRIDES[vendor] ?? vendor;
}

// PRDS-02: Test product detection
// Exact title match (case-insensitive) for known placeholder/test products.
// To add robustness: tag test products in Shopify admin with 'test-product'
// and extend this filter to also check product.tags.includes('test-product').
const TEST_PRODUCT_TITLES = new Set(['ring', 'generic tiedye']);

export function isTestProduct(product: Pick<ShopifyProduct, 'title'>): boolean {
  return TEST_PRODUCT_TITLES.has(product.title.toLowerCase().trim());
}

// PRDS-03: Image presence guard
// product-card uses images.edges[0] as the featured image — there is no separate
// featuredImage field in the current PRODUCT_FRAGMENT.
export function hasProductImage(product: Pick<ShopifyProduct, 'images'>): boolean {
  return product.images.edges.length > 0;
}

// Combined guard: apply this single filter to hide test and imageless products
// from all product grids.
export function isShowableProduct(product: Pick<ShopifyProduct, 'title' | 'images'>): boolean {
  return !isTestProduct(product) && hasProductImage(product);
}

/**
 * Sold one-of-a-kind pieces (edition one_of_one, availableForSale false) leave
 * the shop grids, home picks, related pieces and search; they live on /sold,
 * and each one keeps its own product page. Small-run and unmarked products
 * that sell out stay where they are, labelled "Sold out" with their price,
 * because they can come back. Decision: James, 2026-12-29 (option C, one-of-a-
 * kind only; SecondBrain/AI/audits/wildenflower-sold-pieces-2026-12-29/).
 */
export function isForSale(product: Pick<ShopifyProduct, 'availableForSale'>): boolean {
  return product.availableForSale === true;
}

/** A one-of-a-kind piece that has sold: shown on /sold, not in the shop. */
export function isSoldOneOfOne(
  product: Pick<ShopifyProduct, 'availableForSale' | 'metafields'>
): boolean {
  return !isForSale(product) && isOneOfOne(parseEntry(product as ShopifyProduct));
}

/** Belongs in the shop grids: everything except sold one-of-a-kind pieces. */
export function isListedInShop(
  product: Pick<ShopifyProduct, 'availableForSale' | 'metafields'>
): boolean {
  return !isSoldOneOfOne(product);
}

/** Split a product list into shop grid and /sold, order kept. */
export function splitBySale<T extends Pick<ShopifyProduct, 'availableForSale' | 'metafields'>>(
  products: T[]
): { shop: T[]; sold: T[] } {
  const shop: T[] = [];
  const sold: T[] = [];
  for (const p of products) (isSoldOneOfOne(p) ? sold : shop).push(p);
  return { shop, sold };
}
