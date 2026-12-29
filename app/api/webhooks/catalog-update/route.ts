import { after, type NextRequest } from 'next/server';
import { handleCatalogWebhook } from '@/lib/catalog-webhook';
import { refreshCatalogCache } from '@/lib/catalog-refresh';

// HMAC verification and raw-body reading require the Node.js runtime.
export const runtime = 'nodejs';

/**
 * Shopify catalog webhooks: products/create, products/update, products/delete
 * and inventory_levels/update. Each purges the cached listings and PDPs so a
 * sold-out piece shows "Found a home" right away instead of after the ISR
 * window (lib/catalog-revalidate.ts). Contract: lib/catalog-webhook.ts.
 *
 * Register in Shopify admin (Settings → Notifications → Webhooks), JSON, same
 * signing secret as orders-create (docs/step5-go-live-checklist.md §3c).
 * Purging is idempotent, so there is no dedup; a retry just purges again.
 */
export async function POST(request: NextRequest) {
  return handleCatalogWebhook(request, { refresh: refreshCatalogCache, schedule: after });
}
