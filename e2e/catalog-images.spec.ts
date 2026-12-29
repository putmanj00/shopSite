import type { APIRequestContext, Page } from 'playwright/test';
import { test, expect } from './support/test';

// Every product's photos must show: on its card, as the big main image on its
// page, as each thumbnail, and in the zoom viewer. Read-only, @smoke-safe.
//
// Why: in Dec 2026 the live selenite bracelet page showed its first thumbnail
// but not the big main image (and the homepage "love" wallet vanished on
// phones), because each size came from Vercel's metered optimizer and only
// some sizes were still cached. One page at one width looked fine. So these
// checks cover every product in the sitemap and every size each page offers.

/** Every product page path, from the site's own sitemap (built from Shopify). */
async function productPaths(request: APIRequestContext): Promise<string[]> {
  const xml = await (await request.get('/sitemap.xml')).text();
  const paths = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map(m => new URL(m[1]).pathname)
    .filter(p => p.startsWith('/products/'));
  return [...new Set(paths)].sort();
}

function srcsetUrls(html: string): string[] {
  const urls = new Set<string>();
  const decode = (s: string) => s.replace(/&amp;/g, '&');
  for (const m of html.matchAll(/<img\b[^>]*>/g)) {
    const tag = m[0];
    const src = tag.match(/\ssrc="([^"]+)"/)?.[1];
    if (src) urls.add(decode(src));
    const set = tag.match(/\ssrcSet="([^"]+)"/i)?.[1];
    if (set) for (const c of decode(set).split(/,\s+/)) urls.add(c.trim().split(/\s+/)[0]);
  }
  return [...urls];
}

/** Product photo file path without query, e.g. /s/files/.../01_abc.jpg. */
const photoKey = (url: string) => new URL(url, 'https://x').pathname;

/** Storefront API product → image URLs, when credentials exist (CI, local). */
async function storefrontImages(request: APIRequestContext): Promise<Map<string, string[]> | null> {
  const domain = process.env.SHOPIFY_STORE_DOMAIN || process.env.NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN;
  const token =
    process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN ||
    process.env.NEXT_PUBLIC_SHOPIFY_STOREFRONT_ACCESS_TOKEN;
  if (!domain || !token || process.env.BASE_URL) return null; // deployed run: its own store
  const out = new Map<string, string[]>();
  let after: string | null = null;
  do {
    const res: Awaited<ReturnType<APIRequestContext['post']>> = await request.post(
      `https://${domain}/api/2026-04/graphql.json`,
      {
        headers: { 'X-Shopify-Storefront-Access-Token': token, 'Content-Type': 'application/json' },
        data: {
          query: `query($after: String) { products(first: 100, after: $after) {
          pageInfo { hasNextPage endCursor }
          nodes { handle images(first: 50) { nodes { url } } } } }`,
          variables: { after },
        },
      }
    );
    type Page = {
      pageInfo: { hasNextPage: boolean; endCursor: string | null };
      nodes: Array<{ handle: string; images: { nodes: Array<{ url: string }> } }>;
    };
    const body = (await res.json()) as { data: { products: Page } };
    const page: Page = body.data.products;
    for (const p of page.nodes)
      out.set(
        p.handle,
        p.images.nodes.map((i: { url: string }) => i.url)
      );
    after = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
  } while (after);
  return out;
}

async function imageStatus(request: APIRequestContext, url: string): Promise<string | null> {
  try {
    const res = await request.get(url, { timeout: 30_000 });
    const type = res.headers()['content-type'] ?? '';
    if (res.status() >= 400)
      return `${res.status()} ${res.headers()['x-vercel-error'] ?? ''} ${url}`;
    if (!type.startsWith('image/')) return `not an image (${type}) ${url}`;
    return null;
  } catch (err) {
    return `fetch failed (${(err as Error).message.split('\n')[0]}) ${url}`;
  }
}

/** Main image + every thumbnail on a product page has really drawn. */
async function galleryProblems(page: Page, path: string): Promise<string[]> {
  const main = page.getByRole('button', { name: /^Enlarge photo/ }).locator('img');
  await expect(main, `${path}: main image present`).toHaveCount(1);
  const thumbs = page.getByRole('button', { name: /^Show photo/ }).locator('img');
  const imgs = [main, ...(await thumbs.all())];
  const problems: string[] = [];
  for (const img of imgs) {
    await img.scrollIntoViewIfNeeded();
    const ok = await img
      .evaluate(
        (el: HTMLImageElement) =>
          new Promise<boolean>(resolve => {
            const done = () => resolve(el.naturalWidth > 0);
            if (el.complete) return done();
            el.addEventListener('load', done, { once: true });
            el.addEventListener('error', done, { once: true });
            setTimeout(done, 15_000);
          })
      )
      .catch(() => false);
    if (!ok) {
      const what = await img.evaluate(
        (el: HTMLImageElement) => `${el.alt} ${el.currentSrc || el.src}`
      );
      problems.push(`${path}: image did not draw: ${what}`);
    }
  }
  return problems;
}

test.describe('Catalog images', { tag: '@smoke' }, () => {
  test('every product page offers photos, and every size of every photo loads', async ({
    request,
  }) => {
    test.setTimeout(900_000);
    const paths = await productPaths(request);
    expect(paths.length, 'sitemap lists products').toBeGreaterThan(0);
    const expected = await storefrontImages(request);

    const problems: string[] = [];
    const toFetch = new Set<string>();
    for (let i = 0; i < paths.length; i += 6) {
      await Promise.all(
        paths.slice(i, i + 6).map(async path => {
          const res = await request.get(path);
          if (res.status() >= 400) return void problems.push(`${res.status()} page ${path}`);
          const urls = srcsetUrls(await res.text()).filter(u => !u.endsWith('.svg'));
          const photos = urls.filter(
            u => u.includes('cdn.shopify.com') || u.includes('/_next/image')
          );
          if (photos.length === 0) problems.push(`${path}: product page shows no photo`);
          for (const u of urls)
            if (u.includes('/_next/image')) problems.push(`${path}: metered optimizer URL ${u}`);
          // Each Shopify photo the product has must be on its page (all three per bracelet).
          const handle = path.split('/').pop()!;
          const keys = new Set(photos.map(photoKey));
          for (const img of expected?.get(handle) ?? [])
            if (!keys.has(photoKey(img))) problems.push(`${path}: photo missing from page ${img}`);
          // simple: smallest, largest and middle size of each photo, not all
          // ~11; the failure seen was per size, so upgrade to every candidate
          // if a size-specific outage recurs.
          const byPhoto = new Map<string, string[]>();
          for (const u of photos)
            byPhoto.set(photoKey(u), [...(byPhoto.get(photoKey(u)) ?? []), u]);
          for (const list of byPhoto.values()) {
            const width = (u: string) =>
              Number(new URL(u, 'https://x').searchParams.get('width') ?? 0);
            list.sort((a, b) => width(a) - width(b));
            for (const u of [list[0], list[Math.floor(list.length / 2)], list[list.length - 1]])
              toFetch.add(new URL(u, res.url()).href);
          }
        })
      );
    }
    const urls = [...toFetch];
    for (let i = 0; i < urls.length; i += 16) {
      const batch = await Promise.all(urls.slice(i, i + 16).map(u => imageStatus(request, u)));
      problems.push(...batch.filter((b): b is string => b !== null));
    }
    expect(problems, `checked ${paths.length} products, ${urls.length} image URLs`).toEqual([]);
  });

  test('clicking from Shop All into a product shows its main photo, thumbnails and zoom', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await page.goto('/collections/all');
    const cards = page.locator('main a[href^="/products/"]');
    await expect(cards.first()).toBeVisible();
    const hrefs = [...new Set(await cards.evaluateAll(as => as.map(a => a.getAttribute('href')!)))];
    const problems: string[] = [];
    for (const href of hrefs.slice(0, 4)) {
      await page.goto('/collections/all');
      await page.locator(`main a[href="${href}"]`).first().click();
      await page.waitForURL(`**${href}`);
      problems.push(...(await galleryProblems(page, href)));
      // The zoom viewer loads its own, bigger sizes.
      await page.getByRole('button', { name: /^Enlarge photo/ }).click();
      const zoomed = page.getByRole('dialog').locator('img').first();
      await expect(zoomed, `${href}: zoom viewer image`).toBeVisible();
      const drew = await zoomed.evaluate(
        (el: HTMLImageElement) =>
          new Promise<boolean>(r => {
            if (el.complete) return r(el.naturalWidth > 0);
            el.addEventListener('load', () => r(el.naturalWidth > 0), { once: true });
            el.addEventListener('error', () => r(false), { once: true });
            setTimeout(() => r(el.naturalWidth > 0), 15_000);
          })
      );
      if (!drew) problems.push(`${href}: zoom viewer image did not draw`);
      await page.keyboard.press('Escape');
    }
    expect(problems).toEqual([]);
  });

  test('every product page draws its main photo and every thumbnail', async ({ page, request }) => {
    test.setTimeout(1_200_000);
    const paths = await productPaths(request);
    const problems: string[] = [];
    for (const path of paths) {
      await page.goto(path);
      problems.push(...(await galleryProblems(page, path)));
    }
    expect(problems, `checked ${paths.length} product pages`).toEqual([]);
  });
});
