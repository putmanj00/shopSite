import { isTestProduct } from './product-filters';
import { mixProductsForVariety, productVarietyBucket } from './product-mix';

export interface HeroProductCandidate {
  id: string;
  handle: string;
  title: string;
  availableForSale: boolean;
  productType: string;
  tags: string[];
  images: {
    edges: {
      node: {
        url: string;
        altText: string | null;
      };
    }[];
  };
  priceRange: {
    minVariantPrice: {
      amount: string;
      currencyCode: string;
    };
  };
}

const BRIGHT_COLOR_TAGS = new Set([
  'color:rainbow',
  'color:orange',
  'color:yellow',
  'color:red',
  'color:pink',
  'color:blue',
  'color:green',
]);

const KIDS_SIZE_PATTERN = /^size:(?:0-3m|3-6m|6-9m|12m|18m|24m|[2-5]t|youth-.+)$/;

function normalizedTags(product: Pick<HeroProductCandidate, 'tags'>): string[] {
  return (product.tags ?? []).map((t) => t.toLowerCase().trim());
}

/** True when a product is in stock, has a primary image URL, and is not a test item. */
export function isUsableHeroProduct(product: HeroProductCandidate): boolean {
  if (product.availableForSale !== true) return false;
  if (isTestProduct(product)) return false;
  const firstUrl = product.images?.edges?.[0]?.node?.url;
  return typeof firstUrl === 'string' && firstUrl.trim().length > 0;
}

function isKidsSized(tags: readonly string[]): boolean {
  return tags.some((t) => KIDS_SIZE_PATTERN.test(t));
}

function hasBrightColor(tags: readonly string[]): boolean {
  return tags.some((t) => BRIGHT_COLOR_TAGS.has(t));
}

function isTee(product: HeroProductCandidate): boolean {
  const tags = normalizedTags(product);
  if (tags.includes('garment:tee')) return true;
  if (tags.some((t) => t.startsWith('garment:') || t.startsWith('jewelry-type:'))) return false;
  const text = `${product.productType} ${product.title}`.toLowerCase();
  return /\b(t-?shirt|tee)\b/.test(text) && !/\b(onesie|long[\s-]sleeve)\b/.test(text);
}

function isAdultTee(product: HeroProductCandidate): boolean {
  if (!isTee(product)) return false;
  return !isKidsSized(normalizedTags(product));
}

function isOnesie(product: HeroProductCandidate): boolean {
  const tags = normalizedTags(product);
  if (tags.includes('garment:onesie')) return true;
  const text = `${product.productType} ${product.title}`.toLowerCase();
  return /\bonesie\b/.test(text);
}

function isLongSleeve(product: HeroProductCandidate): boolean {
  const tags = normalizedTags(product);
  if (tags.includes('garment:long-sleeve') || tags.includes('garment:long-sleeve-crop-top')) {
    return true;
  }
  const text = `${product.productType} ${product.title}`.toLowerCase();
  return /\blong[\s-]sleeve\b/.test(text);
}

function isKidsGarment(product: HeroProductCandidate): boolean {
  const tags = normalizedTags(product);
  if (!isKidsSized(tags)) return false;
  return (
    tags.some((t) => t.startsWith('garment:')) ||
    product.productType.toLowerCase().includes('tie-dye')
  );
}

function isBraceletOrPendant(product: HeroProductCandidate): boolean {
  const tags = normalizedTags(product);
  if (tags.includes('jewelry-type:bracelet') || tags.includes('jewelry-type:pendant')) {
    return true;
  }
  const text = `${product.productType} ${product.title}`.toLowerCase();
  return /\b(bracelet|pendant)\b/.test(text);
}

function isAnyJewelry(product: HeroProductCandidate): boolean {
  if (isBraceletOrPendant(product)) return true;
  const tags = normalizedTags(product);
  if (tags.some((t) => t.startsWith('jewelry-type:'))) return true;
  return product.productType.toLowerCase().includes('jewelry');
}

function pickFirstUnused<T extends HeroProductCandidate>(
  pool: readonly T[],
  usedIds: ReadonlySet<string>,
  predicate: (product: T) => boolean
): T | undefined {
  return pool.find((p) => !usedIds.has(p.id) && predicate(p));
}

function pickCoreTrio<T extends HeroProductCandidate>(mixed: readonly T[]): T[] {
  const picked: T[] = [];
  const usedIds = new Set<string>();

  const take = (candidate: T | undefined) => {
    if (!candidate || usedIds.has(candidate.id)) return;
    picked.push(candidate);
    usedIds.add(candidate.id);
  };

  // Slot 1: Tee (prefer bright adult tee, then adult tee, then any tee).
  take(
    pickFirstUnused(mixed, usedIds, (p) => isAdultTee(p) && hasBrightColor(normalizedTags(p))) ??
      pickFirstUnused(mixed, usedIds, isAdultTee) ??
      pickFirstUnused(mixed, usedIds, isTee)
  );

  // Slot 2: Onesie or long sleeve (fallback to any kids-sized garment).
  take(
    pickFirstUnused(mixed, usedIds, isOnesie) ??
      pickFirstUnused(mixed, usedIds, isLongSleeve) ??
      pickFirstUnused(mixed, usedIds, isKidsGarment)
  );

  // Slot 3: Bracelet or pendant (fallback to any jewelry).
  take(
    pickFirstUnused(mixed, usedIds, isBraceletOrPendant) ??
      pickFirstUnused(mixed, usedIds, isAnyJewelry)
  );

  return picked;
}

function backfillDistinct<T extends HeroProductCandidate>(
  picked: T[],
  mixed: readonly T[],
  targetCount: number
): T[] {
  const out = [...picked];
  const usedIds = new Set(out.map((p) => p.id));
  const usedBuckets = new Set(out.map((p) => productVarietyBucket(p)));

  // First pass: prefer product types not yet represented.
  for (const product of mixed) {
    if (out.length >= targetCount) return out;
    if (usedIds.has(product.id)) continue;
    const bucket = productVarietyBucket(product);
    if (usedBuckets.has(bucket)) continue;
    out.push(product);
    usedIds.add(product.id);
    usedBuckets.add(bucket);
  }

  // Second pass: fill remaining slots in mixed variety order (distinct sizes/stones).
  for (const product of mixed) {
    if (out.length >= targetCount) return out;
    if (usedIds.has(product.id)) continue;
    out.push(product);
    usedIds.add(product.id);
  }

  return out;
}

/**
 * Merge multiple product pools (e.g. targeted Storefront tag/type queries)
 * into a single deduplicated list by `id`, preserving first-seen order.
 */
export function mergeHeroProductPools<T extends { id: string }>(
  pools: ReadonlyArray<readonly T[]>
): T[] {
  const seen = new Set<string>();
  const merged: T[] = [];
  for (const pool of pools) {
    for (const product of pool) {
      if (seen.has(product.id)) continue;
      seen.add(product.id);
      merged.push(product);
    }
  }
  return merged;
}

/**
 * Pick up to 3 real in-stock products for the three-photo home hero row
 * (preferring distinct types: tee, onesie/long sleeve, bracelet/pendant).
 *
 * Excludes sold items (`availableForSale !== true`), test products, and items
 * without images. Returns `[]` when no usable products exist so callers can
 * fall back to the illustrated EnhancedHero.
 */
export function pickHeroProducts<T extends HeroProductCandidate>(
  products: readonly T[]
): T[] {
  const usable = products.filter(isUsableHeroProduct);
  if (usable.length === 0) return [];

  const mixed = mixProductsForVariety(usable);
  const trio = pickCoreTrio(mixed);
  return backfillDistinct(trio, mixed, 3);
}

export type HomeHeroDecision<T extends HeroProductCandidate> =
  | { kind: 'photo'; products: T[] }
  | { kind: 'illustrated' };

/**
 * Choose between the three-photo home hero and the illustrated `EnhancedHero`
 * fallback. Returns `{ kind: 'illustrated' }` when no usable in-stock products
 * exist.
 */
export function resolveHomeHero<T extends HeroProductCandidate>(
  pool: readonly T[]
): HomeHeroDecision<T> {
  const products = pickHeroProducts(pool);
  if (products.length === 0) {
    return { kind: 'illustrated' };
  }
  return { kind: 'photo', products };
}

/**
 * Resolve the home hero from a product-pool loader, falling back to
 * `{ kind: 'illustrated' }` when the pool is empty, unusable, or rejects.
 */
export async function loadHomeHero<T extends HeroProductCandidate>({
  loadPool,
  onError,
}: {
  loadPool: () => Promise<readonly T[]>;
  onError?: (error: unknown) => void;
}): Promise<HomeHeroDecision<T>> {
  try {
    const pool = await loadPool();
    return resolveHomeHero(pool);
  } catch (error) {
    onError?.(error);
    return { kind: 'illustrated' };
  }
}
