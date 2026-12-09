'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import type { ShopifyProduct } from '@/types/shopify';
import { swipeTarget } from '@/lib/swipe';

interface ImageGalleryProps {
  product: ShopifyProduct;
}

export default function ImageGallery({ product }: ImageGalleryProps) {
  const images = product.images.edges.map((edge) => edge.node);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [isZoomed, setIsZoomed] = useState(false);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  // A swipe ends with a synthetic click on mobile; skip that click so a swipe doesn't also toggle zoom.
  const suppressClick = useRef(false);

  if (images.length === 0) {
    return (
      <div className="aspect-square bg-parchment rounded-lg flex items-center justify-center">
        <span className="text-sage-ink text-lg">No image available</span>
      </div>
    );
  }

  const selectedImage = images[selectedImageIndex];

  return (
    <div className="space-y-4">
      {/* Main Image */}
      <div
        className="relative aspect-square bg-cream border border-gold/25 rounded-lg overflow-hidden cursor-zoom-in group"
        style={{ touchAction: 'pan-y' }}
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
          setIsZoomed(false);
        }}
        onClick={() => {
          if (suppressClick.current) {
            suppressClick.current = false;
            return;
          }
          setIsZoomed(!isZoomed);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setIsZoomed(!isZoomed);
          }
        }}
        role="button"
        tabIndex={0}
        aria-pressed={isZoomed}
        aria-label={isZoomed ? 'Zoom out of image' : 'Zoom in on image'}
      >
        <Image
          src={selectedImage.url}
          alt={selectedImage.altText || product.title}
          fill
          className={`object-contain transition-transform duration-300 ${isZoomed ? 'scale-150' : 'scale-100'
            } group-hover:scale-110`}
          sizes="(max-width: 1024px) 100vw, 50vw"
          priority={selectedImageIndex === 0}
          fetchPriority={selectedImageIndex === 0 ? 'high' : undefined}
        />
        {isZoomed && (
          <div className="absolute inset-0 flex items-center justify-center bg-forest/10 pointer-events-none">
            <span className="text-white bg-forest px-4 py-2 rounded-lg text-sm">
              Click to zoom out
            </span>
          </div>
        )}
      </div>

      {/* Thumbnail Grid */}
      {images.length > 1 && (
        <div className="grid grid-cols-4 gap-2 sm:gap-4">
          {images.map((image, index) => (
            <button
              key={index}
              onClick={() => {
                setSelectedImageIndex(index);
                setIsZoomed(false);
              }}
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
    </div>
  );
}
