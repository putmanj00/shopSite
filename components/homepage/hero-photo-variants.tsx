import Image from 'next/image';
import Link from 'next/link';
import Price from '@/components/price';
import type { HeroProductCandidate } from '@/lib/hero-variant';

export interface HeroCTA {
  label: string;
  href: string;
  variant?: 'primary' | 'secondary';
}

interface HeroPhotoVariantProps {
  products: HeroProductCandidate[];
  ctas: HeroCTA[];
}

const FERN_SPIRAL_ART = '/assets/images/dividers/divider-fern-spiral.png';
const FERN_MUSHROOM_ART = '/assets/images/dividers/divider-fern-mushroom.png';

const SHORT_HEADING = 'Hand-dyed tie-dye and stone jewelry from Northern Kentucky.';

function HeroCtaRow({ ctas }: { ctas: HeroCTA[] }) {
  if (ctas.length === 0) return null;
  return (
    <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 sm:justify-center">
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
 * Three-photo home hero (tee, kids piece/long sleeve, jewelry) under a short
 * headline, with fern borders along the top and bottom edges.
 */
export default function HeroPhotoVariant({
  products,
  ctas,
}: HeroPhotoVariantProps) {
  if (products.length === 0) return null;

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
          <HeroCtaRow ctas={ctas} />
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
