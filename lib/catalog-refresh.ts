import {
  revalidateCatalog,
  warmPaths,
  warmCache,
  productIdsFromPayload,
  handleFromPayload,
} from '@/lib/catalog-revalidate';
import { getAllCollectionsHandles, getProductHandlesByIds } from '@/lib/shopify-helpers';

/**
 * Purge now; return the warm-up to run after the response (next/server after()).
 * Kept apart from lib/catalog-revalidate.ts so that file's pure helpers stay
 * testable without the Shopify client.
 */
export function refreshCatalogCache(
  topic: string,
  payload: unknown,
  origin: string
): () => Promise<void> {
  revalidateCatalog();
  return async () => {
    try {
      const direct = handleFromPayload(payload);
      const [collections, products] = await Promise.all([
        getAllCollectionsHandles().catch(() => [] as string[]),
        direct
          ? Promise.resolve([direct])
          : getProductHandlesByIds(productIdsFromPayload(topic, payload)).catch(
              () => [] as string[]
            ),
      ]);
      await warmCache(origin, warmPaths(collections, products));
    } catch (error) {
      console.warn(`[catalog-refresh] warm after ${topic} failed:`, error);
    }
  };
}
