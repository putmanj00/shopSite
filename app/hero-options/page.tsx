import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { HERO_VARIANT_OPTIONS, heroOptionsAccess } from '@/lib/hero-variant';
import {
  HeroArtEmptyState,
  HeroArtFooterBand,
  HeroArtLaunchSignupBand,
  HeroArtStoryBanner,
} from '@/components/homepage/hero-art-band';

// Preview-only route: evaluate VERCEL_ENV per request so production always 404s.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Hero photo options',
  description:
    'Preview comparison of home hero product-photo options and reuse spots for the botanical hero illustration.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function HeroOptionsPage() {
  if (heroOptionsAccess(process.env.VERCEL_ENV) === 'notFound') {
    notFound();
  }

  return (
    <div className="min-h-screen bg-parchment pb-16">
      {/* Header */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-8 lg:pt-14 lg:pb-10">
        <span className="catalog-label text-gold-ink">Preview only</span>
        <h1 className="mt-4 text-3xl md:text-4xl lg:text-[2.6rem] text-forest font-heading leading-tight">
          Home hero options and illustration reuse
        </h1>
        <p className="mt-3 max-w-2xl text-base sm:text-lg text-ink-brown">
          Option B (three-photo row) is now the default home hero in all environments, and
          the previous illustrated &ldquo;Current hero&rdquo; now lives on the About page.
          Use the links below to preview alternate layouts on preview builds. This page and
          the <code className="text-sm text-forest">?hero=</code> links are disabled in
          production.
        </p>
      </section>

      {/* Part 1: Links to hero variants */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 lg:pb-16">
        <h2 className="text-3xl sm:text-4xl text-forest font-heading mb-6">
          Home hero variants
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {HERO_VARIANT_OPTIONS.map((option) => (
            <li key={option.id}>
              <Link
                href={option.href}
                className="group flex h-full flex-col justify-between rounded-sm border border-gold/50 bg-cream p-5 transition-colors hover:border-primary-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2"
              >
                <div>
                  <span className="text-xs font-semibold uppercase tracking-[0.14em] text-gold-ink">
                    {option.href}
                  </span>
                  <h3 className="mt-2 font-heading text-2xl text-ink-brown group-hover:text-terracotta transition-colors">
                    {option.label}
                  </h3>
                  <p className="mt-2 text-sm text-earth leading-relaxed">{option.summary}</p>
                </div>
                <span className="mt-4 inline-flex items-center text-sm font-semibold text-primary-700 group-hover:text-primary-600">
                  Open preview →
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Part 2: Four live mockups reusing the current hero illustration */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h2 className="text-3xl sm:text-4xl text-forest font-heading">
            Reuse spots for the botanical hero illustration
          </h2>
          <p className="mt-2 max-w-2xl text-base text-ink-brown">
            Spot 1 is now live on the About page. Spots 2–4 remain preview mockups only and
            are not wired into live pages.
          </p>
        </div>

        <div className="space-y-12">
          {/* Reuse 1: Our Story header banner */}
          <div>
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-heading text-2xl text-forest">
                1. About page header banner (live on /about)
              </h3>
              <span className="text-sm text-neutral-600">
                Component: HeroArtStoryBanner (wired into /about via AboutHero)
              </span>
            </div>
            <div className="overflow-hidden rounded-sm border border-gold/50">
              <HeroArtStoryBanner />
            </div>
          </div>

          {/* Reuse 2: Launch signup band background */}
          <div>
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-heading text-2xl text-forest">
                2. &ldquo;Tell me when orders open&rdquo; launch-signup band
              </h3>
              <span className="text-sm text-neutral-600">
                Component: HeroArtLaunchSignupBand (preview form disabled)
              </span>
            </div>
            <div className="overflow-hidden rounded-sm border border-gold/50">
              <HeroArtLaunchSignupBand previewOnly />
            </div>
          </div>

          {/* Reuse 3: Empty collection / 404 illustration */}
          <div>
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-heading text-2xl text-forest">
                3. Empty-collection / 404 illustration
              </h3>
              <span className="text-sm text-neutral-600">
                Component: HeroArtEmptyState (not wired into /not-found or empty categories yet)
              </span>
            </div>
            <div className="overflow-hidden rounded-sm border border-gold/50">
              <HeroArtEmptyState />
            </div>
          </div>

          {/* Reuse 4: Footer top band */}
          <div>
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-heading text-2xl text-forest">
                4. Footer top band
              </h3>
              <span className="text-sm text-neutral-600">
                Component: HeroArtFooterBand (shown above a sample footer strip)
              </span>
            </div>
            <div className="overflow-hidden rounded-sm border border-gold/50">
              <HeroArtFooterBand showFooterPreview />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
