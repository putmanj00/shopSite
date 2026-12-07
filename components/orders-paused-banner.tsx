import { ORDERS_OPEN } from '@/lib/orders-open';

// Shown site-wide while ORDERS_OPEN is false (see lib/orders-open.ts).
export default function OrdersPausedBanner() {
  if (ORDERS_OPEN) return null;
  return (
    <div role="status" className="bg-cream text-earth border-b border-gold/50" data-testid="orders-paused-banner">
      <p className="max-w-7xl mx-auto px-4 py-2 text-center text-xs sm:text-sm tracking-[0.08em]">
        <strong className="font-medium uppercase">The shop is still being set up</strong>
        <span className="text-earth/80"> · Browse the collection now. Online orders open soon.</span>
      </p>
    </div>
  );
}
