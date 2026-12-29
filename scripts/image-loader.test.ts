/**
 * Guard for the next/image loader (lib/image-loader.ts). The live site broke
 * when Vercel's metered /_next/image optimizer ran out of quota (402), so no
 * URL this loader returns may point at /_next/image.
 *
 * Pure logic assertions in the self-contained tsx style of the other
 * scripts/*.test.ts files. Run: npm run test:image-loader
 */
import assert from 'node:assert/strict';
import imageLoader from '../lib/image-loader';
import { VARIANT_WIDTHS, pickVariantWidth, isResizableLocal } from '../lib/image-variants';

let passed = 0;
const check = (actual: unknown, expected: unknown, label: string) => {
  assert.equal(actual, expected, label);
  passed++;
};

// Every width next/image can ask for (default deviceSizes + imageSizes).
const NEXT_WIDTHS = [
  16, 32, 48, 64, 96, 128, 256, 384, 640, 750, 828, 1080, 1200, 1920, 2048, 3840,
];

const SHOPIFY = 'https://cdn.shopify.com/s/files/1/0770/0991/2032/files/01_abc.jpg?v=1796797290';
const LOCAL = '/assets/images/categories/plate-leather.webp';

// Shopify CDN: own resizing, keeps the cache-busting version.
check(
  imageLoader({ src: SHOPIFY, width: 640 }),
  'https://cdn.shopify.com/s/files/1/0770/0991/2032/files/01_abc.jpg?v=1796797290&width=640',
  'shopify gets width param'
);

// Local rasters: pre-built variant, nearest covering width.
check(
  imageLoader({ src: LOCAL, width: 640 }),
  '/_img/assets/images/categories/plate-leather.webp.640.webp',
  'local exact'
);
check(
  imageLoader({ src: LOCAL, width: 750 }),
  '/_img/assets/images/categories/plate-leather.webp.1080.webp',
  'local rounds up'
);
check(
  imageLoader({ src: LOCAL, width: 3840 }),
  '/_img/assets/images/categories/plate-leather.webp.1920.webp',
  'local caps at largest'
);
check(
  imageLoader({ src: LOCAL, width: 16 }),
  '/_img/assets/images/categories/plate-leather.webp.384.webp',
  'local floor'
);

// Not resizable: served as-is.
check(
  imageLoader({ src: '/assets/images/logo/wildenflower-mushroom.svg', width: 640 }),
  '/assets/images/logo/wildenflower-mushroom.svg',
  'svg untouched'
);
check(imageLoader({ src: '/anim.gif', width: 640 }), '/anim.gif', 'gif untouched');
check(
  imageLoader({ src: '/_next/static/media/x.png', width: 640 }),
  '/_next/static/media/x.png',
  'static import untouched'
);
check(
  imageLoader({ src: 'https://example.com/a.png', width: 640 }),
  'https://example.com/a.png',
  'unknown host untouched'
);

// Unsplash: own resizing, crop aspect kept.
check(
  imageLoader({ src: 'https://images.unsplash.com/photo-1?w=600&h=400&fit=crop', width: 1200 }),
  'https://images.unsplash.com/photo-1?w=1200&h=800&fit=crop',
  'unsplash scales w and h'
);

// The invariant: no width, no source, ever routes to the metered optimizer.
for (const src of [
  SHOPIFY,
  LOCAL,
  '/images/hero-background.png',
  'https://images.unsplash.com/p?w=1',
]) {
  for (const width of NEXT_WIDTHS) {
    const url = imageLoader({ src, width });
    assert.ok(!url.includes('/_next/image'), `${src} @${width} → ${url}`);
    passed++;
  }
}

// Every requested width maps to a width the build actually produces.
for (const width of NEXT_WIDTHS) {
  assert.ok(
    (VARIANT_WIDTHS as readonly number[]).includes(pickVariantWidth(width)),
    `width ${width}`
  );
  passed++;
}

check(isResizableLocal('/a/b.JPG'), true, 'uppercase ext');
check(isResizableLocal('/a/b.png?x=1'), true, 'query ignored');

console.log(`image-loader: ${passed} checks passed`);
