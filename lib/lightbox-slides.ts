import type { ShopifyImage } from '@/types/shopify';

/** Widths offered to the lightbox; the browser picks one per screen. */
export const LIGHTBOX_WIDTHS = [828, 1200, 1600, 2048] as const;

export interface LightboxSource {
  src: string;
  width: number;
  height: number;
}

export interface LightboxSlide {
  src: string;
  width?: number;
  height?: number;
  alt: string;
  srcSet: LightboxSource[];
}

/** Shopify CDN resizes on `width=`; other hosts get the URL unchanged. */
export function sizedUrl(url: string, width: number): string {
  try {
    const u = new URL(url);
    if (u.hostname !== 'cdn.shopify.com') return url;
    u.searchParams.set('width', String(width));
    return u.toString();
  } catch {
    return url;
  }
}

/**
 * Full-size lightbox slides. Each srcSet stops at the source width (no
 * upscaling) and always includes the source itself, so pinch zoom on a
 * phone has the full 2000px original to draw from.
 */
export function lightboxSlides(images: ShopifyImage[], fallbackAlt: string): LightboxSlide[] {
  return images.map((image) => {
    const { url, width, height } = image;
    const alt = image.altText || fallbackAlt;
    if (!width || !height) return { src: url, alt, srcSet: [] };
    const widths = [...LIGHTBOX_WIDTHS.filter((w) => w < width), width];
    const srcSet = widths.map((w) => ({
      src: w === width ? url : sizedUrl(url, w),
      width: w,
      height: Math.round((height * w) / width),
    }));
    return { src: url, width, height, alt, srcSet };
  });
}
