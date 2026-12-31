import { MetadataRoute } from 'next';
import { shopifyFetch } from '@/lib/shopify';
import { GET_PRODUCTS_FOR_SITEMAP } from '@/lib/shopify-queries';
import { getCollectionsWithStock } from '@/lib/shopify-helpers';
import { filterSitemapCollectionHandles } from '@/lib/collection-visibility';
import { hasPublishedBlogPosts } from '@/lib/blog';
import { blogPosts } from '@/data/blog-posts';

export const revalidate = 3600; // Cache sitemap for 1 hour — avoids Shopify API rate limit pressure

interface ProductsForSitemapResponse {
  products: {
    edges: Array<{
      node: {
        handle: string;
        updatedAt: string;
      };
    }>;
  };
}

function latestDate(dates: (string | Date | undefined)[]): Date | undefined {
  const times = dates
    .map((d) => (d ? new Date(d).getTime() : NaN))
    .filter((t) => Number.isFinite(t));
  return times.length ? new Date(Math.max(...times)) : undefined;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://www.wildenflower.com';
  const showBlog = hasPublishedBlogPosts();

  // Products — use real Shopify updatedAt
  let productRoutes: MetadataRoute.Sitemap = [];
  let latestProductUpdate: Date | undefined;
  try {
    const data = await shopifyFetch<ProductsForSitemapResponse>({
      query: GET_PRODUCTS_FOR_SITEMAP,
      variables: { first: 250 },
    });
    productRoutes = data.products.edges.map(({ node }) => ({
      url: `${baseUrl}/products/${node.handle}`,
      lastModified: new Date(node.updatedAt),
      changeFrequency: 'daily' as const,
      priority: 0.8,
    }));
    latestProductUpdate = latestDate(productRoutes.map((r) => r.lastModified));
  } catch (error) {
    console.error('Sitemap: failed to fetch products', error);
  }

  // lastmod must be honest: crawlers stop trusting it sitewide when it moves
  // without a real change. Catalog pages change when a product changes, so they
  // take the newest product updatedAt; copy-only pages omit lastmod.
  const catalogLastModified = latestProductUpdate ? { lastModified: latestProductUpdate } : {};

  // Static canonical routes only — excludes redirects (e.g. /our-story -> /about)
  // and excludes /blog when there are zero published posts.
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}`, ...catalogLastModified, changeFrequency: 'weekly', priority: 1.0 },
    { url: `${baseUrl}/collections/all`, ...catalogLastModified, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${baseUrl}/sold`, ...catalogLastModified, changeFrequency: 'weekly', priority: 0.4 },
    { url: `${baseUrl}/about`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${baseUrl}/faq`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${baseUrl}/care-guides`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${baseUrl}/booth`, changeFrequency: 'weekly', priority: 0.5 },
    { url: `${baseUrl}/local`, changeFrequency: 'monthly', priority: 0.4 },
    ...(showBlog
      ? [{ url: `${baseUrl}/blog`, changeFrequency: 'weekly' as const, priority: 0.6 }]
      : []),
    { url: `${baseUrl}/contact`, changeFrequency: 'monthly', priority: 0.4 },
    { url: `${baseUrl}/shipping-returns`, changeFrequency: 'monthly', priority: 0.3 },
  ];

  // Legal pages — rarely change
  const legalRoutes: MetadataRoute.Sitemap = [
    'privacy-policy',
    'terms-of-service',
    'refund-policy',
  ].map((slug) => ({
    url: `${baseUrl}/legal/${slug}`,
    lastModified: new Date('2026-02-27'),
    changeFrequency: 'yearly' as const,
    priority: 0.3,
  }));

  // Collections — stocked, non-frontpage collections only (omits empty Leather/Artwork)
  let collectionRoutes: MetadataRoute.Sitemap = [];
  try {
    const collections = await getCollectionsWithStock(50);
    if (collections) {
      collectionRoutes = filterSitemapCollectionHandles(collections).map((handle) => ({
        url: `${baseUrl}/collections/${handle}`,
        ...catalogLastModified,
        changeFrequency: 'weekly' as const,
        priority: 0.9,
      }));
    }
  } catch (error) {
    console.error('Sitemap: failed to fetch collections', error);
  }

  // Blog posts — only emitted when published posts exist
  const blogRoutes: MetadataRoute.Sitemap = showBlog
    ? blogPosts.map((post) => ({
        url: `${baseUrl}/blog/${post.slug}`,
        lastModified: new Date(post.date),
        changeFrequency: 'monthly' as const,
        priority: 0.6,
      }))
    : [];

  return [...staticRoutes, ...legalRoutes, ...productRoutes, ...collectionRoutes, ...blogRoutes];
}
