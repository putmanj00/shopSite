import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { BotanicalHeader } from '@/components/ui/botanical-header';
import { DEFAULT_OG_IMAGE, jsonLd, onlineStoreSchema } from '@/lib/structured-data';
import { getStockedCollectionHandles } from '@/lib/shopify-helpers';
import { filterStockedByHandle } from '@/lib/collection-visibility';

export const metadata: Metadata = {
  title: 'Northern Kentucky Handmade Shop',
  description:
    'Handmade tie-dye, leather and jewelry from Northern Kentucky, plus crystals and ink drawings.',
  alternates: { canonical: '/local' },
  openGraph: {
    title: 'Northern Kentucky Handmade Shop | Wildenflower',
    description:
      'Handmade tie-dye, leather, jewelry and more from Northern Kentucky.',
    images: [DEFAULT_OG_IMAGE],
  },
};

const categories = [
  { handle: 'tie-dye', name: 'Tie-Dye', href: '/collections/tie-dye', description: 'Hand-dyed in small batches. No two alike.' },
  { handle: 'leather', name: 'Leather', href: '/collections/leather', description: 'Tooled by hand.' },
  { handle: 'jewelry', name: 'Jewelry', href: '/collections/jewelry', description: 'Pendants and stone bead bracelets.' },
  { handle: 'crystals', name: 'Crystals', href: '/collections/crystals', description: 'Natural stone pieces.' },
  { handle: 'artwork', name: 'Artwork', href: '/collections/artwork', description: 'Handmade art.' },
];

export default async function LocalPage() {
  const stockedHandles = await getStockedCollectionHandles();
  const visibleCategories = filterStockedByHandle(categories, stockedHandles);
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(onlineStoreSchema) }}
      />

      <BotanicalHeader variant="small" />

      <div className="min-h-screen bg-parchment">
        {/* Hero */}
        <section className="py-16 lg:py-24">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <span className="text-terracotta font-medium text-sm uppercase tracking-wider">
              Northern Kentucky
            </span>
            <h1 className="mt-3 text-3xl md:text-4xl lg:text-[2.6rem] font-bold font-heading text-ink-brown">
              Visit Wildenflower
            </h1>
            <p className="mt-4 text-lg text-earth max-w-2xl mx-auto">
              Handmade tie-dye, leather, jewelry and more from Northern Kentucky.
            </p>
          </div>
        </section>

        {/* What We Carry */}
        <section className="bg-white py-16 lg:py-24">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
            <h2 className="text-2xl font-bold font-heading text-ink-brown mb-8 text-center">
              What You&apos;ll Find
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {visibleCategories.map((cat) => (
                <Link
                  key={cat.name}
                  href={cat.href}
                  className="group block p-6 bg-parchment rounded-xl border border-gold/20 hover:border-terracotta/40 transition-colors"
                >
                  <h3 className="font-bold font-heading text-forest text-lg group-hover:text-terracotta transition-colors">
                    {cat.name}
                  </h3>
                  <p className="mt-1 text-earth text-sm">{cat.description}</p>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Location Info */}
        <section className="py-16 lg:py-24">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="bg-white rounded-xl p-8 border border-gold/20 text-center">
              <h2 className="text-2xl font-bold font-heading text-ink-brown mb-4">
                Find Us
              </h2>
              <address className="not-italic text-earth space-y-2">
                <p className="font-semibold text-forest">Wildenflower</p>
                <p>Alexandria, Kentucky</p>
              </address>
              <p className="mt-6 text-sm text-neutral-600">
                This website is our digital storefront, open anytime. We also bring our booth to
                local markets and events.{' '}
                <Link href="/booth" className="underline text-forest hover:text-terracotta">
                  Check our markets page for our next locations
                </Link>
                .
              </p>
              <div className="mt-8 flex flex-col sm:flex-row gap-4 justify-center">
                <Button href="/collections/all" variant="primary">
                  Shop Online
                </Button>
                <Link
                  href="/contact"
                  className="inline-block px-6 py-3 border border-forest text-forest rounded-lg font-semibold hover:bg-forest hover:text-parchment transition-colors"
                >
                  Get in Touch
                </Link>
              </div>
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
