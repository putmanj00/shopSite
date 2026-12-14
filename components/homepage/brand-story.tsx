import Image from 'next/image';
import Link from 'next/link';

export default function BrandStory() {
  return (
    <section className="bg-forest text-parchment py-16 lg:py-24">
      <div className="container mx-auto px-4">
        <div className="grid gap-12 lg:grid-cols-2 lg:gap-16 items-center">
          {/* Image Section */}
          <div className="relative">
            <div className="aspect-[4/3] relative overflow-hidden rounded-2xl bg-forest-mid">
              <Image
                src="/assets/images/about/love.jpeg"
                alt="Hand-tooled leather card wallet painted in rainbow stripes with LOVE lettering"
                fill
                className="object-cover"
                sizes="(max-width: 1024px) 100vw, 50vw"
              />
            </div>
          </div>

          {/* Content Section */}
          <div className="lg:pl-8">
            <span className="catalog-label text-gold">
              Made by Hand
            </span>
            <h2 className="mt-3 text-3xl font-bold text-cream sm:text-4xl lg:text-5xl font-heading">
              What we make
            </h2>
            <div className="mt-6 space-y-4 text-parchment/80 text-lg leading-relaxed">
              <p>
                We make the tie-dye, leather, ink drawings and most of the
                jewelry ourselves. Our crystals, stone carvings and some
                gemstone bracelets are carved by craftspeople overseas.
              </p>
            </div>

            <Link
              href="/collections/all"
              className="mt-8 inline-flex items-center gap-2 text-gold font-semibold hover:text-gold/80 transition-colors group"
            >
              Explore the Collection
              <svg
                className="w-5 h-5 transition-transform group-hover:translate-x-1"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M17 8l4 4m0 0l-4 4m4-4H3"
                />
              </svg>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
