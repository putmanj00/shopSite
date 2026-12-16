import Image from 'next/image';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

// simple: fixed list of the categories that have stock; read counts from Shopify if that changes often.
const STOCKED = [
  { handle: 'tie-dye', title: 'Tie-Dye' },
  { handle: 'jewelry', title: 'Jewelry' },
  { handle: 'crystals', title: 'Crystals' },
];

/** Shown when a category has no pieces listed, so it never dead-ends. */
export default function EmptyCollection({ title, handle }: { title: string; handle: string }) {
  return (
    <section className="py-8 text-center lg:py-12">
      <h2 className="font-heading text-3xl text-forest sm:text-4xl">Nothing listed in {title} yet</h2>
      <p className="mx-auto mt-4 max-w-md text-earth">Here&apos;s what&apos;s in the shop now.</p>
      <ul className="mx-auto mt-8 grid max-w-2xl grid-cols-3 gap-3 sm:gap-6">
        {STOCKED.filter((c) => c.handle !== handle).map((category) => (
          <li key={category.handle}>
            <Link href={`/collections/${category.handle}`} className="group block">
              <span className="relative block aspect-[768/1376] overflow-hidden rounded-sm border border-gold/50 bg-parchment-deep">
                <Image
                  src={`/assets/images/categories/plate-${category.handle}.webp`}
                  alt=""
                  fill
                  className="object-cover"
                  sizes="(max-width: 640px) 30vw, 208px"
                />
              </span>
              <span className="mt-3 block font-heading text-xl text-ink-brown group-hover:text-terracotta sm:text-2xl">
                {category.title}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <Button href="/collections/all" variant="primary" className="mt-10">
        Shop all
      </Button>
    </section>
  );
}
