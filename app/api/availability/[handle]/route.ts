import { NextResponse } from 'next/server';
import { getProductAvailability } from '@/lib/shopify-helpers';

// Always ask Shopify: this route exists to be fresher than the cached PDP.
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store' };

export async function GET(_request: Request, { params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  if (!/^[a-z0-9][a-z0-9-]{0,254}$/i.test(handle)) {
    return NextResponse.json({ error: 'Invalid handle' }, { status: 400, headers: NO_STORE });
  }
  try {
    const availability = await getProductAvailability(handle);
    if (!availability) {
      return NextResponse.json({ error: 'Not found' }, { status: 404, headers: NO_STORE });
    }
    return NextResponse.json(availability, { headers: NO_STORE });
  } catch (error) {
    console.error(`[availability] ${handle}:`, error);
    return NextResponse.json({ error: 'Unavailable' }, { status: 502, headers: NO_STORE });
  }
}
