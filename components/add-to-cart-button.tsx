'use client';

import { useState, useSyncExternalStore } from 'react';
import type { ShopifyProductVariant } from '@/types/shopify';
import { useCartStore, useVariantInCart } from '@/lib/cart-store';
import { Button } from '@/components/ui/button';
import { ORDERS_OPEN, ORDERS_CLOSED_LABEL } from '@/lib/orders-open';

interface AddToCartButtonProps {
  variant: ShopifyProductVariant;
  id?: string;
  /** Entry title, for the screen-reader confirmation. */
  title?: string;
  /** One-of-one pieces can be in the cart at most once. */
  oneOfOne?: boolean;
  /** Label when the variant can't be bought (entry voice, e.g. "Sold — one of one"). */
  soldLabel?: string;
}

const subscribeNoop = () => () => {};

export default function AddToCartButton({
  variant,
  id,
  title = 'This piece',
  oneOfOne = false,
  soldLabel = 'Sold',
}: AddToCartButtonProps) {
  const { addToCart, openCart } = useCartStore();
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState<string | null>(null);
  // Disabled until hydration so pre-hydration clicks can't silently no-op.
  // Server snapshot false, client snapshot true: flips once on hydration
  // without a setState-in-effect re-render.
  const mounted = useSyncExternalStore(subscribeNoop, () => true, () => false);
  const inCart = useVariantInCart(variant.id);
  // A one-of-one already gathered: the button opens the cart instead of
  // adding a second unit of a piece that exists once.
  const alreadyGathered = mounted && oneOfOne && inCart;

  const handleAddToCart = async () => {
    if (alreadyGathered) {
      openCart();
      return;
    }
    setIsLoading(true);
    setError(null);
    setStatus('');

    try {
      // The store opens the cart drawer on success: that is the visible
      // confirmation. The status line below announces it to screen readers.
      await addToCart(variant.id, 1);
      setStatus(`${title} is in your gathering.`);
    } catch (err) {
      console.error('Failed to add to cart:', err);
      setError("That didn't reach your gathering. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const unavailable = !ORDERS_OPEN || !variant.availableForSale;

  return (
    <div className="space-y-3">
      <Button
        id={id}
        onClick={handleAddToCart}
        disabled={unavailable || !mounted || isLoading}
        fullWidth
        size="lg"
        className={
          unavailable
            ? '!bg-parchment-deep !text-earth cursor-not-allowed'
            : isLoading
              ? 'cursor-wait'
              : ''
        }
      >
        {isLoading ? (
          <span className="flex items-center justify-center gap-2">
            <svg
              className="animate-spin h-5 w-5 motion-reduce:animate-none"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              ></circle>
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              ></path>
            </svg>
            Adding...
          </span>
        ) : !variant.availableForSale ? (
          soldLabel
        ) : !ORDERS_OPEN ? (
          ORDERS_CLOSED_LABEL
        ) : alreadyGathered ? (
          'In your gathering · view'
        ) : (
          'Add to Cart'
        )}
      </Button>

      {/* Announced, not shown: the opening drawer is the visible signal. */}
      <p role="status" className="sr-only">
        {status}
      </p>

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-terracotta/40 bg-cream px-4 py-3 text-sm text-ink-brown"
        >
          {error}
        </p>
      )}
    </div>
  );
}
