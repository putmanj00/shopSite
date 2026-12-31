import Image from 'next/image';
import Link from 'next/link';
import { getStockedCollectionHandles } from '@/lib/shopify-helpers';
import { filterStockedByHandle } from '@/lib/collection-visibility';

interface Category {
  handle: string;
  title: string;
  description: string;
  image: string;
  alt: string;
}

// The 5 launch categories (see AGENTS.md) — handles must match Shopify collections.
// Empty collections (zero available products) are hidden automatically at render time
// while their collection URLs stay live with a helpful empty-state message.
// Illustrated botanical plates picked by James (Dec 16).
// Every plate is 768x1376; the card uses the same ratio so the twig border is never cropped.
const categories: Category[] = [
  {
    handle: 'tie-dye',
    title: 'Tie-Dye',
    description: 'Hand-dyed in small batches. No two alike.',
    image: '/assets/images/categories/plate-tie-dye.webp',
    alt: 'Illustration of spiral tie-dye cloth among ferns, wildflowers and mushrooms',
  },
  {
    handle: 'leather',
    title: 'Leather',
    description: 'Tooled by hand.',
    image: '/assets/images/categories/plate-leather.webp',
    alt: 'Illustration of a tooled leather journal and a small leather pouch among ferns and wildflowers',
  },
  {
    handle: 'jewelry',
    title: 'Jewelry',
    description: 'Pendants and stone bead bracelets.',
    image: '/assets/images/categories/plate-jewelry.webp',
    alt: 'Illustration of a wire-wrapped pendant, a leaf pendant and rings among ferns and mushrooms',
  },
  {
    handle: 'crystals',
    title: 'Crystals',
    description: 'Natural stone pieces.',
    image: '/assets/images/categories/plate-crystals.webp',
    alt: 'Illustration of amethyst and clear crystal clusters on moss with polished stones',
  },
  {
    handle: 'artwork',
    title: 'Artwork',
    description: 'Handmade art.',
    image: '/assets/images/categories/plate-artwork.webp',
    alt: 'Illustration of an open sketchbook with a brush and watercolor paints on moss',
  },
];

// Each category card: the whole plate, then a plain title and one plain line below it. No dark scrim over the art,
// and the description is always visible (it used to appear on hover only, so touch
// visitors never saw it).
function CategoryPlate({ category }: { category: Category }) {
  return (
    <Link href={`/collections/${category.handle}`} className="group block">
      <div
        className="relative aspect-[768/1376] overflow-hidden rounded-sm border border-gold/50 bg-parchment-deep"
      >
        <Image
          src={category.image}
          alt={category.alt}
          fill
          className="object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-[1.03]"
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
        />
      </div>
      <h3 className="font-heading text-2xl text-ink-brown mt-4 group-hover:text-terracotta transition-colors">
        {category.title}
      </h3>
      <p className="text-earth text-sm mt-1">{category.description}</p>
    </Link>
  );
}

interface CategoryCardsProps {
  stockedHandles?: ReadonlySet<string> | null;
}

export default async function CategoryCards({ stockedHandles }: CategoryCardsProps) {
  const resolvedStock =
    stockedHandles !== undefined ? stockedHandles : await getStockedCollectionHandles();
  const visibleCategories = filterStockedByHandle(categories, resolvedStock);

  if (visibleCategories.length === 0) {
    return null;
  }

  return (
    <section className="bg-parchment pt-16 pb-8 lg:pt-24 lg:pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-10">
          <h2 className="text-3xl font-bold text-forest sm:text-4xl font-heading">
            Shop by category
          </h2>
        </div>

        {/* Category Grid */}
        {/* Flex-wrap so an odd plate centers instead of leaving an orphan gap.
            Widths subtract the gaps: gap-x-4 = 1rem, sm:gap-x-6 = 1.5rem. */}
        <ul className="flex flex-wrap justify-center gap-x-4 gap-y-10 sm:gap-x-6">
          {visibleCategories.map((category) => (
            <li
              key={category.handle}
              className="w-[calc((100%-1rem)/2)] sm:w-[calc((100%-3rem)/3)] lg:w-[calc((100%-6rem)/5)]"
            >
              <CategoryPlate category={category} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
