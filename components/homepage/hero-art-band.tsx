import Image from 'next/image';
import { Button } from '@/components/ui/button';

/**
 * Current home hero illustration (botanical mushrooms, wildflowers, and arched
 * fern-and-twig border on transparent background, 1344×768).
 */
export const CURRENT_HERO_ART = '/assets/images/headers/botanical-hero2-cutout.webp';

/**
 * Spot 1: Our Story page header banner.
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

/**
 * Spot 2: "Tell me when orders open" launch-signup band background.
 * Uses the current hero illustration as a soft decorative backdrop behind a
 * dark plum card so headings and form controls keep high contrast.
 */
export function HeroArtLaunchSignupBand({
  heading = 'Tell me when orders open',
  description = "Leave your email and we'll send one email when online orders open. No ongoing newsletter.",
  footnote = "One email when orders open. We won't add you to a mailing list.",
  inputId = 'mockup-launch-email',
  previewOnly = true,
}: {
  heading?: string;
  description?: string;
  footnote?: string;
  inputId?: string;
  previewOnly?: boolean;
}) {
  return (
    <section className="relative overflow-hidden bg-forest py-16 lg:py-20">
      {/* Subtle botanical backdrop centered behind the signup content */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center px-4"
      >
        <div className="relative aspect-[1344/768] w-full max-w-[960px] opacity-20 brightness-150">
          <Image
            src={CURRENT_HERO_ART}
            alt=""
            fill
            className="object-contain"
            sizes="(max-width: 960px) 100vw, 960px"
          />
        </div>
      </div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl rounded-xl border border-gold/30 bg-forest/85 px-6 py-8 sm:px-10 sm:py-10 text-center">
          <h2 className="text-3xl sm:text-4xl text-cream font-heading">{heading}</h2>
          <p className="mt-4 text-base sm:text-lg text-parchment/85">{description}</p>

          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:gap-0">
            <label htmlFor={inputId} className="sr-only">
              Email address
            </label>
            <input
              id={inputId}
              type="email"
              readOnly={previewOnly}
              placeholder="Enter your email"
              className="flex-1 px-5 py-3.5 text-ink-brown bg-parchment rounded-lg sm:rounded-r-none focus:outline-none focus:ring-2 focus:ring-gold"
            />
            <Button
              type="button"
              size="lg"
              disabled={previewOnly}
              className="sm:rounded-l-none"
            >
              Notify me
            </Button>
          </div>

          <p className="mt-4 text-sm text-parchment/75">{footnote}</p>
        </div>
      </div>
    </section>
  );
}

/**
 * Spot 3: Empty-collection / 404 illustration block.
 * Replaces the small cutout on 404 or empty-category states with the full
 * fern-and-mushroom botanical illustration above plain navigation links.
 */
export function HeroArtEmptyState({
  heading = 'Nothing listed here yet',
  description = 'This section has no pieces listed right now, or the link may have moved. Browse what is in stock instead.',
}: {
  heading?: string;
  description?: string;
}) {
  return (
    <section className="bg-parchment px-4 py-12 text-center lg:py-16">
      <div className="max-w-2xl mx-auto">
        <div
          aria-hidden="true"
          className="relative aspect-[1344/768] w-full max-w-[460px] mx-auto"
        >
          <Image
            src={CURRENT_HERO_ART}
            alt=""
            fill
            className="object-contain"
            sizes="(max-width: 640px) 90vw, 460px"
          />
        </div>
        <h2 className="mt-6 font-heading text-3xl text-forest sm:text-4xl">{heading}</h2>
        <p className="mx-auto mt-3 max-w-md text-earth">{description}</p>
        <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
          <Button href="/collections/all" variant="primary">
            Shop all
          </Button>
          <Button href="/" variant="outline">
            Go to the home page
          </Button>
        </div>
      </div>
    </section>
  );
}

/**
 * Spot 4: Footer top band.
 * Sets the botanical illustration on parchment directly above the dark plum
 * footer seam so it frames the bottom of every page cleanly.
 */
export function HeroArtFooterBand({ showFooterPreview = false }: { showFooterPreview?: boolean }) {
  return (
    <div>
      <div className="bg-parchment pt-8 pb-2 border-b border-gold/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div
            aria-hidden="true"
            className="relative aspect-[1344/768] w-full max-w-[540px] mx-auto"
          >
            <Image
              src={CURRENT_HERO_ART}
              alt=""
              fill
              className="object-contain"
              sizes="(max-width: 640px) 92vw, 540px"
            />
          </div>
        </div>
      </div>

      {showFooterPreview && (
        <div className="bg-forest text-parchment/90 py-8 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto grid grid-cols-2 sm:grid-cols-4 gap-6 text-sm">
            <div>
              <p className="catalog-label text-woods-ink mb-3">Shop</p>
              <p className="text-parchment/70">Shop all · Tie-Dye · Jewelry</p>
            </div>
            <div>
              <p className="catalog-label text-woods-ink mb-3">Support</p>
              <p className="text-parchment/70">Contact · Shipping · FAQ</p>
            </div>
            <div>
              <p className="catalog-label text-woods-ink mb-3">Company</p>
              <p className="text-parchment/70">Our Story</p>
            </div>
            <div>
              <p className="catalog-label text-woods-ink mb-3">Location</p>
              <p className="text-parchment/70">Alexandria, KY · Northern Kentucky</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
