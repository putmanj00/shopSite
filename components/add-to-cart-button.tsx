'use client';

import { useState, useSyncExternalStore } from 'react';
import type { ShopifyProductVariant } from '@/types/shopify';
import { useCartStore } from '@/lib/cart-store';
import { Button } from '@/components/ui/button';
import { ORDERS_OPEN, ORDERS_CLOSED_LABEL } from '@/lib/orders-open';

interface AddToCartButtonProps {
  variant: ShopifyProductVariant;
  id?: string;
}

const subscribeNoop = () => () => {};

export default function AddToCartButton({
  variant,
  id,
}: AddToCartButtonProps) {
  const { addToCart } = useCartStore();
  const [isLoading, setIsLoading] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Disabled until hydration so pre-hydration clicks can't silently no-op.
  // Server snapshot false, client snapshot true: flips once on hydration
  // without a setState-in-effect re-render.
  const mounted = useSyncExternalStore(subscribeNoop, () => true, () => false);

  const handleAddToCart = async () => {
    setIsLoading(true);
    setError(null);

    try {
      await addToCart(variant.id, 1);
      setShowSuccess(true);

      // Reset success message after 3 seconds
      setTimeout(() => setShowSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to add to cart:', err);
      setError('Failed to add to cart. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-3">
      <Button
        id={id}
        onClick={handleAddToCart}
        disabled={!ORDERS_OPEN || !mounted || !variant.availableForSale || isLoading}
        fullWidth
        size="lg"
        className={
          !ORDERS_OPEN || !variant.availableForSale
            ? '!bg-neutral-300 !text-neutral-600 cursor-not-allowed'
            : isLoading
              ? 'cursor-wait'
              : ''
        }
      >
        {isLoading ? (
          <span className="flex items-center justify-center gap-2">
            <svg
              className="animate-spin h-5 w-5"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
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
          'Out of Stock'
        ) : !ORDERS_OPEN ? (
          ORDERS_CLOSED_LABEL
        ) : (
          'Add to Cart'
        )}
      </Button>

      {showSuccess && (
        <div className="bg-green-50 border border-green-200 text-green-800 px-4 py-3 rounded-lg flex items-center gap-2">
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
            <path
              fillRule="evenodd"
              d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
              clipRule="evenodd"
            />
          </svg>
          <span className="font-medium">Added to cart!</span>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}
    </div>
  );
}
