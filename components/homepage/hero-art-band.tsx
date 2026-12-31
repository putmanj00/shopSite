import Image from 'next/image';

/**
 * Botanical mushroom, wildflower, and arched fern-and-twig illustration on a
 * transparent background (1344×768), used on the About page header.
 */
export const CURRENT_HERO_ART = '/assets/images/headers/botanical-hero2-cutout.webp';

/**
 * About page header banner.
 * Keeps the cutout on warm parchment so the brown ink linework and ferns stay
 * crisp, with text beside/below rather than overlapping the illustration.
 */
export function HeroArtStoryBanner({
  eyebrow = 'About Wildenflower',
  heading = 'What we make',
  description = 'We hand-dye every shirt in Northern Kentucky and pick each stone piece ourselves.',
  headingLevel = 'h2',
  priority = false,
}: {
  eyebrow?: string;
  heading?: string;
  description?: string;
  headingLevel?: 'h1' | 'h2';
  priority?: boolean;
}) {
  const HeadingTag = headingLevel;
  return (
    <section className="bg-parchment-deep border-y border-gold/40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 grid items-center gap-8 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <span className="catalog-label text-gold-ink">{eyebrow}</span>
          <HeadingTag className="mt-4 text-3xl md:text-4xl lg:text-[2.6rem] text-forest leading-tight font-heading">
            {heading}
          </HeadingTag>
          <p className="mt-4 text-base sm:text-lg text-ink-brown leading-relaxed max-w-xl">
            {description}
          </p>
        </div>
        <div
          aria-hidden="true"
          className="lg:col-span-6 relative aspect-[1344/768] w-full max-w-[600px] mx-auto"
        >
          <Image
            src={CURRENT_HERO_ART}
            alt=""
            fill
            priority={priority}
            fetchPriority={priority ? 'high' : undefined}
            className="object-contain"
            sizes="(max-width: 1024px) 92vw, 600px"
          />
        </div>
      </div>
    </section>
  );
}
