// Shared by lib/image-loader.ts (browser + server) and
// scripts/image-variants.ts (build). Keep it dependency-free.

/** Widths pre-built for every local raster image. Ascending. */
export const VARIANT_WIDTHS = [384, 640, 1080, 1920] as const;

/** Where the variants live, under public/. Gitignored, built by `npm run build`. */
export const VARIANT_DIR = '_img';

const RESIZABLE = /\.(png|jpe?g|webp|avif)$/i;

/** Local raster files get variants; SVG, GIF and /_next/static imports do not. */
export function isResizableLocal(src: string): boolean {
  const path = src.split(/[?#]/, 1)[0];
  return path.startsWith('/') && !path.startsWith('/_next/') && RESIZABLE.test(path);
}

/** Smallest pre-built width that covers the request; the largest otherwise. */
export function pickVariantWidth(requested: number): number {
  return VARIANT_WIDTHS.find(w => w >= requested) ?? VARIANT_WIDTHS[VARIANT_WIDTHS.length - 1];
}

/** `/assets/a/b.png` + 640 → `/_img/assets/a/b.png.640.webp`. */
export function localVariantPath(src: string, width: number): string {
  const path = src.split(/[?#]/, 1)[0];
  return `/${VARIANT_DIR}${path}.${width}.webp`;
}
