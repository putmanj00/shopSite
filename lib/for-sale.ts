import type { ShopifyProduct } from '@/types/shopify';

export interface ProductPage {
  products: ShopifyProduct[];
  hasNextPage: boolean;
  endCursor?: string | null;
}

/**
 * Page through a product listing until `want` products pass `keep`, or the
 * listing (or `maxPages`) runs out. Best sellers in a one-of-a-kind shop are
 * mostly sold pieces, so one fixed-size fetch can come back with nothing for
 * sale even when the shop has plenty.
 */
export async function collectProducts(
  fetchPage: (after: string | undefined) => Promise<ProductPage>,
  keep: (p: ShopifyProduct) => boolean,
  want: number,
  maxPages = 8
): Promise<ShopifyProduct[]> {
  const out: ShopifyProduct[] = [];
  let after: string | undefined;
  for (let i = 0; i < maxPages && out.length < want; i++) {
    const page = await fetchPage(after);
    for (const p of page.products) {
      if (keep(p)) out.push(p);
      if (out.length >= want) break;
    }
    if (!page.hasNextPage || !page.endCursor) break;
    after = page.endCursor;
  }
  return out;
}
