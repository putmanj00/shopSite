'use client';

import { useEffect, useState } from 'react';
import type { ProductAvailability } from '@/lib/live-availability';
import { unloadSignal, isNavigationAbort } from '@/lib/fetch-abort';

/**
 * Fetch the product's live sale state once after hydration. Returns null until
 * it arrives or when the check fails; callers then keep the page's own flags.
 */
export function useLiveAvailability(handle: string): ProductAvailability | null {
  const [live, setLive] = useState<ProductAvailability | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/availability/${encodeURIComponent(handle)}`, {
      cache: 'no-store',
      signal: unloadSignal(),
    })
      .then(res => (res.ok ? (res.json() as Promise<ProductAvailability>) : null))
      .then(data => {
        if (!cancelled && data) setLive(data);
      })
      .catch(err => {
        if (!isNavigationAbort(err)) console.warn('[availability] live check failed:', err);
      });
    return () => {
      cancelled = true;
    };
  }, [handle]);
  return live;
}
