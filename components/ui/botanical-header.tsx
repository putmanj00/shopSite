'use client';

import React from 'react';
import Image from 'next/image';

interface BotanicalHeaderProps {
  variant?: 'large' | 'small' | 'faq' | 'blog' | 'about';
  className?: string;
}

const HEADER_ASSETS = {
  large: '/assets/images/headers/botanical-header-large.png',
  // Cut-out (paper removed, Dec 15) so the art sits on the page cream like the home hero.
  small: '/assets/images/headers/botanical-header-small-cutout.webp',
  faq: '/assets/images/headers/botanical-header-faq.png',
  blog: '/assets/images/headers/botanical-header-blog.png',
  about: '/assets/images/headers/botanical-header-large-about.png',
};

const ASPECT_RATIOS = {
  large: 1408 / 768, // ~1.83
  small: 1169 / 360, // 3.25
  faq: 1170 / 400,   // 2.925
  blog: 1170 / 480,  // 2.4375
  about: 1408 / 768, // ~1.83 (same as large)
};

/** Variants whose art has a transparent background: no box, contained, smaller on phones. */
const CUTOUT = new Set(['small']);

export function BotanicalHeader({ variant = 'large', className = '' }: BotanicalHeaderProps) {
  const ratio = ASPECT_RATIOS[variant] || ASPECT_RATIOS.large;
  const cutout = CUTOUT.has(variant);

  return (
    <div
      aria-hidden="true"
      className={`w-full overflow-hidden mx-auto ${
        cutout ? 'max-w-[340px] sm:max-w-[600px]' : 'max-w-[800px] bg-[#e6e2da]'
      } ${className}`}
      style={{ aspectRatio: `${ratio}` }}
    >
      <div className="relative w-full h-full">
        {/* Decorative: empty alt so screen readers skip it. */}
        <Image
          src={HEADER_ASSETS[variant]}
          alt=""
          fill
          priority
          sizes={cutout ? '(max-width: 640px) 340px, 600px' : '(max-width: 800px) 100vw, 800px'}
          className={cutout ? 'object-contain' : 'object-cover'}
        />
      </div>
    </div>
  );
}
