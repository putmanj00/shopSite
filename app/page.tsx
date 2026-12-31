import type { Metadata } from 'next';
import { Suspense } from 'react';
import { onlineStoreSchema, organizationSchema } from '@/lib/structured-data';
import { ORDERS_OPEN } from '@/lib/orders-open';
import { getShopProducts } from '@/lib/shopify-helpers';
import {
  isHeroPreviewEnabled,
  parseHeroVariant,
  pickHeroProducts,
} from '@/lib/hero-variant';
import EnhancedHero from '@/components/homepage/enhanced-hero';
import HeroPhotoVariant, { type HeroCTA } from '@/components/homepage/hero-photo-variants';
import { BotanicalDivider } from '@/components/ui/botanical-divider';
import CategoryCards from '@/components/homepage/category-cards';
import FeaturedProducts from '@/components/featured-products';
import BrandStory from '@/components/homepage/brand-story';
import FindUsInTheWild from '@/components/homepage/find-us-in-the-wild';
import InstagramGallery from '@/components/homepage/instagram-gallery';
import NewsletterSignup from '@/components/homepage/newsletter-signup';
import ProductCardSkeleton from '@/components/product-card-skeleton';
import PersonalizedRecommendations from '@/components/homepage/personalized-recommendations';

// Featured Products reads Shopify at render time; without this the homepage is
// fully static and the product grid stays frozen at build. Match collections.
export const revalidate = 300;

export const metadata: Metadata = {
  alternates: { canonical: '/' },
};

function FeaturedProductsSkeleton() {
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
      <div className="mb-8 flex items-center justify-between">
        <div className="h-10 w-64 animate-pulse rounded bg-neutral-300"></div>
        <div className="h-6 w-24 animate-pulse rounded bg-neutral-300"></div>
      </div>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <ProductCardSkeleton key={i} />
        ))}
      </div>
    </section>
  );
}


interface HomePageProps {
  searchParams?: Promise<{ hero?: string | string[] }>;
}

export default async function Home({ searchParams }: HomePageProps) {
  const heroCtas: HeroCTA[] = ORDERS_OPEN
    ? [
        { label: 'Shop now', href: '/collections/all', variant: 'primary' },
        { label: 'Our Story', href: '/about', variant: 'secondary' },
      ]
    : [
        { label: 'Browse the collection', href: '/collections/all', variant: 'primary' },
        { label: 'Tell me when orders open', href: '#launch-notify', variant: 'secondary' },
      ];

  // Never read searchParams in production so prod always renders the current
  // hero and keeps static/ISR behavior unchanged.
  const rawHeroParam =
    isHeroPreviewEnabled(process.env.VERCEL_ENV) && searchParams
      ? (await searchParams).hero
      : undefined;
  const heroVariant = parseHeroVariant(rawHeroParam, process.env.VERCEL_ENV);

  let heroProducts: Awaited<ReturnType<typeof getShopProducts>> = [];
  if (heroVariant !== 'current') {
    try {
      const pool = await getShopProducts({ sortKey: 'BEST_SELLING' }, 60);
      heroProducts = pickHeroProducts(pool, heroVariant);
    } catch (error) {
      console.error('Error loading hero preview products:', error);
    }
  }

  return (
    <div className="min-h-screen bg-parchment">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(onlineStoreSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }}
      />

      {/* Hero: picture first, text never over the art */}
      {heroVariant !== 'current' && heroProducts.length > 0 ? (
        <HeroPhotoVariant
          variant={heroVariant}
          products={heroProducts}
          ctas={heroCtas}
        />
      ) : (
        <EnhancedHero
          heading="Handmade tie-dye, leather, jewelry and more from Northern Kentucky."
          ctas={heroCtas}
        />
      )}

      {/* Category Cards */}
      <CategoryCards />

      {/* One divider only: this is the one parchment-to-parchment join on the page.
          Elsewhere the section colour change already separates sections. */}
      {/* Whole strip, never cropped: edge to edge on phones (largest that fits). */}
      <BotanicalDivider
        variant="wildflower-meadow"
        heightClassName="h-12 sm:h-28 lg:h-32"
        imageClassName="object-contain"
      />

      {/* Personalized Recommendations (Client-side only) */}
      <div>
        <PersonalizedRecommendations />
      </div>

      {/* Featured Products */}
      <Suspense fallback={<FeaturedProductsSkeleton />}>
        <FeaturedProducts />
      </Suspense>

      {/* Brand Story */}
      <div id="brand-story">
        <BrandStory />
      </div>


      {/* Markets and events — upcoming markets */}
      <FindUsInTheWild />

      {/* Instagram Gallery */}
      <InstagramGallery />

      {/* Newsletter Signup */}
      <NewsletterSignup />
    </div>
  );
}
