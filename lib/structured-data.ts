export const SITE_URL = 'https://www.wildenflower.com';

export const SEARCH_TARGET_PATH = '/collections/all';
export const SEARCH_ACTION_TARGET = `${SITE_URL}${SEARCH_TARGET_PATH}?search={search_term_string}`;

const KNOWN_COLLECTION_HANDLES = new Set([
  'tie-dye',
  'leather',
  'jewelry',
  'crystals',
  'artwork',
]);

export interface BreadcrumbTrailItem {
  name: string;
  href: string;
  url: string;
}

/**
 * Canonical breadcrumb trail for product pages, shared by both visible
 * breadcrumbs and BreadcrumbList JSON-LD so there is only one path and no
 * dead /collections link.
 */
export function productBreadcrumbItems(
  product: { title: string; handle: string; productType?: string },
  baseUrl: string = SITE_URL
): BreadcrumbTrailItem[] {
  const origin = baseUrl.replace(/\/$/, '');
  const items: BreadcrumbTrailItem[] = [
    { name: 'Home', href: '/', url: origin },
    { name: 'Shop all', href: '/collections/all', url: `${origin}/collections/all` },
  ];

  const type = product.productType?.trim();
  if (type) {
    const slug = type.toLowerCase().replace(/\s+/g, '-');
    const href = KNOWN_COLLECTION_HANDLES.has(slug)
      ? `/collections/${slug}`
      : `/collections/all?type=${encodeURIComponent(type)}`;
    items.push({ name: type, href, url: `${origin}${href}` });
  }

  items.push({
    name: product.title,
    href: `/products/${product.handle}`,
    url: `${origin}/products/${product.handle}`,
  });

  return items;
}

/**
 * Schema.org Offer availability for a product page.
 * While orders are closed (`ordersOpen === false`), never emit `InStock` or
 * `PreOrder` — omit `availability` for available items. Sold-out items remain
 * `OutOfStock`.
 */
export function productOfferAvailability(
  availableForSale: boolean,
  ordersOpen: boolean
): string | undefined {
  if (!availableForSale) return 'https://schema.org/OutOfStock';
  if (!ordersOpen) return undefined;
  return 'https://schema.org/InStock';
}

/** Build the redirect destination for `/search?q=...` -> `/collections/all?search=...`. */
export function searchRedirectTarget(params: {
  q?: string | string[];
  search?: string | string[];
}): string {
  const raw = params.q ?? params.search;
  const term = (Array.isArray(raw) ? raw[0] : raw)?.trim() ?? '';
  if (!term) return `${SEARCH_TARGET_PATH}?focus=search`;
  return `${SEARCH_TARGET_PATH}?search=${encodeURIComponent(term)}`;
}

export function buildBreadcrumbList(
  items: { name: string; url: string }[]
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

// Wildenflower is an online + local-markets brand with no public storefront address,
// so we model it as an OnlineStore (subtype of Organization/Store) rather than a
// LocalBusiness. LocalBusiness implies a visitable address Google expects to be
// present; we deliberately publish no street address or phone. `areaServed` carries
// the Northern-Kentucky local-intent signal without exposing personal contact info.
// For Google Maps presence, set up a Google Business Profile as a *service-area*
// business (which hides the street address) — that is separate from this markup.
export const onlineStoreSchema = {
  '@context': 'https://schema.org',
  '@type': 'OnlineStore',
  name: 'Wildenflower',
  description:
    'Handmade tie-dye, leather, jewelry and more from Northern Kentucky.',
  url: SITE_URL,
  areaServed: 'Northern Kentucky',
  priceRange: '$$',
  sameAs: ['https://instagram.com/wildenflower/'],
  potentialAction: {
    '@type': 'SearchAction',
    target: SEARCH_ACTION_TARGET,
    'query-input': 'required name=search_term_string',
  },
};

export const organizationSchema = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'Wildenflower',
  url: SITE_URL,
  description:
    'Handmade tie-dye, leather, jewelry and more from Northern Kentucky.',
  sameAs: ['https://instagram.com/wildenflower/'],
};

export function buildFaqPageSchema(
  items: { question: string; answer: string }[]
) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  };
}
