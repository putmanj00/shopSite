import { getProductAvailability } from '@/lib/shopify-helpers';
import { handleAvailabilityRequest } from '@/lib/availability-route';

// Always ask Shopify: this route exists to be fresher than the cached PDP.
export const dynamic = 'force-dynamic';

export async function GET(_request: Request, { params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  return handleAvailabilityRequest(handle, getProductAvailability);
}
