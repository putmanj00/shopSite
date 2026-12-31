import type { ShopifyProduct } from '@/types/shopify';
import { isShowableProduct } from './product-filters';

export interface CollectionStockEntry {
  handle: string;
  products: Array<Pick<ShopifyProduct, 'title' | 'availableForSale' | 'images'>>;
}

export interface NavLinkLike {
  label: string;
  href: string;
}

/** Handles that must never appear as browsable category pages or in the sitemap. */
export const HIDDEN_COLLECTION_HANDLES = new Set(['frontpage']);

/** True when a product counts as available stock for a collection. */
export function isAvailableCollectionProduct(
  product: Pick<ShopifyProduct, 'title' | 'availableForSale' | 'images'>
): boolean {
  return product.availableForSale === true && isShowableProduct(product);
}

/**
 * Return the set of normalized collection handles that currently have at least
 * one available, showable product (excluding hidden handles like `frontpage`).
 */
export function getStockedHandlesFromCollections(
  collections: readonly CollectionStockEntry[]
): Set<string> {
  const stocked = new Set<string>();
  for (const col of collections) {
    const handle = col.handle.toLowerCase().trim();
    if (!handle || HIDDEN_COLLECTION_HANDLES.has(handle)) continue;
    if (col.products.some(isAvailableCollectionProduct)) {
      stocked.add(handle);
    }
  }
  return stocked;
}

/**
 * Filter a list of category items (cards, configs) to only those with stock.
 * When `stockedHandles` is null (e.g. Storefront API unavailable), keep all
 * items as a graceful fallback.
 */
export function filterStockedByHandle<T extends { handle: string }>(
  items: readonly T[],
  stockedHandles: ReadonlySet<string> | null
): T[] {
  if (stockedHandles === null) return [...items];
  return items.filter((item) => stockedHandles.has(item.handle.toLowerCase().trim()));
}

/** Extract the collection handle from `/collections/<handle>`, or null for other paths. */
export function collectionHandleFromHref(href: string): string | null {
  const match = /^\/collections\/([^/?#]+)/i.exec(href.trim());
  return match ? match[1].toLowerCase() : null;
}

/**
 * Filter navigation items so empty collections are hidden from header, mobile
 * drawer, and footer. Non-collection links and `/collections/all` are always kept.
 */
export function filterStockedNavItems<T extends NavLinkLike>(
  items: readonly T[],
  stockedHandles: ReadonlySet<string> | null
): T[] {
  if (stockedHandles === null) return [...items];
  return items.filter((item) => {
    const handle = collectionHandleFromHref(item.href);
    if (!handle || handle === 'all') return true;
    return stockedHandles.has(handle);
  });
}

/**
 * Collection handles eligible for sitemap.xml: must have at least one available
 * product, and excludes `frontpage` and `all` (`/collections/all` is static).
 */
export function filterSitemapCollectionHandles(
  collections: readonly CollectionStockEntry[]
): string[] {
  const stocked = getStockedHandlesFromCollections(collections);
  const out: string[] = [];
  for (const col of collections) {
    const handle = col.handle.toLowerCase().trim();
    if (!handle || handle === 'all' || HIDDEN_COLLECTION_HANDLES.has(handle)) continue;
    if (stocked.has(handle) && !out.includes(handle)) {
      out.push(handle);
    }
  }
  return out;
}
