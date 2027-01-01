import { Suspense } from 'react';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import {
  getCollectionByHandle,
  getAllCollectionsHandles,
  getProducts,
  getStockedCollectionHandles,
} from '@/lib/shopify-helpers';
import { listingSeo } from '@/lib/collection-seo';
import CollectionContent from '@/components/collection-content';
import ProductCardSkeleton from '@/components/product-card-skeleton';
import type { Metadata } from 'next';
import type { ShopifyCollection } from '@/types/shopify';
import { BotanicalHeader } from '@/components/ui/botanical-header';
import { buildBreadcrumbList, DEFAULT_OG_IMAGE, jsonLd, SITE_URL } from '@/lib/structured-data';
import Link from 'next/link';
import { splitBySale, isShowableProduct } from '@/lib/product-filters';
import { trimCollectionForGrid } from '@/lib/product-card-data';

interface CollectionPageProps {
  params: Promise<{
    handle: string;
  }>;
  searchParams: Promise<{
    sort?: string;
    search?: string;
    minPrice?: string;
    maxPrice?: string;
    type?: string;
    tags?: string;
    page?: string;
  }>;
}

export const revalidate = 300;

export async function generateStaticParams() {
  const handles = await getAllCollectionsHandles();
  // Include 'all' for the virtual all-products collection
  if (!handles.includes('all')) {
    handles.push('all');
  }
  return handles.map(handle => ({
    handle,
  }));
}

export async function generateMetadata({ params, searchParams }: CollectionPageProps): Promise<Metadata> {
  const { handle } = await params;
  const query = await searchParams;

  // Handle virtual "all" collection
  if (handle === 'all') {
    const seo = listingSeo('/collections/all', query);
    return {
      title: seo.page > 1 ? `Shop all – Page ${seo.page}` : 'Shop all',
      description: 'Everything in the shop',
      alternates: { canonical: seo.canonical },
      ...(seo.noindex ? { robots: { index: false, follow: true } } : {}),
      openGraph: {
        title: 'Shop all',
        description: 'Everything in the shop',
        images: [DEFAULT_OG_IMAGE],
      },
    };
  }

  let collection;
  try {
    collection = await getCollectionByHandle(handle, { first: 1 });
  } catch {
    return {
      title: 'Collection Not Found',
    };
  }

  if (!collection) {
    return {
      title: 'Collection Not Found',
    };
  }

  // Empty collections stay reachable but out of the index until stocked
  // (a failed stock lookup returns null and never counts as empty).
  const stocked = await getStockedCollectionHandles().catch(() => null);
  const seo = listingSeo(`/collections/${handle}`, query, {
    handle,
    empty: stocked !== null && !stocked.has(handle.toLowerCase()),
  });
  return {
    title: seo.page > 1 ? `${collection.title} – Page ${seo.page}` : collection.title,
    description: collection.description || `Shop ${collection.title} products`,
    alternates: { canonical: seo.canonical },
    ...(seo.noindex ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      title: collection.title,
      description: collection.description,
      images: collection.image ? [{ url: collection.image.url }] : [DEFAULT_OG_IMAGE],
    },
  };
}

export default async function CollectionPage({ params, searchParams }: CollectionPageProps) {
  const { handle } = await params;
  const resolvedSearchParams = await searchParams;

  let collection: ShopifyCollection | null = null;

  // Handle virtual "all" collection - fetch all products
  if (handle === 'all') {
    try {
      const productsData = await getProducts({ first: 250 });
      // Create a virtual collection with all products
      collection = {
        id: 'all-products',
        title: 'Shop all',
        handle: 'all',
        description: 'Everything in the shop',
        descriptionHtml: '<p>Everything in the shop</p>',
        image: null,
        products: productsData.products,
      };
    } catch (error) {
      // Rethrow, don't notFound(): a transient Shopify failure is not a
      // missing page. notFound() here bakes a 404 into the prerender (build)
      // or swaps a good ISR page for a cached 404 (revalidation); throwing
      // fails the build loudly and keeps the last good page on revalidate.
      console.error('Error fetching all products:', error);
      throw error;
    }
  } else {
    try {
      collection = await getCollectionByHandle(handle, { first: 250 });
    } catch (error) {
      // Rethrow for the same reason as above.
      console.error('Error fetching collection:', error);
      throw error;
    }
  }

  if (!collection) {
    notFound();
  }

  // Sold one-of-a-kind pieces move to /sold; everything else stays listed.
  // Trim serialized props to what the grid/card renders so /collections/all stays lean.
  const { shop, sold } = splitBySale(collection.products.edges.map(({ node }) => node));
  const soldCount = sold.filter(isShowableProduct).length;
  const forSaleCollection: ShopifyCollection = trimCollectionForGrid({
    ...collection,
    products: { ...collection.products, edges: shop.map(node => ({ node })) },
  });
  const soldHref = handle === 'all' ? '/sold' : `/sold/${handle}`;

  const breadcrumbData = buildBreadcrumbList([
    { name: 'Home', url: SITE_URL },
    ...(handle === 'all' ? [] : [{ name: 'Shop all', url: `${SITE_URL}/collections/all` }]),
    { name: collection.title, url: `${SITE_URL}/collections/${handle}` },
  ]);

  return (
    <div className="min-h-screen bg-parchment">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbData) }}
      />
      {/* Collection Header */}
      <section className="bg-parchment pt-6 pb-4 sm:pt-12 sm:pb-8 lg:pt-16 lg:pb-12 text-center">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {handle === 'all' && (
            <div className="flex justify-center mb-3 sm:mb-6">
              <BotanicalHeader variant="small" />
            </div>
          )}
          <h1 className="text-3xl md:text-4xl lg:text-[2.6rem] font-bold font-heading text-ink-brown">
            {collection.title}
          </h1>
          {collection.description && (
            <p className="mt-4 text-lg text-earth max-w-2xl mx-auto font-body">
              {collection.description}
            </p>
          )}
        </div>
      </section>

      {/* Collection Content with Filters */}
      <Suspense
        fallback={
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {Array.from({ length: 8 }).map((_, i) => (
                <ProductCardSkeleton key={i} />
              ))}
            </div>
          </div>
        }
      >
        <CollectionContent collection={forSaleCollection} searchParams={resolvedSearchParams} />
      </Suspense>

      {soldCount > 0 && (
        <p className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8 text-center">
          <Link
            href={soldHref}
            data-testid="sold-link"
            className="font-medium text-ink-brown underline decoration-gold/50 underline-offset-4 hover:text-terracotta hover:decoration-terracotta"
          >
            {handle === 'all' ? 'View sold pieces' : `View sold pieces in ${collection.title}`} →
          </Link>
        </p>
      )}

      {handle === 'all' && (
        <div className="w-full flex justify-center pb-16 pt-8 px-4">
          {/* Same fern art with a shorter line, so the ferns and mushrooms read larger. */}
          <Image
            src="/assets/images/dividers/divider-fern-mushroom-compact.png"
            alt=""
            width={642}
            height={79}
            className="w-full max-w-[560px] h-auto"
          />
        </div>
      )}
    </div>
  );
}
