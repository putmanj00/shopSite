import { NextRequest, NextResponse } from 'next/server';
import { customerAccountFetch, isAuthenticated } from '@/lib/customer-account';
import { parseProductIds, readWishlist, updateWishlist } from '@/lib/customer-wishlist';
import { getProductsByIds } from '@/lib/shopify-helpers';

const signedOut = () => NextResponse.json({ error: 'Not authenticated' }, { status: 401 });

function errorResponse(error: unknown) {
  const message = error instanceof Error ? error.message : '';
  if (message === 'Not authenticated' || message === 'Authentication expired') return signedOut();
  console.error('[wishlist]', message);
  return NextResponse.json({ error: "We couldn't sync your wishlist." }, { status: 502 });
}

/** The account's favorites as full products, oldest first. */
export async function GET() {
  try {
    if (!(await isAuthenticated())) return signedOut();
    const items = await getProductsByIds(await readWishlist(customerAccountFetch));
    return NextResponse.json({ items }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    return errorResponse(error);
  }
}

/** Body: { add?: productId[], remove?: productId[] }. */
export async function POST(request: NextRequest) {
  try {
    if (!(await isAuthenticated())) return signedOut();
    const body = (await request.json().catch(() => null)) as { add?: unknown; remove?: unknown } | null;
    const add = parseProductIds(body?.add);
    const remove = parseProductIds(body?.remove);
    if (!body || typeof body !== 'object' || !add || !remove) {
      return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
    }
    await updateWishlist(customerAccountFetch, add, remove);
    return NextResponse.json({ success: true });
  } catch (error) {
    return errorResponse(error);
  }
}
