import { revalidatePath } from 'next/cache';

/**
 * On-demand cache purge for catalog changes (sold out, restocked, edited).
 *
 * Listing pages and PDPs are ISR-cached (revalidate 60–300 s), and ISR serves
 * the stale copy to the first visitor after the window, so a piece that sold
 * could keep showing "Available" until someone happened to load it twice. The
 * Shopify webhooks call this instead of waiting:
 *
 *   1. revalidatePath on every route that renders availability, so the next
 *      render of any of them reads Shopify again;
 *   2. warm the listings and the affected PDPs. On Vercel a purge marks the
 *      entry stale and the next request regenerates it in the background, so
 *      our own request takes the stale hit instead of a customer.
 *
 * The PDP also overlays live availability after hydration
 * (lib/hooks/use-live-availability.ts), so a PDP is right even if a webhook is
 * missed.
 */

/** Topics the catalog webhook acts on. Anything else is acked and ignored. */
export const CATALOG_TOPICS = [
  'products/create',
  'products/update',
  'products/delete',
  'inventory_levels/update',
] as const;

export function isCatalogTopic(topic: string | null | undefined): boolean {
  return !!topic && (CATALOG_TOPICS as readonly string[]).includes(topic);
}

/** Route patterns that render availability (home, collections, PDPs, sold pages). */
export const AVAILABILITY_ROUTES: ReadonlyArray<[string, 'page' | 'layout' | undefined]> = [
  ['/', undefined],
  ['/collections/[handle]', 'page'],
  ['/products/[handle]', 'page'],
  ['/sold/[[...handle]]', 'page'],
];

export function revalidateCatalog(): void {
  for (const [path, type] of AVAILABILITY_ROUTES) {
    if (type) revalidatePath(path, type);
    else revalidatePath(path);
  }
}

const HANDLE_RE = /^[a-z0-9][a-z0-9-]{0,254}$/i;

/**
 * Paths to request after a purge: home, every collection listing, and the PDP
 * of each product the event names. Invalid or duplicate handles are dropped.
 */
export function warmPaths(collectionHandles: string[], productHandles: string[]): string[] {
  const collections = new Set(['all', ...collectionHandles.filter(h => HANDLE_RE.test(h))]);
  const products = new Set(productHandles.filter(h => HANDLE_RE.test(h)));
  return [
    '/',
    ...[...collections].map(h => `/collections/${h}`),
    '/sold',
    ...[...collections].filter(h => h !== 'all').map(h => `/sold/${h}`),
    ...[...products].map(h => `/products/${h}`),
  ];
}

/** Storefront product ids named by a webhook payload (products/* or orders/create). */
export function productIdsFromPayload(topic: string, payload: unknown): string[] {
  const p = (payload ?? {}) as {
    id?: number | string;
    admin_graphql_api_id?: string;
    line_items?: { product_id?: number | string | null }[];
  };
  const gid = (id: number | string) => `gid://shopify/Product/${id}`;
  if (topic.startsWith('products/')) {
    if (p.admin_graphql_api_id) return [p.admin_graphql_api_id];
    return p.id != null ? [gid(p.id)] : [];
  }
  if (topic === 'orders/create') {
    const ids = (p.line_items ?? [])
      .map(li => li.product_id)
      .filter((id): id is number | string => id != null && id !== '');
    return [...new Set(ids.map(gid))];
  }
  return [];
}

/** Handle carried directly by a products/* payload, if any. */
export function handleFromPayload(payload: unknown): string | null {
  const h = (payload as { handle?: unknown } | null)?.handle;
  return typeof h === 'string' && HANDLE_RE.test(h) ? h : null;
}

/**
 * Request each path once so ISR regenerates it before a customer arrives.
 * Never throws: a failed warm only means the first visitor triggers the render.
 */
export async function warmCache(baseUrl: string, paths: string[]): Promise<void> {
  await Promise.allSettled(
    paths.map(path =>
      fetch(new URL(path, baseUrl), {
        cache: 'no-store',
        headers: { 'user-agent': 'wildenflower-cache-warm' },
        signal: AbortSignal.timeout(15_000),
      }).then(res => res.body?.cancel())
    )
  );
}
