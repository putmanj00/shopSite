import { indexNowKey } from '@/lib/indexnow';

// Serves the IndexNow key so Bing can confirm URL submissions are ours.
export function GET() {
  const key = indexNowKey();
  if (!key) return new Response('Not found', { status: 404 });
  return new Response(key, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
