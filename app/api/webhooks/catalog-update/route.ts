import { NextRequest, NextResponse, after } from 'next/server';
import { verifyShopifyWebhook, isWebhookConfigured } from '@/lib/shopify-webhook';
import { isCatalogTopic } from '@/lib/catalog-revalidate';
import { refreshCatalogCache } from '@/lib/catalog-refresh';

// HMAC verification and raw-body reading require the Node.js runtime.
export const runtime = 'nodejs';

/**
 * Shopify catalog webhooks: products/create, products/update, products/delete
 * and inventory_levels/update. Each purges the cached listings and PDPs so a
 * sold-out piece shows "Found a home" right away instead of after the ISR
 * window (lib/catalog-revalidate.ts).
 *
 * Register in Shopify admin (Settings → Notifications → Webhooks), JSON, same
 * signing secret as orders-create (docs/step5-go-live-checklist.md §3c).
 * Purging is idempotent, so there is no dedup; a retry just purges again.
 */
export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const hmacHeader = request.headers.get('x-shopify-hmac-sha256');
  const topic = request.headers.get('x-shopify-topic');

  if (!isWebhookConfigured()) {
    console.error('[webhook catalog-update] SHOPIFY_WEBHOOK_SECRET not set — rejecting.');
    return NextResponse.json({ error: 'Webhook not configured' }, { status: 500 });
  }
  if (!verifyShopifyWebhook(rawBody, hmacHeader)) {
    console.warn('[webhook catalog-update] Invalid HMAC signature — rejecting.');
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }
  if (!isCatalogTopic(topic)) {
    return NextResponse.json({ received: true, skipped: 'topic' });
  }

  let payload: unknown = null;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    // Still purge: the event itself says the catalog changed.
  }

  const warm = refreshCatalogCache(topic!, payload, request.nextUrl.origin);
  after(warm);
  return NextResponse.json({ received: true, revalidated: true });
}
