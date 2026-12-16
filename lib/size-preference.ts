/**
 * Remembered shopper size (fix 5, Dec 14 brief). On tees and onesies a shopper
 * picks a size once; the choice is kept in localStorage and re-applied as the
 * `size` filter whenever they open an apparel collection again.
 *
 * # simple: one device-local preference; upgrade to a customer-account metafield
 * # if shoppers ask for it to follow them across devices.
 */

/** Collections whose `size` filter is a clothing size (not an artwork size). */
export const APPAREL_SIZE_HANDLES = ['tie-dye'] as const;

export const SIZE_PREFERENCE_KEY = 'wildenflower_size';

export function isApparelCollection(handle: string): boolean {
  return (APPAREL_SIZE_HANDLES as readonly string[]).includes(handle);
}

/** Parse a stored value ("m" or "m,l") into sizes, dropping blanks. */
export function parseSizePreference(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((v) => v.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * The size filter to apply on arrival, or null to leave the URL alone.
 * A size already in the URL always wins (shared links, back button). Only a
 * plain visit is changed: if the URL already carries another filter or a
 * search (e.g. a "Browse similar" link for onesies), the size is not added,
 * so it can't combine into an empty grid. A remembered size the collection
 * has no listing for is ignored.
 */
export function sizeToRestore(
  urlSize: string | undefined,
  stored: string[],
  availableSizes: string[],
  hasOtherFilters = false
): string | null {
  if (urlSize || hasOtherFilters) return null;
  const usable = stored.filter((s) => availableSizes.includes(s));
  return usable.length > 0 ? usable.join(',') : null;
}

export function readSizePreference(): string[] {
  try {
    return parseSizePreference(window.localStorage.getItem(SIZE_PREFERENCE_KEY));
  } catch {
    return [];
  }
}

export function writeSizePreference(sizes: string[]): void {
  try {
    if (sizes.length > 0) window.localStorage.setItem(SIZE_PREFERENCE_KEY, sizes.join(','));
    else window.localStorage.removeItem(SIZE_PREFERENCE_KEY);
  } catch {
    // Private mode / storage disabled: the filter still works for this visit.
  }
}
