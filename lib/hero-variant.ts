import { isTestProduct } from './product-filters';
import { mixProductsForVariety, productVarietyBucket } from './product-mix';

export type HeroVariant = 'current' | 'a' | 'b' | 'c' | 'd';
export type ProductHeroVariant = Exclude<HeroVariant, 'current'>;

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

export interface HeroVariantOptionMeta {
  id: HeroVariant;
  label: string;
  href: string;
  summary: string;
}

export const HERO_VARIANT_OPTIONS: readonly HeroVariantOptionMeta[] = [
  {
    id: 'current',
    label: 'Current hero (now on About)',
    href: '/?hero=current',
    summary:
      'Previous illustrated home hero (botanical mushroom and fern art beside the headline and buttons). Now lives on the About page; also the home fallback if the photo pool is empty.',
  },
  {
    id: 'a',
    label: 'Option A — Single spotlight piece',
    href: '/?hero=a',
    summary:
      'One large photo of an in-stock shirt inside a fern border frame with the Northern Kentucky headline.',
  },
  {
    id: 'b',
    label: 'Option B — Three-photo row (Home default)',
    href: '/',
    summary:
      'Three-photo row (tee, kids piece or long sleeve, jewelry) under a short headline, framed top and bottom by ferns. Home default in all environments.',
  },
  {
    id: 'c',
    label: 'Option C — Split panel',
    href: '/?hero=c',
    summary:
      'Botanical hero illustration shrunk to one side as a framed panel, paired with a real product photo on the other.',
  },
  {
    id: 'd',
    label: 'Option D — Mobile-first swipe strip',
    href: '/?hero=d',
    summary:
      'Compact headline above a horizontal swipe strip of 4 to 6 in-stock pieces with names and prices over a thin fern band.',
  },
] as const;

const VALID_HERO_VARIANTS = new Set<HeroVariant>(['current', 'a', 'b', 'c', 'd']);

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

export type HeroOptionsAccess = 'render' | 'notFound';

/**
 * Preview hero options (`?hero=a|c|d|current`) and `/hero-options` are disabled
 * in Vercel production so the live home page always shows Option B.
 */
export function isHeroPreviewEnabled(vercelEnv: string | undefined): boolean {
  return vercelEnv !== 'production';
}

/**
 * Route access decision for `/hero-options`. Returns `'notFound'` in Vercel
 * production (`VERCEL_ENV === 'production'`) and `'render'` everywhere else.
 */
export function heroOptionsAccess(vercelEnv: string | undefined): HeroOptionsAccess {
  return isHeroPreviewEnabled(vercelEnv) ? 'render' : 'notFound';
}

/**
 * Parse the `?hero=` query parameter. Always returns `'b'` in production
 * (`VERCEL_ENV === 'production'`) or for missing/unknown values. On preview/dev,
 * accepts `'a' | 'b' | 'c' | 'd' | 'current'`.
 */
export function parseHeroVariant(
  param: string | string[] | null | undefined,
  vercelEnv: string | undefined
): HeroVariant {
  if (!isHeroPreviewEnabled(vercelEnv)) {
    return 'b';
  }

  const raw = Array.isArray(param) ? param[0] : param;
  if (typeof raw !== 'string') {
    return 'b';
  }

  const normalized = raw.trim().toLowerCase() as HeroVariant;
  return VALID_HERO_VARIANTS.has(normalized) ? normalized : 'b';
}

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

function pickSpotlightSingle<T extends HeroProductCandidate>(
  mixed: readonly T[]
): T | undefined {
  return (
    mixed.find((p) => isAdultTee(p) && hasBrightColor(normalizedTags(p))) ??
    mixed.find((p) => isAdultTee(p)) ??
    mixed.find((p) => isTee(p) && hasBrightColor(normalizedTags(p))) ??
    mixed.find((p) => isTee(p)) ??
    mixed[0]
  );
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
 * Pick real in-stock products for the requested hero photo variant.
 *
 * - Excludes sold items (`availableForSale !== true`), test products, and items without images.
 * - `a` and `c`: 1 spotlight product (prefers a bright adult tee).
 * - `b`: up to 3 products preferring distinct types: tee, onesie/long sleeve, bracelet/pendant.
 * - `d`: up to 6 products starting with the same 3 distinct types, then varied remaining stock.
 *
 * Returns `[]` when no usable products exist so callers can fall back to the current hero.
 */
export function pickHeroProducts<T extends HeroProductCandidate>(
  products: readonly T[],
  variant: ProductHeroVariant
): T[] {
  const usable = products.filter(isUsableHeroProduct);
  if (usable.length === 0) return [];

  const mixed = mixProductsForVariety(usable);

  if (variant === 'a' || variant === 'c') {
    const single = pickSpotlightSingle(mixed);
    return single ? [single] : [];
  }

  const trio = pickCoreTrio(mixed);
  const targetCount = variant === 'b' ? 3 : 6;
  return backfillDistinct(trio, mixed, targetCount);
}

export type HomeHeroDecision<T extends HeroProductCandidate> =
  | { kind: 'photo'; variant: ProductHeroVariant; products: T[] }
  | { kind: 'illustrated' };

/**
 * Choose between a product-photo hero variant and the illustrated
 * `EnhancedHero` fallback. Returns `{ kind: 'illustrated' }` when
 * `variant === 'current'` or when no usable in-stock products exist.
 */
export function resolveHomeHero<T extends HeroProductCandidate>(
  variant: HeroVariant,
  pool: readonly T[]
): HomeHeroDecision<T> {
  if (variant === 'current') {
    return { kind: 'illustrated' };
  }
  const products = pickHeroProducts(pool, variant);
  if (products.length === 0) {
    return { kind: 'illustrated' };
  }
  return { kind: 'photo', variant, products };
}

/**
 * Resolve the home hero from `?hero=`, `VERCEL_ENV`, and a product-pool loader.
 * Never calls `loadPool` when `variant === 'current'`, and falls back to
 * `{ kind: 'illustrated' }` when the pool is empty, unusable, or rejects.
 */
export async function loadHomeHero<T extends HeroProductCandidate>({
  param,
  vercelEnv,
  loadPool,
  onError,
}: {
  param: string | string[] | null | undefined;
  vercelEnv: string | undefined;
  loadPool: () => Promise<readonly T[]>;
  onError?: (error: unknown) => void;
}): Promise<HomeHeroDecision<T>> {
  const variant = parseHeroVariant(param, vercelEnv);
  if (variant === 'current') {
    return { kind: 'illustrated' };
  }
  try {
    const pool = await loadPool();
    return resolveHomeHero(variant, pool);
  } catch (error) {
    onError?.(error);
    return { kind: 'illustrated' };
  }
}
