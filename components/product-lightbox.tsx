'use client';

// Loaded via next/dynamic from image-gallery.tsx on first open only, so this
// module and its CSS cost the product page nothing until a photo is tapped.
import Lightbox from 'yet-another-react-lightbox-lite';
import 'yet-another-react-lightbox-lite/styles.css';
import type { LightboxSlide } from '@/lib/lightbox-slides';

interface ProductLightboxProps {
  slides: LightboxSlide[];
  index: number | undefined;
  setIndex: (index: number | undefined) => void;
  title: string;
}

export default function ProductLightbox({ slides, index, setIndex, title }: ProductLightboxProps) {
  return (
    <Lightbox
      slides={slides}
      index={index}
      setIndex={setIndex}
      zoom={{ maxZoom: 4 }}
      labels={{
        Lightbox: `${title} photos`,
        Close: 'Close photo viewer',
        Previous: 'Previous photo',
        Next: 'Next photo',
        'Photo gallery': `${title} photos`,
        '{index} of {total}': 'Photo {index} of {total}',
      }}
      slots={{
        portal: {
          style: {
            '--yarll__backdrop_color': 'var(--color-forest-deep)',
            '--yarll__button_color': 'var(--color-cream)',
            '--yarll__button_color_active': 'var(--color-gold)',
            '--yarll__button_focus_outline': '2px solid var(--color-gold)',
          },
        },
      }}
    />
  );
}
