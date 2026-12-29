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
 * Mobile add-to-cart bar, shown while the main CTA is out of view. Sits above
 * the mobile bottom nav; inert while hidden.
 */
export default function StickyAddToCart({
  product,
  selectedVariant,
  oneOfOne,
  soldLabel,
}: StickyAddToCartProps) {
  const [isVisible, setIsVisible] = useState(false);

  // Bottom offset = the mobile nav's live height, so the bar sits on top of
  // the nav instead of under it (both are fixed to the bottom on phones).
  const [navHeight, setNavHeight] = useState(0);

  // Visible whenever the main CTA is out of view, above OR below: on a phone
  // the CTA starts below the fold (under gallery, title, price, provenance),
  // and the old scroll check only showed the bar once you had scrolled past
  // it. Hidden again near the footer so it never covers the page's end.
  // (Modern Web Guidance: scroll-position-aware-elements, IO fallback.)
  useEffect(() => {
    const cta = document.getElementById('main-add-to-cart');
    const footer = document.querySelector('footer');
    const nav = document.getElementById('mobile-bottom-nav');
    let ctaInView = true;
    let footerInView = false;
    const update = () => setIsVisible(!ctaInView && !footerInView);

    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === cta) ctaInView = entry.isIntersecting;
        if (entry.target === footer) footerInView = entry.isIntersecting;
      }
      update();
    });
    if (cta) io.observe(cta);
    if (footer) io.observe(footer);

    const ro = new ResizeObserver(() => {
      const visibleNav = nav && getComputedStyle(nav).display !== 'none';
      setNavHeight(visibleNav ? nav.getBoundingClientRect().height : 0);
    });
    if (nav) ro.observe(nav);

    return () => {
      io.disconnect();
      ro.disconnect();
    };
  }, []);

  // A sold one-of-a-kind piece has no bar (and no price); a sold-out small
  // run keeps it, with the button off.
  if (!ORDERS_OPEN || (oneOfOne && !selectedVariant.availableForSale)) return null;

  const price = selectedVariant.price;
  const compareAtPrice = selectedVariant.compareAtPrice;
  const hasDiscount =
    compareAtPrice && parseFloat(compareAtPrice.amount) > parseFloat(price.amount);

  return (
    <div
      // Below the nav (z-30 < z-40) so it slides out from behind it.
      className="lg:hidden fixed bottom-0 left-0 right-0 bg-cream border-t border-gold/30 shadow-lg z-30 transition-transform duration-300 motion-reduce:transition-none"
      // With the nav present it already pads for the home indicator. Hidden =
      // pushed fully below the viewport, past the nav's height as well.
      style={{
        bottom: navHeight,
        paddingBottom: navHeight ? undefined : 'env(safe-area-inset-bottom)',
        transform: isVisible ? 'none' : `translateY(calc(100% + ${navHeight}px))`,
      }}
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
            {/* 20px bold counts as large text: terracotta on cream (3.9:1) passes AA. */}
            <span className="text-xl font-bold text-terracotta">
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
