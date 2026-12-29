import { verifyShopifyWebhook, isWebhookConfigured } from '@/lib/shopify-webhook';
import { isCatalogTopic } from '@/lib/catalog-revalidate';

/**
 * Request contract of /api/webhooks/catalog-update, with the side effects
 * injected so scripts/sold-out.test.tsx can drive it without a Next runtime:
 * `refresh` purges and returns the warm-up, `schedule` runs it after the
 * response (next/server after() in the route).
 */
export interface CatalogWebhookDeps {
  refresh: (topic: string, payload: unknown, origin: string) => () => Promise<void>;
  schedule: (task: () => Promise<void>) => void;
}

export async function handleCatalogWebhook(
  request: Request,
  deps: CatalogWebhookDeps
): Promise<Response> {
  const rawBody = await request.text();
  const hmacHeader = request.headers.get('x-shopify-hmac-sha256');
  const topic = request.headers.get('x-shopify-topic');

  if (!isWebhookConfigured()) {
    console.error('[webhook catalog-update] SHOPIFY_WEBHOOK_SECRET not set — rejecting.');
    return Response.json({ error: 'Webhook not configured' }, { status: 500 });
  }
  if (!verifyShopifyWebhook(rawBody, hmacHeader)) {
    console.warn('[webhook catalog-update] Invalid HMAC signature — rejecting.');
    return Response.json({ error: 'Invalid signature' }, { status: 401 });
  }
  if (!topic || !isCatalogTopic(topic)) {
    return Response.json({ received: true, skipped: 'topic' });
  }

  let payload: unknown = null;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    // Still purge: the event itself says the catalog changed.
  }

  deps.schedule(deps.refresh(topic, payload, new URL(request.url).origin));
  return Response.json({ received: true, revalidated: true });
}
