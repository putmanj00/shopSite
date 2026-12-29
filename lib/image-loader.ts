// Custom next/image loader (next.config.ts → images.loaderFile).
//
// Why: Vercel's runtime optimizer (/_next/image) is metered. When the plan's
// transformation quota runs out, every uncached width answers
// `402 OPTIMIZED_IMAGE_REQUEST_PAYMENT_REQUIRED` and the image is broken on
// the live site (Dec 2026). `next start` in CI has no quota, so CI never saw
// it. This loader never touches /_next/image:
//
//   - cdn.shopify.com  → Shopify's own free CDN resizing (`width=`)
//   - images.unsplash  → Unsplash's own resizing (`w=`)
//   - local /…raster   → a width variant pre-built at build time by
//                        scripts/image-variants.ts into public/_img/
//   - anything else    → the source URL unchanged
//
// Because every URL is a plain static file or CDN URL, CI (`next start`)
// serves images exactly the way production does.

import { localVariantPath, pickVariantWidth, isResizableLocal } from './image-variants';

type LoaderArgs = { src: string; width: number; quality?: number };

export default function imageLoader({ src, width }: LoaderArgs): string {
  if (src.startsWith('/')) {
    // `next dev` has no build step, so serve the original file there.
    if (process.env.NODE_ENV === 'development' || !isResizableLocal(src)) return src;
    return localVariantPath(src, pickVariantWidth(width));
  }

  let url: URL;
  try {
    url = new URL(src);
  } catch {
    return src;
  }

  if (url.hostname === 'cdn.shopify.com') {
    url.searchParams.set('width', String(width));
    return url.toString();
  }

  if (url.hostname === 'images.unsplash.com') {
    const w = Number(url.searchParams.get('w'));
    const h = Number(url.searchParams.get('h'));
    url.searchParams.set('w', String(width));
    // Keep the crop's aspect ratio when the source pins both sides.
    if (w > 0 && h > 0) url.searchParams.set('h', String(Math.round((h * width) / w)));
    return url.toString();
  }

  return src;
}
