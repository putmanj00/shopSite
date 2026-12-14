import Image from 'next/image';
import Link from 'next/link';
import { FREE_SHIPPING_THRESHOLD } from '@/lib/shipping';

interface CTA {
  label: string;
  href: string;
  variant?: 'primary' | 'secondary';
}

interface EnhancedHeroProps {
  heading: string;
  subheading?: string;
  ctas?: CTA[];
  backgroundImage?: string;
  backgroundVideo?: string;
  overlayOpacity?: number;
}

export default function EnhancedHero({
  heading = 'Tie-dye, leather and jewelry we make in Northern Kentucky, plus crystals.',
  subheading,
  ctas = [
    { label: 'Shop now', href: '/collections/all', variant: 'primary' },
    { label: 'Our Story', href: '/about', variant: 'secondary' },
  ],
  backgroundImage = '/images/hero-background.png',
  backgroundVideo,
  overlayOpacity = 50,
}: EnhancedHeroProps) {
  return (
    <section className="relative min-h-[600px] lg:min-h-[700px] flex items-center">
      {/* Background */}
      {backgroundVideo ? (
        <video
          autoPlay
          loop
          muted
          playsInline
          className="absolute inset-0 w-full h-full object-cover"
          aria-hidden="true"
        >
          <source src={backgroundVideo} type="video/mp4" />
        </video>
      ) : backgroundImage ? (
        <Image
          src={backgroundImage}
          alt=""
          fill
          className="object-cover"
          priority
          fetchPriority="high"
          sizes="100vw"
        />
      ) : (
        // Fallback gradient — Deep Woods register
        <div
          className="absolute inset-0 bg-gradient-to-br from-[#1E3B30] via-[#163027] to-[#1E3B30]"
          aria-hidden="true"
        />
      )}

      {/* Overlay — forest, never black (Deep Woods) */}
      <div
        className="absolute inset-0 bg-forest"
        style={{ opacity: overlayOpacity / 100 }}
        aria-hidden="true"
      />

      {/* Bottom edge: a plain fade into the parchment section below.
          No line, border or flower strip between hero and category cards. */}
      <div
        className="absolute inset-x-0 bottom-0 h-24 md:h-32 bg-gradient-to-b from-transparent to-parchment pointer-events-none"
        aria-hidden="true"
      />

      {/* Content — parchment card floating left */}
      <div className="relative z-10 container mx-auto px-4 py-16 md:py-24">
        <div className="max-w-xl bg-parchment/90 backdrop-blur-sm border border-gold/50 rounded-2xl shadow-xl p-8 md:p-10">
          <span className="catalog-label text-ink-brown/80">The Wildenflower Field Journal</span>
          <h1 className="mt-4 text-3xl md:text-4xl font-bold text-forest leading-tight mb-6 font-heading">
            {heading}
          </h1>

          {subheading && (
            <p className="text-base md:text-lg text-ink-brown mb-8 max-w-md">
              {subheading}
            </p>
          )}

          {ctas && ctas.length > 0 && (
            <div className="flex flex-col sm:flex-row gap-4">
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

          <p className="mt-8 text-sm text-ink-brown/80">
            Free shipping over ${FREE_SHIPPING_THRESHOLD}. Lifetime repair on leather, tie-dye, and jewelry.
          </p>
        </div>
      </div>
    </section>
  );
}
