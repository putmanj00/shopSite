import { SITE_URL } from '@/lib/structured-data';

// IndexNow tells Bing (and the other IndexNow engines) that a URL changed, so
// new one-of-a-kind pieces and sold-out changes show up in Bing -- and so in
// ChatGPT search, which uses Bing as a search provider -- without waiting
// for a recrawl. The key is public by design (it is served at /indexnow.txt).
// Off unless INDEXNOW_KEY is set, and only on the production deployment.

export const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';
export const INDEXNOW_KEY_PATH = '/indexnow.txt';
type Env = Record<string, string | undefined>;
const KEY_RE = /^[A-Za-z0-9-]{8,128}$/;

export function indexNowKey(env: Env = process.env): string | null {
  const key = env.INDEXNOW_KEY?.trim();
  return key && KEY_RE.test(key) ? key : null;
}

export function indexNowEnabled(env: Env = process.env): boolean {
  return indexNowKey(env) !== null && env.VERCEL_ENV === 'production';
}

/** Body for POST /indexnow. Paths are site-relative; at most 10,000 URLs. */
export function buildIndexNowPayload(paths: string[], key: string, siteUrl: string = SITE_URL) {
  const origin = siteUrl.replace(/\/$/, '');
  const urlList = [...new Set(paths.filter((p) => p.startsWith('/')).map((p) => `${origin}${p}`))].slice(
    0,
    10_000
  );
  return {
    host: new URL(origin).host,
    key,
    keyLocation: `${origin}${INDEXNOW_KEY_PATH}`,
    urlList,
  };
}

/** Best-effort: never throws, so a webhook still answers 200. */
export async function submitIndexNow(paths: string[], fetchImpl: typeof fetch = fetch): Promise<void> {
  const key = indexNowKey();
  if (!key || !indexNowEnabled() || paths.length === 0) return;
  try {
    const res = await fetchImpl(INDEXNOW_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify(buildIndexNowPayload(paths, key)),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok && res.status !== 202) {
      console.warn(`[indexnow] submit returned ${res.status}`);
    }
  } catch (error) {
    console.warn('[indexnow] submit failed:', error);
  }
}
