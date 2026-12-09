'use client';

import { useState, useEffect } from 'react';
import type { ShopifyProduct, ShopifyProductVariant } from '@/types/shopify';

import Price from '@/components/price';
import AddToCartButton from '@/components/add-to-cart-button';
import { ORDERS_OPEN } from '@/lib/orders-open';

interface StickyAddToCartProps {
  product: ShopifyProduct;
  selectedVariant: ShopifyProductVariant;
  oneOfOne?: boolean;
  soldLabel?: string;
}

/**
 * Sticky add-to-cart bar that appears on mobile when scrolling past the main CTA
 * WCAG 2.1 AA compliant with proper focus management and reduced motion support
 */
export default function StickyAddToCart({
  product,
  selectedVariant,
  oneOfOne,
  soldLabel,
}: StickyAddToCartProps) {
  const [isVisible, setIsVisible] = useState(false);

  // Show sticky bar when user scrolls past the main add-to-cart button
  useEffect(() => {
    const handleScroll = () => {
      const mainButton = document.getElementById('main-add-to-cart');
      if (mainButton) {
        const rect = mainButton.getBoundingClientRect();
        // Show sticky bar when main button is above viewport
        setIsVisible(rect.bottom < 0);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  if (!ORDERS_OPEN) return null;

  const price = selectedVariant.price;
  const compareAtPrice = selectedVariant.compareAtPrice;
  const hasDiscount =
    compareAtPrice && parseFloat(compareAtPrice.amount) > parseFloat(price.amount);

  return (
    <div
      className={`lg:hidden fixed bottom-0 left-0 right-0 bg-cream border-t border-gold/30 shadow-lg z-40 transform transition-transform duration-300 ${isVisible ? 'translate-y-0' : 'translate-y-full'
        }`}
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      role="region"
      aria-label="Quick add to cart"
      // Off-screen (translated) while the main CTA is in view: keep it out
      // of the tab order and the accessibility tree until it slides in.
      inert={!isVisible}
      aria-hidden={!isVisible}
    >
      <div className="px-4 py-3 flex items-center gap-4">
        {/* Product Info */}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-ink-brown truncate">
            {product.title}
          </p>
          <div className="flex items-center gap-2">
            <span className="text-lg font-bold text-terracotta">
              <Price amount={price.amount} currencyCode={price.currencyCode} />
            </span>
            {hasDiscount && compareAtPrice && (
              <span className="text-sm text-sage-ink line-through">
                <Price amount={compareAtPrice.amount} currencyCode={compareAtPrice.currencyCode} />
              </span>
            )}
          </div>
        </div>

        {/* Same control as the main CTA (one-of-one guard, sold label,
            announcements); the store opens the cart drawer on success. */}
        <div className="w-44 flex-shrink-0">
          <AddToCartButton
            variant={selectedVariant}
            title={product.title}
            oneOfOne={oneOfOne}
            soldLabel={soldLabel}
          />
        </div>
      </div>
    </div>
  );
}
