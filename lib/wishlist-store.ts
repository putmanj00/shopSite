import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { isNavigationAbort, unloadSignal } from '@/lib/fetch-abort';
import type { ShopifyProduct } from '@/types/shopify';

type Change = 'add' | 'remove';

interface WishlistStore {
  items: ShopifyProduct[];
  /** Account these items belong to; null = signed-out favorites. */
  syncedFor: string | null;
  /** Changes the account has not confirmed yet, by product id. */
  pending: Record<string, Change>;
  addItem: (product: ShopifyProduct) => void;
  removeItem: (productId: string) => void;
  isInWishlist: (productId: string) => boolean;
  clearWishlist: () => void;
  /** Drop the account's favorites from this browser, keeping any not saved to it yet. */
  signOut: () => void;
  /** Send unsaved changes to the account, then load the account's list. */
  sync: (customerId: string) => Promise<void>;
}

/** The account's list with this browser's unsaved changes on top. */
export function withPending(
  account: ShopifyProduct[],
  local: ShopifyProduct[],
  pending: Record<string, Change>,
): ShopifyProduct[] {
  const kept = account.filter((p) => pending[p.id] !== 'remove');
  const known = new Set(kept.map((p) => p.id));
  return [...kept, ...local.filter((p) => pending[p.id] === 'add' && !known.has(p.id))];
}

const idsOf = (pending: Record<string, Change>, change: Change) =>
  Object.keys(pending).filter((id) => pending[id] === change);

/** Matches MAX_WISHLIST_ITEMS on the server. */
const MAX_PER_REQUEST = 250;

let running: Promise<void> | null = null;

export const useWishlistStore = create<WishlistStore>()(
  persist(
    (set, get) => {
      const change = (id: string, kind: Change, items: ShopifyProduct[]) => {
        const { syncedFor, pending } = get();
        if (!syncedFor) return set({ items });
        set({ items, pending: { ...pending, [id]: kind } });
        void get().sync(syncedFor);
      };

      const push = async () => {
        while (Object.keys(get().pending).length > 0) {
          const sent = Object.fromEntries(Object.entries(get().pending).slice(0, MAX_PER_REQUEST));
          const response = await fetch('/api/customer/wishlist', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ add: idsOf(sent, 'add'), remove: idsOf(sent, 'remove') }),
            // Lets a favorite tapped just before leaving the page still save.
            keepalive: true,
          });
          if (!response.ok) throw new Error(`Wishlist save failed: ${response.status}`);
          // Keep anything changed again while that request was in flight.
          set(({ pending }) => ({
            pending: Object.fromEntries(Object.entries(pending).filter(([id, c]) => sent[id] !== c)),
          }));
        }
      };

      const run = async (customerId: string) => {
        const { syncedFor, items } = get();
        if (syncedFor === null) {
          // First sign-in on this browser: signed-out favorites join the account.
          set({
            syncedFor: customerId,
            pending: Object.fromEntries(items.map((p) => [p.id, 'add' as const])),
          });
        } else if (syncedFor !== customerId) {
          // Someone else's favorites must never join this account.
          set({ syncedFor: customerId, items: [], pending: {} });
        }
        await push();
        const response = await fetch('/api/customer/wishlist', { signal: unloadSignal() });
        if (!response.ok) throw new Error(`Wishlist load failed: ${response.status}`);
        const data = (await response.json()) as { items: ShopifyProduct[] };
        if (get().syncedFor !== customerId) return; // signed out meanwhile
        set((s) => ({ items: withPending(data.items, s.items, s.pending) }));
        await push();
      };

      return {
        items: [],
        syncedFor: null,
        pending: {},
        addItem: (product) => {
          const { items } = get();
          if (items.some((item) => item.id === product.id)) return;
          change(product.id, 'add', [...items, product]);
        },
        removeItem: (productId) =>
          change(productId, 'remove', get().items.filter((item) => item.id !== productId)),
        isInWishlist: (productId) => get().items.some((item) => item.id === productId),
        clearWishlist: () => set({ items: [], syncedFor: null, pending: {} }),
        signOut: () =>
          set(({ items, pending }) => ({
            items: items.filter((item) => pending[item.id] === 'add'),
            syncedFor: null,
            pending: {},
          })),
        sync: (customerId) => {
          // One at a time; changes made during a run are picked up by its last push.
          running ??= run(customerId)
            .catch((error) => {
              // Favorites keep working in this browser; pending changes retry next sync.
              if (!isNavigationAbort(error)) console.warn('Wishlist sync:', error);
            })
            .finally(() => {
              running = null;
            });
          return running;
        },
      };
    },
    {
      name: 'shopsite-wishlist',
      partialize: ({ items, syncedFor, pending }) => ({ items, syncedFor, pending }),
    },
  ),
);
