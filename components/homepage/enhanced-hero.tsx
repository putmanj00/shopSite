import Image from 'next/image';
import Link from 'next/link';
import { ORDERS_OPEN } from '@/lib/orders-open';

interface CTA {
  label: string;
  href: string;
  variant?: 'primary' | 'secondary';
}

interface EnhancedHeroProps {
  heading: string;
  subheading?: string;
  ctas?: CTA[];
  /** Illustration with a transparent background, so it sits on the page cream. */
  image?: string;
}

/**
 * Picture-first hero (Dec 15). Text never covers the art: phones stack the
 * illustration above the headline and buttons; desktop puts the text left and
 * the art right. The art is a cut-out (paper removed), so picture and text
 * share one parchment background with no visible edge.
 */
const DEFAULT_CTAS: CTA[] = ORDERS_OPEN
  ? [
      { label: 'Shop now', href: '/collections/all', variant: 'primary' },
      { label: 'Our Story', href: '/about', variant: 'secondary' },
    ]
  : [
      { label: 'Browse the collection', href: '/collections/all', variant: 'primary' },
      { label: 'Tell me when orders open', href: '#launch-notify', variant: 'secondary' },
    ];

export default function EnhancedHero({
  heading = 'Handmade tie-dye, leather, jewelry and more from Northern Kentucky.',
  subheading,
  ctas = DEFAULT_CTAS,
  image = '/assets/images/headers/botanical-hero2-cutout.webp',
}: EnhancedHeroProps) {
  return (
    <section data-testid="hero-variant-current" className="bg-parchment">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-10 lg:py-12 grid items-center gap-2 lg:gap-10 lg:grid-cols-[5fr_7fr]">
        {/* Art first in reading order on phones; second column on desktop. */}
        <div className="relative -mx-4 sm:mx-0 aspect-[1344/768] lg:order-2">
          <Image
            src={image}
            alt=""
            fill
            className="object-contain"
            priority
            fetchPriority="high"
            sizes="(min-width: 1024px) 58vw, 100vw"
          />
        </div>

        <div className="text-center lg:text-left lg:order-1">
          <h1 className="text-3xl md:text-4xl lg:text-[2.6rem] font-bold text-forest leading-tight mb-6 font-heading">
            {heading}
          </h1>

          {subheading && (
            <p className="text-base md:text-lg text-ink-brown mb-8 max-w-md mx-auto lg:mx-0">
              {subheading}
            </p>
          )}

          {ctas && ctas.length > 0 && (
            <div className="flex flex-col sm:flex-row gap-4 sm:justify-center lg:justify-start">
              {ctas.map((cta, index) => (
                <Link
                  key={index}
                  href={cta.href}
                  className={`
                    inline-flex items-center justify-center px-8 py-4 text-base font-semibold rounded-lg transition-all hover:scale-105
                    ${cta.variant === 'secondary'
                      ? 'border-2 border-forest text-forest hover:bg-forest hover:text-cream'
                      : 'bg-primary-600 text-cream hover:bg-primary-700'
                    }
                  `}
                >
                  {cta.label}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
