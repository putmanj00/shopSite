/**
 * Adult tee measurements, from the blank's manufacturer chart as listed on
 * ShirtSpace (Gildan G640 Softstyle T-Shirt, formerly 64000), in inches, laid
 * flat, ±1 in. Source:
 * https://www.shirtspace.com/gildan/t-shirts/1257-gildan-g640-unisex-softstyle-t-shirt
 *
 * Only adult tees (`garment:tee`). Onesies and long sleeves use other blanks
 * whose charts aren't confirmed yet, so they show nothing here.
 */
export interface TeeMeasurement {
  label: string;
  chestWidth: number;
  bodyLength: number;
}

export const TEE_BLANK = 'Gildan Softstyle G640';
export const TEE_TOLERANCE_IN = 1;

export const TEE_MEASUREMENTS: Record<string, TeeMeasurement> = {
  s: { label: 'Small', chestWidth: 18, bodyLength: 28 },
  m: { label: 'Medium', chestWidth: 20, bodyLength: 29.25 },
  l: { label: 'Large', chestWidth: 22, bodyLength: 30.25 },
  xl: { label: 'XL', chestWidth: 24, bodyLength: 31.25 },
  '2xl': { label: '2XL', chestWidth: 26, bodyLength: 32.5 },
  '3xl': { label: '3XL', chestWidth: 28, bodyLength: 33.5 },
};

/** The size key for an adult tee, from its `garment:tee` + `size:x` tags, or null. */
export function teeSizeFromTags(tags: string[]): string | null {
  const lower = tags.map((t) => t.toLowerCase().trim());
  if (!lower.includes('garment:tee')) return null;
  const size = lower.find((t) => t.startsWith('size:'))?.slice(5);
  return size && size in TEE_MEASUREMENTS ? size : null;
}

/**
 * True when the product's size tag is a kids' size (youth, toddler or baby).
 * The PDP size guide is an adult chart, so it is hidden for these.
 */
export function hasKidsSize(tags: string[]): boolean {
  return tags.some((t) => /^size:(youth-[a-z0-9]+|\d+t|\d+(-\d+)?m)$/.test(t.toLowerCase().trim()));
}
