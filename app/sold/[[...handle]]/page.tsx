import { Suspense } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { listingSeo } from '@/lib/collection-seo';
import type { Metadata } from 'next';
import {
  getCollectionByHandle,
  getAllCollectionsHandles,
  getProducts,
} from '@/lib/shopify-helpers';
import { splitBySale, isShowableProduct } from '@/lib/product-filters';
import { trimCollectionForGrid } from '@/lib/product-card-data';
import CollectionContent from '@/components/collection-content';
import ProductCardSkeleton from '@/components/product-card-skeleton';
import type { ShopifyCollection } from '@/types/shopify';
import { buildBreadcrumbList, jsonLd, SITE_URL } from '@/lib/structured-data';

/**
 * Sold pieces: everything that has sold, kept out of the shop grids so those
 * list only what can be bought (James, 2026-12-29, option C). /sold lists all
 * of them; /sold/<collection> lists one collection's. Each piece keeps its own
 * product page, so shared and indexed links still work.
 */

interface SoldPageProps {
  params: Promise<{ handle?: string[] }>;
  searchParams: Promise<Record<string, string | undefined>>;
}

// Same window as the collection pages; the catalog webhooks purge it sooner.
export const revalidate = 300;

export async function generateStaticParams() {
  const handles = await getAllCollectionsHandles();
  return [{ handle: [] }, ...handles.filter(h => h !== 'all').map(h => ({ handle: [h] }))];
}

function parseHandle(handle: string[] | undefined): string | null | undefined {
  if (!handle || handle.length === 0) return null; // all sold pieces
  if (handle.length > 1) return undefined; // not a page
  return handle[0];
}

async function loadSource(handle: string | null): Promise<ShopifyCollection | null> {
  if (handle === null) {
    const data = await getProducts({ first: 250 });
    return {
      id: 'sold-all',
      title: 'Shop all',
      handle: 'all',
      description: '',
      descriptionHtml: '',
      image: null,
      products: data.products,
    };
  }
  // Rethrow on Shopify failure (see app/collections/[handle]/page.tsx): a
  // transient error must not bake a cached 404.
  return getCollectionByHandle(handle, { first: 250 });
}

export async function generateMetadata({ params, searchParams }: SoldPageProps): Promise<Metadata> {
  const handle = parseHandle((await params).handle);
  const query = await searchParams;
  if (handle === undefined) return { title: 'Not found' };
  let title = 'Sold pieces';
  if (handle) {
    try {
      const c = await getCollectionByHandle(handle, { first: 1 });
      if (c) title = `Sold pieces: ${c.title}`;
    } catch {
      // Keep the plain title.
    }
  }
  const path = handle ? `/sold/${handle}` : '/sold';
  const seo = listingSeo(path, query);
  return {
    title: seo.page > 1 ? `${title} – Page ${seo.page}` : title,
    description: 'Pieces that have sold. Each one was made once.',
    alternates: { canonical: seo.canonical },
    ...(seo.noindex ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function SoldPage({ params, searchParams }: SoldPageProps) {
  const handle = parseHandle((await params).handle);
  if (handle === undefined) notFound();
  const resolvedSearchParams = await searchParams;

  const source = await loadSource(handle);
  if (!source) notFound();

  const { sold } = splitBySale(source.products.edges.map(({ node }) => node));
  const shown = sold.filter(isShowableProduct);
  const shopHref = handle ? `/collections/${handle}` : '/collections/all';
  const heading = handle ? `Sold pieces: ${source.title}` : 'Sold pieces';
  const path = handle ? `/sold/${handle}` : '/sold';

  const soldCollection: ShopifyCollection = trimCollectionForGrid({
    ...source,
    id: `sold-${source.handle}`,
    title: heading,
    products: { ...source.products, edges: sold.map(node => ({ node })) },
  });
  const crumbs = [
    { name: 'Home', href: '/' },
    { name: 'Shop all', href: '/collections/all' },
    ...(handle ? [{ name: source.title, href: shopHref }] : []),
    { name: handle ? 'Sold' : 'Sold pieces', href: path },
  ];
  const breadcrumbData = buildBreadcrumbList(
    crumbs.map(c => ({ name: c.name, url: `${SITE_URL}${c.href === '/' ? '' : c.href}` }))
  );

  return (
    <div className="min-h-screen bg-parchment">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbData) }}
      />
      <section className="bg-parchment pt-6 pb-4 sm:pt-12 sm:pb-8 text-center">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h1 className="text-3xl md:text-4xl lg:text-[2.6rem] font-bold font-heading text-ink-brown">
            {heading}
          </h1>
          <p className="mt-4 text-lg text-earth max-w-2xl mx-auto font-body">
            These pieces have sold.{' '}
            <Link
              href={shopHref}
              className="underline decoration-gold/50 underline-offset-4 hover:text-terracotta"
            >
              {handle ? `Shop available ${source.title}` : 'Browse available pieces in the shop'}
            </Link>
            .
          </p>
        </div>
      </section>

      {shown.length === 0 ? (
        <p className="max-w-7xl mx-auto px-4 pb-16 text-center text-earth">
          Nothing here has sold yet.
        </p>
      ) : (
        <Suspense
          fallback={
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
              <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {Array.from({ length: 8 }).map((_, i) => (
                  <ProductCardSkeleton key={i} />
                ))}
              </div>
            </div>
          }
        >
          <CollectionContent
            collection={soldCollection}
            searchParams={resolvedSearchParams}
            crumbs={crumbs}
          />
        </Suspense>
      )}
    </div>
  );
}
