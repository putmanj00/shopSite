'use client';

import Image from 'next/image';
import Link from 'next/link';
import type { ShopifyProduct } from '@/types/shopify';
import { isProductOnSale } from '@/lib/shopify-helpers';
import { normalizeVendor } from '@/lib/product-filters';
import { parseEntry, soldStateLabel, isOneOfOne, formatMakerAttribution } from '@/lib/product-entry';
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
  const soldOut = !product.availableForSale;
  const oneOfOne = isOneOfOne(entry);
  const cardMaker = formatMakerAttribution(
    entry,
    !entry.technique && product.vendor ? normalizeVendor(product.vendor) : null
  );

  // Stretched-link card (Modern Web Guidance: card): the title is the only
  // link and its ::after covers the card, so wishlist and quick view are
  // siblings rather than buttons nested inside a link.
  return (
    <article className="group relative flex h-full flex-col text-left">
      {/* Plate — the photograph sits directly on the page, no card box (concept 05). */}
      <div className="relative aspect-[4/5] overflow-hidden rounded-sm bg-parchment-deep">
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
          <span className="absolute left-3 top-3 rounded-full bg-primary-600 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-cream">
            Sale
          </span>
        )}

        <div className="absolute right-1.5 top-1.5 z-20">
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
        <h3
          className={`font-heading font-semibold leading-tight text-ink-brown group-hover:text-terracotta ${
            twoUp ? 'text-base sm:text-xl' : 'text-xl'
          }`}
        >
          <Link
            href={`/products/${product.handle}`}
            className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:rounded-sm focus-visible:after:ring-2 focus-visible:after:ring-terracotta focus-visible:after:ring-offset-2"
          >
            {product.title}
          </Link>
        </h3>
        {entry.technique && (
          <p className={`italic text-earth ${twoUp ? 'text-xs sm:text-sm' : 'text-sm'}`}>{entry.technique}</p>
        )}

        <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1">
          {/* A sold one-of-a-kind piece shows no price; a sold-out small run
              keeps its price beside "Sold out" (it can come back). */}
          {!(soldOut && oneOfOne) && (
            <>
              <span className={`font-heading font-semibold text-ink-brown ${twoUp ? 'text-base sm:text-xl' : 'text-xl'}`}>
                <Price amount={minPrice.amount} currencyCode={minPrice.currencyCode} />
              </span>
              {onSale && !soldOut && parseFloat(compareAtPrice.amount) > 0 && (
                <span className="text-sm text-neutral-600 line-through">
                  <Price
                    amount={compareAtPrice.amount}
                    currencyCode={compareAtPrice.currencyCode}
                  />
                </span>
              )}
            </>
          )}
          {soldOut && (
            <span className="text-sm font-medium uppercase tracking-[0.1em] text-rose-ink">
              {soldStateLabel(entry)}
            </span>
          )}
        </div>

        {/* Maker line — always shown when custom.maker is set; otherwise only when
            no technique already carries the craft story. */}
        {cardMaker && (
          <p className="mt-1 text-[11px] uppercase tracking-[0.18em] text-neutral-600">
            {cardMaker}
          </p>
        )}
      </div>
    </article>
  );
}
