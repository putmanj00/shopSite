import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { getProductByHandle, getAllProductsHandles } from '@/lib/shopify-helpers';
import type { Metadata } from 'next';
import ImageGallery from '@/components/image-gallery';
import ProductInfo from '@/components/product-info';
import Breadcrumbs from '@/components/breadcrumbs';
import RelatedProducts from '@/components/related-products';
import ProductCardSkeleton from '@/components/product-card-skeleton';
import JudgemeReviews from '@/components/reviews/judgeme-reviews';
import ProductAccordion from '@/components/product-accordion';
import { getProductAccordionSections } from '@/lib/product-utils';
import RecentlyViewedTracker from '@/components/recently-viewed-tracker';
import {
  buildBreadcrumbList,
  productBreadcrumbItems,
  productOfferAvailability,
  SITE_URL,
} from '@/lib/structured-data';
import { ORDERS_OPEN } from '@/lib/orders-open';

interface ProductPageProps {
  params: Promise<{
    handle: string;
  }>;
}

export const revalidate = 60;

export async function generateStaticParams() {
  const handles = await getAllProductsHandles();
  return handles.map((handle) => ({
    handle,
  }));
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { handle } = await params;

  let product;
  try {
    product = await getProductByHandle(handle);
  } catch {
    return {
      title: 'Product Not Found',
    };
  }

  if (!product) {
    return {
      title: 'Product Not Found',
    };
  }

  const firstImage = product.images.edges[0]?.node;
  const price = product.priceRange.minVariantPrice;

  return {
    title: product.title,
    description: product.description || `Shop ${product.title}`,
    alternates: { canonical: `/products/${handle}` },
    openGraph: {
      title: product.title,
      description: product.description,
      images: firstImage ? [{ url: firstImage.url }] : [],
    },
    twitter: {
      card: 'summary_large_image',
      title: product.title,
      description: product.description,
      images: firstImage ? [firstImage.url] : [],
    },
    other: {
      'product:price:amount': price.amount,
      'product:price:currency': price.currencyCode,
    },
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { handle } = await params;

  let product;
  try {
    product = await getProductByHandle(handle);
  } catch (error) {
    // Rethrow, don't notFound(): a transient Shopify failure is not a
    // missing page. notFound() here bakes a 404 into the prerender (build)
    // or swaps a good ISR page for a cached 404 (revalidation); throwing
    // fails the build loudly and keeps the last good page on revalidate.
    console.error('Error fetching product:', error);
    throw error;
  }

  if (!product) {
    notFound();
  }

  // Generate structured data for SEO (one canonical breadcrumb trail shared with <Breadcrumbs>)
  const price = product.priceRange.minVariantPrice;
  const availability = productOfferAvailability(product.availableForSale, ORDERS_OPEN);

  const breadcrumbData = buildBreadcrumbList(
    productBreadcrumbItems(product, SITE_URL).map(({ name, url }) => ({ name, url }))
  );

  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    description: product.description,
    image: product.images.edges.map((edge) => edge.node.url),
    brand: {
      '@type': 'Brand',
      name: product.vendor,
    },
    offers: {
      '@type': 'AggregateOffer',
      url: `${SITE_URL}/products/${product.handle}`,
      priceCurrency: price.currencyCode,
      highPrice: product.priceRange?.maxVariantPrice?.amount || price.amount,
      lowPrice: price.amount,
      ...(availability ? { availability } : {}),
    },
    ...(product.tags.length > 0 && {
      keywords: product.tags.join(', '),
    }),
  };

  return (
    <>
      {/* Structured Data for SEO */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbData) }}
      />

      {/* Track recently viewed product */}
      <RecentlyViewedTracker product={product} />

      <div className="min-h-screen bg-parchment">
        {/* Breadcrumbs */}
        <div className="bg-parchment border-b border-gold/30">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <Breadcrumbs product={product} />
          </div>
        </div>

        {/* Product Details */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12">
            {/* Image Gallery */}
            <ImageGallery product={product} />

            {/* Product Info (Title, Price, Variants, Add to Cart) */}
            <ProductInfo product={product} />
          </div>

          {/* Product Details Accordion */}
          <section
            aria-labelledby="product-details-heading"
            className="mt-12 bg-cream rounded-lg border border-gold/25 p-6 lg:p-8"
          >
            <h2 id="product-details-heading" className="sr-only">
              Product details
            </h2>
            <ProductAccordion
              sections={getProductAccordionSections({
                descriptionHtml: product.descriptionHtml,
                productType: product.productType,
                tags: product.tags,
              })}
            />
          </section>

          {/* Product Reviews */}
          <div className="bg-cream rounded-lg border border-gold/25 p-6 lg:p-8 mt-12">
            <JudgemeReviews handle={product.handle} productId={product.id} productTitle={product.title} />
          </div>

          {/* Related Products */}
          <div className="mt-12">
            <h2 className="text-2xl font-bold text-ink-brown mb-6">
              You May Also Like
            </h2>
            <Suspense
              fallback={
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <ProductCardSkeleton key={i} />
                  ))}
                </div>
              }
            >
              <RelatedProducts
                productType={product.productType}
                currentProductId={product.id}
                tags={product.tags}
              />
            </Suspense>
          </div>
        </div>
      </div>
    </>
  );
}
