import type { ProductAvailability } from '@/lib/live-availability';

/**
 * Request contract of /api/availability/[handle], with the Shopify read
 * injected so scripts/sold-out.test.tsx can drive it. Every answer is
 * no-store: this route exists to be fresher than the cached PDP.
 */
export const NO_STORE = { 'Cache-Control': 'no-store' } as const;

const HANDLE_RE = /^[a-z0-9][a-z0-9-]{0,254}$/i;

export async function handleAvailabilityRequest(
  handle: string,
  read: (handle: string) => Promise<ProductAvailability | null>
): Promise<Response> {
  if (!HANDLE_RE.test(handle)) {
    return Response.json({ error: 'Invalid handle' }, { status: 400, headers: NO_STORE });
  }
  try {
    const availability = await read(handle);
    if (!availability) {
      return Response.json({ error: 'Not found' }, { status: 404, headers: NO_STORE });
    }
    return Response.json(availability, { headers: NO_STORE });
  } catch (error) {
    console.error(`[availability] ${handle}:`, error);
    return Response.json({ error: 'Unavailable' }, { status: 502, headers: NO_STORE });
  }
}
