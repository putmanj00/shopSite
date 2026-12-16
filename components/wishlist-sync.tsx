'use client';

import { useEffect } from 'react';
import { useAuthStore } from '@/lib/auth-store';
import { useWishlistStore } from '@/lib/wishlist-store';

const MIN_REFRESH_MS = 60_000;

/** Keeps favorites matched to the signed-in account. Renders nothing. */
export default function WishlistSync() {
  const customerId = useAuthStore((state) => state.customer?.id);

  useEffect(() => {
    if (!customerId) return;
    let last = 0;
    const refresh = () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < MIN_REFRESH_MS) return;
      last = Date.now();
      void useWishlistStore.getState().sync(customerId);
    };
    refresh();
    // Coming back to an open tab picks up changes made on another device.
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, [customerId]);

  return null;
}
