import Image from 'next/image';
import Link from 'next/link';
import Price from '@/components/price';
import type { HeroProductCandidate, ProductHeroVariant } from '@/lib/hero-variant';
import { CURRENT_HERO_ART } from './hero-art-band';

export interface HeroCTA {
  label: string;
  href: string;
  variant?: 'primary' | 'secondary';
}

interface HeroPhotoVariantProps {
  variant: ProductHeroVariant;
  products: HeroProductCandidate[];
  ctas: HeroCTA[];
}

const FERN_SPIRAL_ART = '/assets/images/dividers/divider-fern-spiral.png';
const FERN_MUSHROOM_ART = '/assets/images/dividers/divider-fern-mushroom.png';

const REVIEW_HEADING = 'Hand-dyed in Northern Kentucky';
const REVIEW_SUBHEADING =
  "Find your size, then choose your swirl. We photograph each shirt so you can pick the exact one you'll get.";
const SHORT_HEADING = 'Hand-dyed tie-dye and stone jewelry from Northern Kentucky.';

function HeroCtaRow({
  ctas,
  align = 'left',
}: {
  ctas: HeroCTA[];
  align?: 'left' | 'center';
}) {
  if (ctas.length === 0) return null;
  const justify =
    align === 'center' ? 'sm:justify-center' : 'sm:justify-center lg:justify-start';
  return (
    <div className={`flex flex-col sm:flex-row gap-3 sm:gap-4 ${justify}`}>
      {ctas.map((cta) => (
        <Link
          key={`${cta.href}-${cta.label}`}
          href={cta.href}
          className={`inline-flex items-center justify-center px-7 py-3.5 text-base font-semibold rounded-lg transition-all hover:scale-[1.02] ${
            cta.variant === 'secondary'
              ? 'border-2 border-forest text-forest hover:bg-forest hover:text-cream'
              : 'bg-primary-600 text-cream hover:bg-primary-700'
          }`}
        >
          {cta.label}
        </Link>
      ))}
    </div>
  );
}

function getPrimaryImage(product: HeroProductCandidate) {
  const node = product.images.edges[0]?.node;
  return {
    url: node?.url ?? '',
    alt: node?.altText?.trim() || product.title,
  };
}

/**
 * Option A: One large photo of a single bright piece inside a fern border frame,
 * paired with the Northern Kentucky headline and orders-open CTAs.
 */
function HeroVariantA({
  product,
  ctas,
}: {
  product: HeroProductCandidate;
  ctas: HeroCTA[];
}) {
  const img = getPrimaryImage(product);
  const minPrice = product.priceRange.minVariantPrice;

  return (
    <section data-testid="hero-variant-a" className="bg-parchment">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-10 lg:py-12 grid items-center gap-6 lg:gap-12 lg:grid-cols-[5fr_6fr]">
        {/* Photo first on mobile so a real piece is immediately visible in the first screen */}
        <div className="lg:order-2 w-full max-w-[340px] sm:max-w-[420px] lg:max-w-[480px] mx-auto">
          <div className="rounded-sm border border-gold/50 bg-cream/70 p-2.5 sm:p-4">
            {/* Top fern border */}
            <div aria-hidden="true" className="relative h-6 sm:h-8 w-full mb-2">
              <Image
                src={FERN_SPIRAL_ART}
                alt=""
                fill
                className="object-contain"
                sizes="(max-width: 640px) 320px, 460px"
              />
            </div>

            <Link
              href={`/products/${product.handle}`}
              className="group block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2 rounded-sm"
            >
              <div className="relative aspect-[4/5] w-full overflow-hidden rounded-sm bg-parchment-deep border border-gold/30">
                <Image
                  src={img.url}
                  alt={img.alt}
                  fill
                  priority
                  fetchPriority="high"
                  className="object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-[1.03]"
                  sizes="(max-width: 640px) 84vw, (max-width: 1024px) 400px, 450px"
                />
              </div>
              <div className="mt-2.5 flex items-baseline justify-between gap-3 px-0.5">
                <span className="font-heading text-lg sm:text-xl text-ink-brown group-hover:text-terracotta transition-colors line-clamp-1">
                  {product.title}
                </span>
                <span className="text-sm sm:text-base font-semibold text-earth shrink-0">
                  <Price amount={minPrice.amount} currencyCode={minPrice.currencyCode} />
                </span>
              </div>
            </Link>

            {/* Bottom fern border (mirrored) */}
            <div aria-hidden="true" className="relative h-6 sm:h-8 w-full mt-2 rotate-180">
              <Image
                src={FERN_SPIRAL_ART}
                alt=""
                fill
                className="object-contain"
                sizes="(max-width: 640px) 320px, 460px"
              />
            </div>
          </div>
        </div>

        {/* Copy + CTAs */}
        <div className="text-center lg:text-left lg:order-1">
          <h1 className="text-3xl md:text-4xl lg:text-[2.6rem] text-forest leading-tight mb-4 font-heading">
            {REVIEW_HEADING}
          </h1>
          <p className="text-base md:text-lg text-ink-brown mb-7 max-w-lg mx-auto lg:mx-0">
            {REVIEW_SUBHEADING}
          </p>
          <HeroCtaRow ctas={ctas} align="left" />
        </div>
      </div>
    </section>
  );
}

/**
 * Option B: Three-photo row (tee, kids piece/long sleeve, jewelry) under a short
 * headline, with fern borders along the top and bottom edges.
 */
function HeroVariantB({
  products,
  ctas,
}: {
  products: HeroProductCandidate[];
  ctas: HeroCTA[];
}) {
  return (
    <section data-testid="hero-variant-b" className="bg-parchment">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 pb-10 lg:py-10">
        {/* Top fern border */}
        <div
          aria-hidden="true"
          className="relative h-7 sm:h-[31px] w-full max-w-[388px] mx-auto mb-3 sm:mb-5"
        >
          <Image
            src={FERN_SPIRAL_ART}
            alt=""
            fill
            className="object-contain"
            sizes="390px"
          />
        </div>

        <div className="text-center max-w-3xl mx-auto mb-5 sm:mb-8">
          <h1 className="text-3xl md:text-4xl lg:text-[2.6rem] text-forest leading-tight font-heading">
            {SHORT_HEADING}
          </h1>
          <p className="mt-2.5 text-sm sm:text-base text-ink-brown">
            Each piece is photographed on its own, so you pick the exact one that arrives.
          </p>
        </div>

        {/* Three-photo row — kept 3-across on phones so all three appear in the first screen */}
        <ul
          className={`grid gap-2.5 sm:gap-5 lg:gap-6 mx-auto ${
            products.length === 1
              ? 'grid-cols-1 max-w-xs'
              : products.length === 2
                ? 'grid-cols-2 max-w-2xl'
                : 'grid-cols-3 max-w-5xl'
          }`}
        >
          {products.map((product, index) => {
            const img = getPrimaryImage(product);
            const minPrice = product.priceRange.minVariantPrice;
            return (
              <li key={product.id}>
                <Link
                  href={`/products/${product.handle}`}
                  className="group block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2 rounded-sm"
                >
                  <div className="relative aspect-[4/5] w-full overflow-hidden rounded-sm border border-gold/50 bg-parchment-deep">
                    <Image
                      src={img.url}
                      alt={img.alt}
                      fill
                      priority={index === 0}
                      fetchPriority={index === 0 ? 'high' : undefined}
                      className="object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-[1.03]"
                      sizes="(max-width: 640px) 31vw, (max-width: 1280px) 30vw, 330px"
                    />
                  </div>
                  <div className="mt-2 px-0.5 text-left">
                    <p className="font-heading text-sm sm:text-lg text-ink-brown group-hover:text-terracotta transition-colors line-clamp-1">
                      {product.title}
                    </p>
                    <p className="text-xs sm:text-sm font-semibold text-earth">
                      <Price amount={minPrice.amount} currencyCode={minPrice.currencyCode} />
                    </p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>

        <div className="mt-6 sm:mt-8">
          <HeroCtaRow ctas={ctas} align="center" />
        </div>

        {/* Bottom fern border */}
        <div
          aria-hidden="true"
          className="relative h-7 sm:h-[31px] w-full max-w-[388px] mx-auto mt-6 sm:mt-8"
        >
          <Image
            src={FERN_MUSHROOM_ART}
            alt=""
            fill
            className="object-contain"
            sizes="390px"
          />
        </div>
      </div>
    </section>
  );
}

/**
 * Option C: Split layout — the current botanical illustration shrunk to one side
 * as a framed panel, and a real product photo on the other.
 */
function HeroVariantC({
  product,
  ctas,
}: {
  product: HeroProductCandidate;
  ctas: HeroCTA[];
}) {
  const img = getPrimaryImage(product);
  const minPrice = product.priceRange.minVariantPrice;

  return (
    <section data-testid="hero-variant-c" className="bg-parchment">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-10 lg:py-12 grid items-center gap-6 lg:gap-10 lg:grid-cols-12">
        {/* Product photo side — first on mobile so a real piece leads the first screen */}
        <div className="lg:col-span-6 lg:order-2 w-full max-w-[340px] sm:max-w-[420px] lg:max-w-[500px] mx-auto">
          <Link
            href={`/products/${product.handle}`}
            className="group block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2 rounded-sm"
          >
            <div className="relative aspect-[4/5] w-full overflow-hidden rounded-sm border border-gold/50 bg-parchment-deep">
              <Image
                src={img.url}
                alt={img.alt}
                fill
                priority
                fetchPriority="high"
                className="object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-[1.03]"
                sizes="(max-width: 640px) 84vw, (max-width: 1024px) 420px, 44vw"
              />
            </div>
            <div className="mt-2.5 flex items-baseline justify-between gap-3 px-0.5">
              <span className="font-heading text-lg sm:text-xl text-ink-brown group-hover:text-terracotta transition-colors line-clamp-1">
                {product.title}
              </span>
              <span className="text-sm sm:text-base font-semibold text-earth shrink-0">
                <Price amount={minPrice.amount} currencyCode={minPrice.currencyCode} />
              </span>
            </div>
          </Link>
        </div>

        {/* Shrunk botanical illustration panel + copy */}
        <div className="lg:col-span-6 lg:order-1 flex flex-col gap-5 text-center lg:text-left">
          <div className="rounded-sm border border-gold/40 bg-parchment-deep/60 p-3 sm:p-4">
            <div
              aria-hidden="true"
              className="relative aspect-[1344/768] w-full max-w-[520px] mx-auto"
            >
              <Image
                src={CURRENT_HERO_ART}
                alt=""
                fill
                className="object-contain"
                sizes="(max-width: 1024px) 88vw, 42vw"
              />
            </div>
          </div>

          <div>
            <h1 className="text-3xl md:text-4xl lg:text-[2.6rem] text-forest leading-tight mb-3 font-heading">
              {REVIEW_HEADING}
            </h1>
            <p className="text-base md:text-lg text-ink-brown mb-6 max-w-lg mx-auto lg:mx-0">
              {REVIEW_SUBHEADING}
            </p>
            <HeroCtaRow ctas={ctas} align="left" />
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * Option D: Mobile-first compact headline followed by a horizontal swipe strip
 * of 4–6 real product cards (name + price) over a thin fern motif band.
 */
function HeroVariantD({
  products,
  ctas,
}: {
  products: HeroProductCandidate[];
  ctas: HeroCTA[];
}) {
  return (
    <section data-testid="hero-variant-d" className="bg-parchment pt-5 pb-10 lg:py-12">
      {/* Compact headline */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center lg:text-left mb-4 sm:mb-6">
        <h1 className="text-3xl md:text-4xl lg:text-[2.6rem] text-forest leading-tight font-heading">
          {REVIEW_HEADING}
        </h1>
        <p className="mt-2 text-sm sm:text-base text-ink-brown max-w-xl mx-auto lg:mx-0">
          {REVIEW_SUBHEADING}
        </p>
      </div>

      {/* Horizontal swipe strip with a thin fern band behind */}
      <div className="relative">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-24 sm:h-28 bg-parchment-deep/80 border-y border-gold/35 flex items-center justify-center overflow-hidden"
        >
          <div className="relative h-14 sm:h-16 w-full max-w-[1170px] opacity-40">
            <Image
              src={FERN_SPIRAL_ART}
              alt=""
              fill
              className="object-contain"
              sizes="(max-width: 1170px) 100vw, 1170px"
            />
          </div>
        </div>

        <div className="relative max-w-7xl mx-auto">
          <ul
            aria-label="In-stock pieces"
            className="flex gap-3 sm:gap-5 overflow-x-auto snap-x snap-mandatory scroll-px-4 px-4 sm:px-6 lg:px-8 py-3"
          >
            {products.map((product, index) => {
              const img = getPrimaryImage(product);
              const minPrice = product.priceRange.minVariantPrice;
              return (
                <li
                  key={product.id}
                  className="w-[62vw] max-w-[232px] sm:w-[220px] lg:w-[208px] shrink-0 snap-start"
                >
                  <Link
                    href={`/products/${product.handle}`}
                    className="group block rounded-sm border border-gold/50 bg-cream p-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2"
                  >
                    <div className="relative aspect-[4/5] w-full overflow-hidden rounded-sm bg-parchment-deep">
                      <Image
                        src={img.url}
                        alt={img.alt}
                        fill
                        priority={index < 2}
                        fetchPriority={index === 0 ? 'high' : undefined}
                        className="object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-[1.03]"
                        sizes="(max-width: 640px) 62vw, 220px"
                      />
                    </div>
                    <div className="mt-2 px-0.5">
                      <p className="font-heading text-base sm:text-lg text-ink-brown group-hover:text-terracotta transition-colors line-clamp-1">
                        {product.title}
                      </p>
                      <p className="text-sm font-semibold text-earth">
                        <Price amount={minPrice.amount} currencyCode={minPrice.currencyCode} />
                      </p>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* CTAs */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-5 sm:mt-7">
        <HeroCtaRow ctas={ctas} align="left" />
      </div>
    </section>
  );
}

export default function HeroPhotoVariant({
  variant,
  products,
  ctas,
}: HeroPhotoVariantProps) {
  if (products.length === 0) return null;

  switch (variant) {
    case 'a':
      return <HeroVariantA product={products[0]} ctas={ctas} />;
    case 'b':
      return <HeroVariantB products={products} ctas={ctas} />;
    case 'c':
      return <HeroVariantC product={products[0]} ctas={ctas} />;
    case 'd':
      return <HeroVariantD products={products} ctas={ctas} />;
  }
}
