import Image from 'next/image';
import Link from 'next/link';

interface Category {
  handle: string;
  title: string;
  description: string;
  image: string;
  alt: string;
}

// The 5 launch categories (see AGENTS.md) — handles must match Shopify collections.
// Ceramics deferred (C2 2026-06-14): not a launch line yet; re-add when the
// 'ceramics' collection exists in Shopify.
// Real product photos (decision 4, Dec 14 brief) — taken from each product's own
// image in the store, cropped to the 3:4 plate. No AI art on the cards.
//   Tie-Dye: Tie-Dye Tee No. 01 (mushroom) · Leather: Rainbow LOVE card wallet
//   Jewelry: Sunstone Pendant, oval · Crystals: Amethyst Bead Bracelet
//   Artwork: snails and mushrooms ink drawing
const categories: Category[] = [
  {
    handle: 'tie-dye',
    title: 'Tie-Dye',
    description: 'Hand-dyed in small batches. Each piece blooms differently.',
    image: '/assets/images/categories/tie-dye.jpg',
    alt: 'Tie-dye tee with a mushroom design',
  },
  {
    handle: 'leather',
    title: 'Leather',
    description: 'Tooled by hand, worn for decades.',
    image: '/assets/images/categories/leather.jpg',
    alt: 'Rainbow leather card wallet with the word LOVE',
  },
  {
    handle: 'jewelry',
    title: 'Jewelry',
    description: 'Foraged shapes, gathered light.',
    image: '/assets/images/categories/jewelry.jpg',
    alt: 'Oval sunstone pendant',
  },
  {
    handle: 'crystals',
    title: 'Crystals',
    description: 'Earth-kept for years. Yours now.',
    image: '/assets/images/categories/crystals.jpg',
    alt: 'Amethyst bead bracelet',
  },
  {
    handle: 'artwork',
    title: 'Artwork',
    description: 'Ink drawings by us, sold as prints and stickers.',
    image: '/assets/images/categories/artwork.jpg',
    alt: 'Ink drawing of snails and mushrooms',
  },
];

const PLATE_NUMERALS = ['I', 'II', 'III', 'IV', 'V'];

// Each category is a captioned specimen plate, as in a naturalist's field journal:
// the illustration framed on its own, the caption below it. No dark scrim over the art,
// and the description is always visible (it used to appear on hover only, so touch
// visitors never saw it).
function CategoryPlate({ category, index }: { category: Category; index: number }) {
  return (
    <Link href={`/collections/${category.handle}`} className="group block">
      <div
        className="relative aspect-[3/4] overflow-hidden rounded-sm border border-gold/50 bg-parchment-deep"
      >
        <Image
          src={category.image}
          alt={category.alt}
          fill
          className="object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-[1.03]"
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
        />
      </div>
      <p className="catalog-label text-ink-brown/70 mt-4">
        Plate {PLATE_NUMERALS[index]}
      </p>
      <h3 className="font-heading text-2xl text-ink-brown mt-2 group-hover:text-terracotta transition-colors">
        {category.title}
      </h3>
      <p className="text-earth text-sm mt-1">{category.description}</p>
    </Link>
  );
}

export default function CategoryCards() {
  return (
    <section className="bg-parchment pt-16 pb-8 lg:pt-24 lg:pb-12">
      <div className="container mx-auto px-4">
        {/* Header */}
        <div className="text-center mb-10">
          <h2 className="text-3xl font-bold text-forest sm:text-4xl font-heading">
            Find Your Wild
          </h2>
          <p className="mt-2 text-lg text-ink-brown max-w-2xl mx-auto">
            Each collection is a gathering — wild-crafted things made slowly and meant to last.
          </p>
        </div>

        {/* Category Grid */}
        {/* Flex-wrap so an odd plate centers instead of leaving an orphan gap.
            Widths subtract the gaps: gap-x-4 = 1rem, sm:gap-x-6 = 1.5rem. */}
        <ul className="flex flex-wrap justify-center gap-x-4 gap-y-10 sm:gap-x-6">
          {categories.map((category, index) => (
            <li
              key={category.handle}
              className="w-[calc((100%-1rem)/2)] sm:w-[calc((100%-3rem)/3)] lg:w-[calc((100%-6rem)/5)]"
            >
              <CategoryPlate category={category} index={index} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
