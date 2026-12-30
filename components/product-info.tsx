'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { ShopifyProduct, ShopifyProductVariant } from '@/types/shopify';
import { normalizeVendor } from '@/lib/product-filters';
import { productFacets } from '@/lib/category-filters';

import { parseEntry, isOneOfOne, soldStateLabel } from '@/lib/product-entry';
import { applyLiveAvailability } from '@/lib/live-availability';
import { useLiveAvailability } from '@/lib/hooks/use-live-availability';
import TeeMeasurements from '@/components/tee-measurements';
import Price from '@/components/price';
import VariantSelector from '@/components/variant-selector';
import ProductProvenance from '@/components/product-provenance';
import AddToCartButton from '@/components/add-to-cart-button';
import WishlistButton from '@/components/wishlist-button';
import SizeGuideModal from '@/components/size-guide-modal';
import { hasKidsSize } from '@/lib/shirt-measurements';
import SocialShareButtons from '@/components/social-share-buttons';
import StickyAddToCart from '@/components/sticky-add-to-cart';

interface ProductInfoProps {
  product: ShopifyProduct;
}

export default function ProductInfo({ product }: ProductInfoProps) {
  const cachedVariants = product.variants.edges.map(edge => edge.node);
  const [selectedId, setSelectedId] = useState(cachedVariants[0].id);
  // The page is ISR-cached; Shopify's live availableForSale wins once it
  // arrives, so a piece that sold after this page was rendered is never
  // offered (label + disabled button) even before the cache refreshes.
  const live = useLiveAvailability(product.handle);
  const variants = applyLiveAvailability(cachedVariants, live);
  const selectedVariant = variants.find(v => v.id === selectedId) ?? variants[0];
  const setSelectedVariant = (v: ShopifyProductVariant) => setSelectedId(v.id);
  const shopAvailableHref = product.productType
    ? `/collections/all?type=${encodeURIComponent(product.productType)}`
    : '/collections/all';
  const [showSizeGuide, setShowSizeGuide] = useState(false);

  // Entry model — nullable; a one-of-one states its facts (no pickers), a
  // small-run keeps variant chips. Empty entry → renders as before (fallback).
  const entry = parseEntry(product);
  const oneOfOne = isOneOfOne(entry);
  // A sold one-of-a-kind piece (every variant): no price, and point at what
  // is for sale. A sold-out small run keeps its price (it can come back).
  const productSold = oneOfOne && variants.every(v => !v.availableForSale);
  const facets = productFacets(product.tags, product.productType);

  // Determine if this product type should show size guide
  const productType = product.productType?.toLowerCase() || '';
  // The size guide is an adult chart: never on youth, toddler or baby sizes.
  const showSizeGuideButton =
    !hasKidsSize(product.tags) && (
    productType.includes('apparel') ||
    productType.includes('clothing') ||
    productType.includes('tie-dye') ||
    productType.includes('shirt') ||
    productType.includes('hoodie') ||
    productType.includes('jewelry') ||
    productType.includes('ring') ||
    productType.includes('bracelet'));

  const price = selectedVariant.price;
  const compareAtPrice = selectedVariant.compareAtPrice;
  const hasDiscount =
    compareAtPrice && parseFloat(compareAtPrice.amount) > parseFloat(price.amount);

  return (
    <div className="space-y-6" data-testid="product-info">
      {/* Product Title */}
      <div>
        <h1 className="text-3xl sm:text-4xl font-bold text-ink-brown mb-2">{product.title}</h1>
        {product.vendor && (
          <p className="catalog-label text-ink-brown">by {normalizeVendor(product.vendor)}</p>
        )}
      </div>

      {/* Price — hidden once the piece has sold (James, 2026-12-29). */}
      {!productSold && (
        <div className="border-t border-b border-gold/30 py-4">
          <div className="flex items-baseline gap-3">
            <span className="text-3xl font-bold text-terracotta">
              <Price amount={price.amount} currencyCode={price.currencyCode} />
            </span>
            {hasDiscount && compareAtPrice && (
              <>
                <span className="text-xl text-sage-ink line-through">
                  <Price
                    amount={compareAtPrice.amount}
                    currencyCode={compareAtPrice.currencyCode}
                  />
                </span>
                <span className="bg-primary-600 px-3 py-1 rounded-full text-sm font-semibold text-cream">
                  {Math.round(
                    ((parseFloat(compareAtPrice.amount) - parseFloat(price.amount)) /
                      parseFloat(compareAtPrice.amount)) *
                      100
                  )}
                  % OFF
                </span>
              </>
            )}
          </div>
        </div>
      )}

      {/* Stock Status */}
      <div data-testid="stock-status">
        {selectedVariant.availableForSale ? (
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-sage rounded-full"></div>
            <span className="text-forest font-medium">
              {oneOfOne ? 'Available · one of one' : 'Available'}
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-earth rounded-full"></div>
            <span className="text-rose-ink font-medium">{soldStateLabel(entry)}</span>
          </div>
        )}
      </div>
      {productSold && (
        <p className="mt-3">
          <Link
            href={shopAvailableHref}
            data-testid="shop-available"
            className="font-medium text-ink-brown underline decoration-gold/50 underline-offset-4 hover:text-terracotta hover:decoration-terracotta"
          >
            {product.productType
              ? `Shop available ${product.productType}`
              : 'Shop available pieces'}
          </Link>
        </p>
      )}

      {/* Variant Selector — one-of-one pieces state facts, they don't offer choices. */}
      {variants.length > 1 && !oneOfOne && (
        <VariantSelector
          variants={variants}
          selectedVariant={selectedVariant}
          onVariantChange={setSelectedVariant}
        />
      )}

      {/* Size Guide Link */}
      {showSizeGuideButton && (
        <button
          onClick={() => setShowSizeGuide(true)}
          className="text-sm text-forest hover:text-forest/80 font-medium underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-offset-2 rounded"
        >
          View Size Guide
        </button>
      )}

      {/* Tee measurements (laid flat), from the blank maker's chart. */}
      <TeeMeasurements tags={product.tags} />

      {/* Provenance — the entry's facts, above the CTA (concept note 10). */}
      <ProductProvenance entry={entry} variant={selectedVariant} oneOfOne={oneOfOne} />

      {/* Actions */}
      <div className="flex gap-4 items-center">
        <AddToCartButton
          variant={selectedVariant}
          id="main-add-to-cart"
          title={product.title}
          oneOfOne={oneOfOne}
          soldLabel={soldStateLabel(entry)}
        />
        <WishlistButton product={product} className="flex-none" />
      </div>

      {/* Browse similar — the product facets, each a link to its filtered
          category. Raw Shopify tags (group:value) never render. */}
      {facets.length > 0 && (
        <div className="border-t border-gold/30 pt-6">
          <p id="catalogued-under" className="catalog-label text-gold-ink mb-2">
            Browse similar
          </p>
          <ul
            className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-ink-brown"
            aria-labelledby="catalogued-under"
          >
            {facets.map((facet, i) => (
              <li key={facet.href} className="flex items-center gap-3">
                {i > 0 && (
                  <span aria-hidden="true" className="text-gold">
                    ·
                  </span>
                )}
                <Link
                  href={facet.href}
                  className="underline decoration-gold/50 underline-offset-4 hover:text-terracotta hover:decoration-terracotta"
                  aria-label={`${facet.group}: ${facet.label}`}
                >
                  {facet.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Social Share */}
      <div className="border-t border-gold/30 pt-6">
        <SocialShareButtons title={product.title} description={product.description} />
      </div>

      {/* Size Guide Modal */}
      <SizeGuideModal
        isOpen={showSizeGuide}
        onClose={() => setShowSizeGuide(false)}
        productType={product.productType}
      />

      {/* Sticky Add to Cart (Mobile) */}
      <StickyAddToCart
        product={product}
        selectedVariant={selectedVariant}
        oneOfOne={oneOfOne}
        soldLabel={soldStateLabel(entry)}
      />
    </div>
  );
}
