'use client';

import Image from 'next/image';
import Link from 'next/link';
import type { ShopifyProduct } from '@/types/shopify';
import { isProductOnSale } from '@/lib/shopify-helpers';
import { normalizeVendor } from '@/lib/product-filters';
import { parseEntry, formatEntryNo, soldStateLabel } from '@/lib/product-entry';
import Price from '@/components/price';
import { useQuickViewStore } from '@/lib/quick-view-store';
import WishlistButton from './wishlist-button';

interface ProductCardProps {
  product: ShopifyProduct;
  /**
   * 'lcp' = likely LCP image (preload + fetchpriority=high; use on at most one
   * card). Other cards stay lazy: an eager card that is offscreen on a 1-col
   * phone grid splits Slow-4G bandwidth with the LCP image.
   */
  loadHint?: 'lcp';
  /**
   * Phone grid columns (below sm). 2 = the collection grid's two-up layout:
   * half-width slot sizes and compact text. Other grids stay one column.
   */
  phoneColumns?: 1 | 2;
}

// Phones: the slot is the grid width (100vw minus px-4 gutters), or half of
// it minus the gap-x-3 for two-up. On >=2.5dppx phones the slot is
// under-declared by 0.66 to cap fetched density at ~2x (#153): one-up 412px
// @2.625 picks w=750 instead of w=1200; two-up picks ~w=384. Tablet/desktop
// clauses unchanged. Cold Slow-4G collection LCP is bandwidth-bound here.
const CARD_SIZES = {
  1: '(max-width: 640px) and (min-resolution: 2.5dppx) calc((100vw - 2rem) * 0.66), (max-width: 640px) calc(100vw - 2rem), (max-width: 1024px) 50vw, 33vw',
  2: '(max-width: 640px) and (min-resolution: 2.5dppx) calc((50vw - 1.375rem) * 0.66), (max-width: 640px) calc(50vw - 1.375rem), (max-width: 1024px) 50vw, 33vw',
} as const;

export default function ProductCard({ product, loadHint, phoneColumns = 1 }: ProductCardProps) {
  const twoUp = phoneColumns === 2;
  const { openQuickView } = useQuickViewStore();
  const firstImage = product.images.edges[0]?.node;
  const minPrice = product.priceRange.minVariantPrice;
  const compareAtPrice = product.compareAtPriceRange.minVariantPrice;
  const onSale = isProductOnSale(product);

  // Entry model — nullable; renders sanely when a product has no metafields.
  const entry = parseEntry(product);
  const entryLabel = formatEntryNo(entry.entryNo);
  const soldOut = !product.availableForSale;

  // Stretched-link card (Modern Web Guidance: card): the title is the only
  // link and its ::after covers the card, so wishlist and quick view are
  // siblings rather than buttons nested inside a link.
  return (
    <article className="group relative flex h-full flex-col text-left">
      {/* Plate — the photograph sits directly on the page, no card box (concept 05). */}
      <div className="relative aspect-[4/5] overflow-hidden rounded-md bg-parchment-deep">
        {firstImage && (
          <Image
            src={firstImage.url}
            alt={firstImage.altText || product.title}
            fill
            className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            sizes={CARD_SIZES[phoneColumns]}
            preload={loadHint === 'lcp'}
            fetchPriority={loadHint === 'lcp' ? 'high' : undefined}
          />
        )}

        {onSale && !soldOut && (
          <span className="absolute right-3 top-3 rounded-full bg-dusty-rose px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-white">
            Sale
          </span>
        )}

        <div className="absolute right-2 top-2 z-20">
          <WishlistButton product={product} />
        </div>

        {/* Quick View — mouse/trackpad only. On touch an invisible button still
            caught taps on the photo and opened the modal instead of the page,
            so it is not rendered there; tapping the card opens the entry. */}
        <button
          type="button"
          onClick={() => openQuickView(product)}
          className="absolute bottom-4 left-1/2 z-20 hidden -translate-x-1/2 translate-y-2 rounded-lg bg-white/95 px-4 py-2 text-sm font-semibold text-ink-brown opacity-0 shadow-lg transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 hover:bg-white focus-visible:translate-y-0 focus-visible:opacity-100 focus:outline-none focus:ring-2 focus:ring-terracotta focus:ring-offset-2 [@media(hover:hover)_and_(pointer:fine)]:block"
          aria-label={`Quick view ${product.title}`}
        >
          Quick View
        </button>
      </div>

      {/* Entry body — no white box; text sits on the page. */}
      <div className="flex flex-grow flex-col gap-1.5 px-1 pt-3">
        {entryLabel && (
          <span className="text-[11px] uppercase tracking-[0.2em] text-gold-ink">
            Entry {entryLabel}
          </span>
        )}
        <h3
          className={`font-heading font-semibold leading-tight text-ink-brown group-hover:text-terracotta ${
            twoUp ? 'text-base sm:text-xl' : 'text-xl'
          }`}
        >
          <Link
            href={`/products/${product.handle}`}
            className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-terracotta focus-visible:after:ring-offset-2"
          >
            {product.title}
          </Link>
        </h3>
        {entry.technique && (
          <p className={`italic text-earth/80 ${twoUp ? 'text-xs sm:text-sm' : 'text-sm'}`}>{entry.technique}</p>
        )}

        <div className="mt-1 flex items-baseline gap-2">
          {soldOut ? (
            <span className="text-sm font-medium uppercase tracking-[0.1em] text-rose-ink">
              {soldStateLabel(entry)}
            </span>
          ) : (
            <>
              <span className={`font-heading font-semibold text-ink-brown ${twoUp ? 'text-base sm:text-xl' : 'text-xl'}`}>
                <Price amount={minPrice.amount} currencyCode={minPrice.currencyCode} />
              </span>
              {onSale && parseFloat(compareAtPrice.amount) > 0 && (
                <span className="text-sm text-earth/60 line-through">
                  <Price
                    amount={compareAtPrice.amount}
                    currencyCode={compareAtPrice.currencyCode}
                  />
                </span>
              )}
            </>
          )}
        </div>

        {/* Maker line — only when no technique already carries the craft story. */}
        {!entry.technique && product.vendor && (
          <p className="mt-1 text-[11px] uppercase tracking-[0.18em] text-earth/60">
            {normalizeVendor(product.vendor)}
          </p>
        )}
      </div>
    </article>
  );
}
