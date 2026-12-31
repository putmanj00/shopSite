import type { ShopifyProduct } from '@/types/shopify';

export type MixableProduct = Pick<
  ShopifyProduct,
  'id' | 'availableForSale' | 'productType' | 'tags'
>;

export interface MixOptions {
  /** Maximum number of items to return (omit to return all items in mixed order). */
  limit?: number;
  /**
   * When true, unavailable products (e.g. sold-out small runs on Shop all) are
   * kept after the interleaved available products instead of dropped.
   * Default false (home shelf excludes sold items).
   */
  includeUnavailableTail?: boolean;
}

/**
 * Primary variety bucket for a product: garment type, jewelry type, leather
 * type, art medium, or normalized productType. Keeps distinct product kinds
 * alternating across the first row and shelf.
 */
export function productVarietyBucket(product: Pick<MixableProduct, 'tags' | 'productType'>): string {
  const lower = (product.tags ?? []).map((t) => t.toLowerCase().trim());

  const garment = lower.find((t) => t.startsWith('garment:'));
  if (garment) return garment;

  const jewelry = lower.find((t) => t.startsWith('jewelry-type:'));
  if (jewelry) return jewelry;

  const leather = lower.find((t) => t.startsWith('product-type:'));
  if (leather) return leather;

  const medium = lower.find((t) => t.startsWith('medium:'));
  if (medium) return medium;

  const type = product.productType?.toLowerCase().trim();
  return type ? `type:${type}` : 'type:other';
}

/**
 * Secondary variety key inside a primary bucket (e.g. size for tees/onesies,
 * stone for bracelets/pendants) so one garment type still mixes across sizes.
 */
export function productVarietySubKey(product: Pick<MixableProduct, 'id' | 'tags'>): string {
  const lower = (product.tags ?? []).map((t) => t.toLowerCase().trim());

  const size = lower.find((t) => t.startsWith('size:'));
  if (size) return size;

  const stone = lower.find((t) => t.startsWith('stone:'));
  if (stone) return stone;

  const design = lower.find((t) => t.startsWith('design:'));
  if (design) return design;

  return product.id;
}

function roundRobin<T>(buckets: T[][]): T[] {
  const out: T[] = [];
  let round = 0;
  let remaining = true;

  while (remaining) {
    remaining = false;
    for (const bucket of buckets) {
      if (round < bucket.length) {
        out.push(bucket[round]);
        remaining = true;
      }
    }
    round += 1;
  }

  return out;
}

function interleaveByKey<T>(items: readonly T[], keyOf: (item: T) => string): T[] {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    const list = map.get(key);
    if (list) list.push(item);
    else map.set(key, [item]);
  }
  return roundRobin(Array.from(map.values()));
}

/**
 * Interleave available products across garment type / jewelry / category AND
 * across sizes / stones within each type so the first row and first page show
 * variety instead of identical sizes or garments.
 *
 * Pure, deterministic permutation (no duplicates, no randomness).
 */
export function mixProductsForVariety<T extends MixableProduct>(
  products: readonly T[],
  options: MixOptions = {}
): T[] {
  const { limit, includeUnavailableTail = false } = options;

  const available: T[] = [];
  const unavailable: T[] = [];
  for (const p of products) {
    if (p.availableForSale) available.push(p);
    else unavailable.push(p);
  }

  // Group available items by primary bucket, then interleave each bucket by its
  // secondary key (size/stone) before round-robining across primary buckets.
  const primaryMap = new Map<string, T[]>();
  for (const product of available) {
    const key = productVarietyBucket(product);
    const list = primaryMap.get(key);
    if (list) list.push(product);
    else primaryMap.set(key, [product]);
  }

  const mixedPrimaryBuckets = Array.from(primaryMap.values()).map((bucket) =>
    interleaveByKey(bucket, productVarietySubKey)
  );
  const mixedAvailable = roundRobin(mixedPrimaryBuckets);

  const combined = includeUnavailableTail
    ? [...mixedAvailable, ...unavailable]
    : mixedAvailable;

  return limit === undefined ? combined : combined.slice(0, Math.max(0, limit));
}
