/** Minimum horizontal travel (px) before a touch counts as a swipe. */
export const SWIPE_MIN_PX = 40;

/**
 * Decide what a finished touch gesture means for a photo gallery.
 * Returns the new index, or null when the gesture was a tap / vertical scroll.
 * Swipe left (finger moves toward the left) = next photo; swipe right = previous. Wraps around.
 */
export function swipeTarget(
  dx: number,
  dy: number,
  index: number,
  count: number,
): number | null {
  if (count < 2) return null;
  if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) <= Math.abs(dy)) return null;
  const step = dx < 0 ? 1 : -1;
  return (index + step + count) % count;
}
