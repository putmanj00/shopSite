'use client';

import { useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import type { ShopifyProduct } from '@/types/shopify';
import { swipeTarget } from '@/lib/swipe';
import { lightboxSlides } from '@/lib/lightbox-slides';

// Fetched on first open only: keeps the lightbox out of the product page's
// initial JS so LCP is unaffected.
const ProductLightbox = dynamic(() => import('./product-lightbox'), { ssr: false });

interface ImageGalleryProps {
  product: ShopifyProduct;
}

export default function ImageGallery({ product }: ImageGalleryProps) {
  const images = product.images.edges.map((edge) => edge.node);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  // undefined = lightbox closed; a number = open on that photo.
  const [lightboxIndex, setLightboxIndex] = useState<number | undefined>(undefined);
  const [lightboxLoaded, setLightboxLoaded] = useState(false);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  // A swipe ends with a synthetic click on mobile; skip that click so a swipe doesn't also open the lightbox.
  const suppressClick = useRef(false);
  const slides = useMemo(
    () => lightboxSlides(product.images.edges.map((edge) => edge.node), product.title),
    [product]
  );

  if (images.length === 0) {
    return (
      <div className="aspect-square bg-parchment rounded-lg flex items-center justify-center">
        <span className="text-sage-ink text-lg">No image available</span>
      </div>
    );
  }

  const selectedImage = images[selectedImageIndex];

  const openLightbox = () => {
    setLightboxLoaded(true);
    setLightboxIndex(selectedImageIndex);
  };

  const onLightboxIndex = (index: number | undefined) => {
    setLightboxIndex(index);
    // Leave the page gallery on the photo the customer was last viewing.
    if (index !== undefined) setSelectedImageIndex(index);
  };

  return (
    <div className="space-y-4">
      {/* Main Image: tap or click opens the full-screen zoomable viewer */}
      <button
        type="button"
        className="relative block w-full aspect-square bg-cream border border-gold/25 rounded-lg overflow-hidden cursor-zoom-in group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
        style={{ touchAction: 'pan-y' }}
        aria-haspopup="dialog"
        aria-label={`Enlarge photo ${selectedImageIndex + 1} of ${images.length}`}
        onTouchStart={(e) => {
          const t = e.touches[0];
          touchStart.current = { x: t.clientX, y: t.clientY };
          suppressClick.current = false; // a swipe doesn't always fire a click; never swallow the next real tap
        }}
        onTouchEnd={(e) => {
          const start = touchStart.current;
          touchStart.current = null;
          if (!start) return;
          const t = e.changedTouches[0];
          const next = swipeTarget(t.clientX - start.x, t.clientY - start.y, selectedImageIndex, images.length);
          if (next === null) return;
          suppressClick.current = true;
          setSelectedImageIndex(next);
        }}
        onClick={() => {
          if (suppressClick.current) {
            suppressClick.current = false;
            return;
          }
          openLightbox();
        }}
      >
        <Image
          src={selectedImage.url}
          alt={selectedImage.altText || product.title}
          fill
          className="object-contain"
          // Phones: the slot is the page width minus px-4 gutters (1-col
          // below lg). On >=2.5dppx phones it is under-declared by 0.66 to cap
          // fetched density at ~2x, same as product-card (#153): 412px @2.625
          // picks w=750 instead of w=1200 (316 KB). Zoom detail comes from
          // the lightbox's own full-res srcSet, not this rendition.
          // Tablet/desktop clauses unchanged.
          sizes="(max-width: 640px) and (min-resolution: 2.5dppx) calc((100vw - 2rem) * 0.66), (max-width: 640px) calc(100vw - 2rem), (max-width: 1024px) 100vw, 50vw"
          priority={selectedImageIndex === 0}
          fetchPriority={selectedImageIndex === 0 ? 'high' : undefined}
        />
        <span
          aria-hidden="true"
          className="absolute bottom-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-cream/90 text-forest shadow-sm ring-1 ring-gold/30 transition-transform group-hover:scale-110 motion-reduce:transition-none"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="7" />
            <path d="M21 21l-4.35-4.35M11 8v6M8 11h6" />
          </svg>
        </span>
      </button>

      {/* Thumbnail Grid */}
      {images.length > 1 && (
        <div className="grid grid-cols-4 gap-2 sm:gap-4">
          {images.map((image, index) => (
            <button
              key={index}
              type="button"
              aria-label={`Show photo ${index + 1} of ${images.length}`}
              aria-current={index === selectedImageIndex ? 'true' : undefined}
              onClick={() => setSelectedImageIndex(index)}
              className={`relative aspect-square rounded-md overflow-hidden transition-all ${index === selectedImageIndex
                  ? 'ring-2 ring-forest ring-offset-2'
                  : 'ring-1 ring-gold/30 hover:ring-gold/60'
                }`}
            >
              <Image
                src={image.url}
                alt={image.altText || `${product.title} - Image ${index + 1}`}
                fill
                className="object-cover"
                sizes="(max-width: 640px) 25vw, 12vw"
              />
            </button>
          ))}
        </div>
      )}

      {/* Image Counter */}
      {images.length > 1 && (
        <p className="text-center text-sm text-sage-ink">
          {selectedImageIndex + 1} / {images.length}
        </p>
      )}

      {lightboxLoaded && (
        <ProductLightbox
          slides={slides}
          index={lightboxIndex}
          setIndex={onLightboxIndex}
          title={product.title}
        />
      )}
    </div>
  );
}
