import type { APIRequestContext, Page } from 'playwright/test';
import { test, expect } from './support/test';
import { TEST_PRODUCT_HANDLE } from './support/shopify-test-product';

// Every image, stylesheet, font and script a shopper's browser would load must
// load, at any width. Read-only GETs, so @smoke-safe against a deployment.
//
// Why this exists: in Dec 2026 the live homepage showed broken images because
// Vercel's metered /_next/image optimizer ran out of quota and answered 402.
// Desktop Chrome happened to hit cached widths and looked fine; phones asked
// for uncached widths and broke. So this spec does not trust one viewport: it
// fetches EVERY candidate URL in every srcset, and it forbids /_next/image
// outright (lib/image-loader.ts), because `next start` in CI has no quota and
// would never reproduce the 402.

const PAGES = [
  '/',
  '/collections/all',
  '/collections/tie-dye',
  '/collections/leather',
  '/about',
  '/our-story',
  '/care-guides',
  '/faq',
  '/contact',
  '/blog',
];

const LOADED_TYPES = new Set(['document', 'image', 'stylesheet', 'font', 'script', 'media']);

type PageAssets = { urls: string[]; broken: string[] };

/** Load every <img> (lazy or hidden too), then report what failed and every URL it could pick. */
async function collectAssets(page: Page): Promise<PageAssets> {
  // Scroll the whole page so scroll-triggered sections mount.
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += Math.round(window.innerHeight * 0.8)) {
      window.scrollTo(0, y);
      await new Promise(r => setTimeout(r, 100));
    }
    window.scrollTo(0, 0);
  });
  return page.evaluate(async () => {
    const imgs = [...document.querySelectorAll('img')];
    // Lazy images off-screen or inside closed drawers never load on their own.
    for (const img of imgs) img.loading = 'eager';
    await Promise.all(
      imgs.map(img =>
        img.complete
          ? null
          : new Promise(r => {
              img.addEventListener('load', r, { once: true });
              img.addEventListener('error', r, { once: true });
              setTimeout(r, 15_000);
            })
      )
    );
    const broken = imgs
      .filter(img => (img.currentSrc || img.src) && img.naturalWidth === 0)
      .map(img => `<img alt="${img.alt}"> ${img.currentSrc || img.src}`);

    const urls = new Set<string>();
    const add = (u: string | null | undefined) => {
      if (u && !u.startsWith('data:') && !u.startsWith('blob:'))
        urls.add(new URL(u, location.href).href);
    };
    const addSrcset = (srcset: string) => {
      for (const candidate of srcset.split(/,\s+/)) add(candidate.trim().split(/\s+/)[0]);
    };
    for (const el of document.querySelectorAll('img, source')) {
      add(el.getAttribute('src'));
      const srcset = el.getAttribute('srcset');
      if (srcset) addSrcset(srcset);
    }
    for (const el of document.querySelectorAll('*')) {
      for (const m of getComputedStyle(el).backgroundImage.matchAll(/url\("?([^")]+)"?\)/g))
        add(m[1]);
    }
    return { urls: [...urls], broken };
  });
}

/** A product page too: the first one in the grid, else the fixture product. */
async function productPath(page: Page): Promise<string> {
  await page.goto('/collections/all');
  const href = await page
    .locator('a[href^="/products/"]')
    .first()
    .getAttribute('href', { timeout: 10_000 })
    .catch(() => null);
  return href ?? `/products/${TEST_PRODUCT_HANDLE}`;
}

async function fetchStatus(request: APIRequestContext, url: string): Promise<string | null> {
  try {
    const res = await request.get(url, { maxRedirects: 5, timeout: 20_000 });
    const type = res.headers()['content-type'] ?? '';
    if (res.status() >= 400)
      return `${res.status()} ${res.headers()['x-vercel-error'] ?? ''} ${url}`.trim();
    if (!/^image\//.test(type)) return `not an image (${type || 'no content-type'}) ${url}`;
    return null;
  } catch (err) {
    return `fetch failed (${(err as Error).message.split('\n')[0]}) ${url}`;
  }
}

test.describe('Assets load', { tag: '@smoke' }, () => {
  for (const viewport of [
    { name: 'phone', width: 390, height: 844 },
    { name: 'desktop', width: 1440, height: 900 },
  ]) {
    test(`every image and subresource on key pages loads (${viewport.name})`, async ({ page }) => {
      test.setTimeout(240_000);
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      const failures: string[] = [];

      page.on('response', res => {
        const type = res.request().resourceType();
        if (res.status() >= 400 && LOADED_TYPES.has(type) && !res.url().includes('/_vercel/')) {
          failures.push(
            `${res.status()} ${type} ${res.url()} (on ${new URL(page.url()).pathname})`
          );
        }
      });
      page.on('requestfailed', req => {
        const reason = req.failure()?.errorText ?? '';
        // Leaving a page cancels its in-flight lazy requests; not breakage.
        if (
          LOADED_TYPES.has(req.resourceType()) &&
          !/ABORTED|cancelled|NS_BINDING_ABORTED/i.test(reason)
        ) {
          failures.push(`${reason} ${req.resourceType()} ${req.url()}`);
        }
      });

      for (const path of [...PAGES, await productPath(page)]) {
        const res = await page.goto(path);
        expect(res?.status(), path).toBeLessThan(400);
        await page.waitForLoadState('networkidle');
        const { broken } = await collectAssets(page);
        failures.push(...broken.map(b => `${b} (on ${path})`));
      }
      expect(failures, 'broken images or subresources').toEqual([]);
    });
  }

  test('every srcset candidate, at every width, is a loadable image', async ({ page, request }) => {
    test.setTimeout(300_000);
    const all = new Set<string>();
    for (const path of [...PAGES, await productPath(page)]) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      for (const url of (await collectAssets(page)).urls) all.add(url);
    }
    const urls = [...all].sort();
    expect(urls.length, 'pages reference images').toBeGreaterThan(20);

    // The metered optimizer is how prod broke; nothing may route through it.
    expect
      .soft(
        urls.filter(u => new URL(u).pathname.startsWith('/_next/image')),
        'no /_next/image URLs'
      )
      .toEqual([]);

    const broken: string[] = [];
    for (let i = 0; i < urls.length; i += 8) {
      const batch = await Promise.all(urls.slice(i, i + 8).map(u => fetchStatus(request, u)));
      broken.push(...batch.filter((b): b is string => b !== null));
    }
    expect(broken, `checked ${urls.length} image URLs`).toEqual([]);
  });

  test('external links on key pages resolve', async ({ page, request, baseURL }) => {
    test.setTimeout(180_000);
    const origin = new URL(baseURL!).origin;
    const hrefs = new Set<string>();
    for (const path of ['/', '/about', '/contact', '/faq']) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      for (const href of await page
        .locator('a[href^="http"]')
        .evaluateAll(as => as.map(a => (a as HTMLAnchorElement).href))) {
        if (new URL(href).origin !== origin) hrefs.add(href);
      }
    }
    const broken: string[] = [];
    for (const href of [...hrefs].sort()) {
      try {
        const res = await request.get(href, { maxRedirects: 10, timeout: 20_000 });
        // simple: social sites wall bots with 401/403/429/999 and 5xx blips
        // happen; only a definite "gone" fails. Upgrade to a real-browser
        // check per host if a dead profile link slips past.
        if (res.status() === 404 || res.status() === 410) broken.push(`${res.status()} ${href}`);
        else if (res.status() >= 400)
          test
            .info()
            .annotations.push({ type: 'external-link', description: `${res.status()} ${href}` });
      } catch (err) {
        const msg = (err as Error).message;
        // DNS failure = the domain is gone. Timeouts are annotated, not failed.
        if (/ENOTFOUND|EAI_AGAIN|ERR_NAME_NOT_RESOLVED|certificate/i.test(msg))
          broken.push(`${msg.split('\n')[0]} ${href}`);
        else
          test.info().annotations.push({
            type: 'external-link',
            description: `${msg.split('\n')[0]} ${href}`,
          });
      }
    }
    expect(broken, `checked ${hrefs.size} external links`).toEqual([]);
  });
});
