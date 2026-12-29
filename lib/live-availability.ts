import type { ShopifyProductVariant } from '@/types/shopify';

/**
 * Live sale state for one product, keyed by variant id. Pages are cached
 * (ISR), so the flags baked into a page can be older than Shopify's. The PDP
 * fetches this after hydration and overlays it, and the catalog webhook
 * (lib/catalog-revalidate.ts) purges the cached pages themselves.
 */
export interface ProductAvailability {
  availableForSale: boolean;
  variants: Record<string, boolean>;
}

/**
 * Overlay live flags on the variants baked into the page. A variant the live
 * answer doesn't mention keeps its cached flag, except when Shopify says the
 * whole product is not for sale: then nothing on it can be offered.
 */
export function applyLiveAvailability(
  variants: ShopifyProductVariant[],
  live: ProductAvailability | null
): ShopifyProductVariant[] {
  if (!live) return variants;
  return variants.map(v => {
    const flag = live.variants[v.id];
    const availableForSale = live.availableForSale ? (flag ?? v.availableForSale) : false;
    return availableForSale === v.availableForSale ? v : { ...v, availableForSale };
  });
}
