import type { ShopifyCollection, ShopifyProduct } from '@/types/shopify';

const CARD_METAFIELD_KEYS = new Set(['technique', 'edition', 'maker']);

/**
 * Trim a product down to only the fields rendered by ProductCard,
 * CollectionContent (filtering/search/sort), QuickViewContent and Wishlist.
 * Keeps the RSC Flight payload on /collections/all small without changing
 * the image pipeline or breaking quick view / filters.
 */
export function trimProductForCard(product: ShopifyProduct): ShopifyProduct {
  const firstImage = product.images.edges[0]?.node;
  const variants = product.variants.edges;
  const keepSelectedOptions = variants.length > 1;

  const trimmedMetafields = product.metafields?.filter(
    (m): m is NonNullable<typeof m> => m != null && CARD_METAFIELD_KEYS.has(m.key) && Boolean(m.value?.trim())
  );

  return {
    id: product.id,
    handle: product.handle,
    title: product.title,
    description: product.description,
    availableForSale: product.availableForSale,
    priceRange: {
      minVariantPrice: product.priceRange.minVariantPrice,
    },
    compareAtPriceRange: {
      minVariantPrice: product.compareAtPriceRange.minVariantPrice,
    },
    images: {
      edges: firstImage
        ? [{ node: { url: firstImage.url, altText: firstImage.altText } }]
        : [],
    },
    variants: {
      edges: variants.map(({ node }) => ({
        node: {
          id: node.id,
          title: node.title,
          availableForSale: node.availableForSale,
          price: node.price,
          compareAtPrice: node.compareAtPrice,
          selectedOptions: keepSelectedOptions ? node.selectedOptions : [],
        },
      })),
    },
    tags: product.tags,
    productType: product.productType,
    vendor: product.vendor,
    createdAt: product.createdAt,
    ...(trimmedMetafields && trimmedMetafields.length > 0
      ? {
          metafields: trimmedMetafields.map((m) => ({
            key: m.key,
            value: m.value,
          })),
        }
      : {}),
  };
}

/** Trim a ShopifyCollection and its product nodes for client-component props. */
export function trimCollectionForGrid(collection: ShopifyCollection): ShopifyCollection {
  return {
    id: collection.id,
    handle: collection.handle,
    title: collection.title,
    description: collection.description,
    image: null,
    products: {
      edges: collection.products.edges.map(({ node }) => ({
        node: trimProductForCard(node),
      })),
      pageInfo: collection.products.pageInfo,
    },
  };
}
