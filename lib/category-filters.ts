/**
 * Category-specific filter configurations for collection pages
 * Each category has unique filter options relevant to its product type
 */

export interface FilterOption {
  value: string;
  label: string;
}

export interface FilterSection {
  id: string;
  label: string;
  type: 'checkbox' | 'radio' | 'range';
  options?: FilterOption[];
  // For range type filters
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
}

export interface CategoryFilterConfig {
  handle: string;
  name: string;
  description: string;
  filters: FilterSection[];
  /** Also offer a min/max price. */
  priceRange?: boolean;
  // Optional info sections
  sizeGuideUrl?: string;
  careInfoUrl?: string;
}

// Tie-Dye Collection Filters
// Values match product tags written as `group:value` (catalog/products.csv `tags`),
// e.g. size:s, design:guitar, color:rainbow. Options with no products are hidden
// (availableFilterConfig), so listing future values here is harmless.
// Size tags: adult sizes are bare (size:s … size:3xl); kids' sizes carry their age
// band so they never collide with adult ones: youth size:youth-s … size:youth-xl
// (girls' dresses by age: size:youth-4 … size:youth-12, shown as "Age 4"),
// toddler size:2t … size:5t, baby size:0-3m … size:24m. The size option order below
// is THE size order (smallest child to largest adult): the filter grid
// (lib/filter-ui.ts) and the admin saved views (lib/admin-saved-views.ts) follow it.
// Youth and toddler tees stay garment:tee; the size tag says whose tee it is.
const tieDyeFilters: CategoryFilterConfig = {
  handle: 'tie-dye',
  name: 'Tie-Dye',
  description: 'Handcrafted tie-dye apparel with unique patterns and vibrant colors.',
  filters: [
    {
      id: 'size',
      label: 'Size',
      type: 'checkbox',
      options: [
        { value: '0-3m', label: '0-3 Months' },
        { value: '3-6m', label: '3-6 Months' },
        { value: '6-9m', label: '6-9 Months' },
        { value: '12m', label: '12 Months' },
        { value: '18m', label: '18 Months' },
        { value: '24m', label: '24 Months' },
        { value: '2t', label: '2T' },
        { value: '3t', label: '3T' },
        { value: '4t', label: '4T' },
        { value: '5t', label: '5T' },
        { value: 'youth-4', label: 'Age 4' },
        { value: 'youth-6', label: 'Age 6' },
        { value: 'youth-8', label: 'Age 8' },
        { value: 'youth-10', label: 'Age 10' },
        { value: 'youth-12', label: 'Age 12' },
        { value: 'youth-s', label: 'Youth S' },
        { value: 'youth-m', label: 'Youth M' },
        { value: 'youth-l', label: 'Youth L' },
        { value: 'youth-xl', label: 'Youth XL' },
        { value: 'xs', label: 'XS' },
        { value: 's', label: 'Small' },
        { value: 'm', label: 'Medium' },
        { value: 'l', label: 'Large' },
        { value: 'xl', label: 'XL' },
        { value: '1x', label: '1X' },
        { value: '2xl', label: '2XL' },
        { value: '3xl', label: '3XL' },
      ],
    },
    {
      id: 'garment',
      label: 'Type',
      type: 'checkbox',
      options: [
        { value: 'tee', label: 'T-Shirt' },
        { value: 'onesie', label: 'Onesie' },
        { value: 'long-sleeve', label: 'Long Sleeve' },
        { value: 'long-sleeve-crop-top', label: 'Long Sleeve Crop Top' },
        { value: 'sweatshirt', label: 'Sweatshirt' },
        { value: 'hoodie', label: 'Hoodie' },
        { value: 'dress', label: 'Dress' },
        { value: 'pants', label: 'Pants' },
        { value: 'handkerchief', label: 'Handkerchief' },
        { value: 'tapestry', label: 'Tapestry' },
      ],
    },
    {
      id: 'design',
      label: 'Design',
      type: 'checkbox',
      options: [
        { value: 'heart', label: 'Heart' },
        { value: 'yin-yang', label: 'Yin-Yang' },
        { value: 'guitar', label: 'Guitar' },
        { value: 'mushroom', label: 'Mushroom' },
        { value: 'alien', label: 'Alien' },
        { value: 'eye', label: 'Eye' },
        { value: 'spiral', label: 'Spiral' },
        { value: 'stripes', label: 'Stripes' },
        { value: 'mirrored', label: 'Mirrored / Symmetric' },
      ],
    },
    {
      id: 'color',
      label: 'Color',
      type: 'checkbox',
      options: [
        { value: 'rainbow', label: 'Rainbow' },
        { value: 'red', label: 'Red' },
        { value: 'orange', label: 'Orange' },
        { value: 'yellow', label: 'Yellow' },
        { value: 'green', label: 'Green' },
        { value: 'blue', label: 'Blue' },
        { value: 'purple', label: 'Purple' },
        { value: 'pink', label: 'Pink' },
        { value: 'brown', label: 'Brown' },
        { value: 'black', label: 'Black' },
        { value: 'white', label: 'White' },
      ],
    },
  ],
};

/** Every apparel size tag value (`size:<value>`), smallest child to largest adult. */
export const APPAREL_SIZE_ORDER: readonly string[] =
  tieDyeFilters.filters.find((f) => f.id === 'size')!.options!.map((o) => o.value);

/** Every tie-dye garment tag value (`garment:<value>`). */
export const TIE_DYE_GARMENTS: readonly string[] =
  tieDyeFilters.filters.find((f) => f.id === 'garment')!.options!.map((o) => o.value);

// Leather Goods Collection Filters
const leatherFilters: CategoryFilterConfig = {
  handle: 'leather',
  name: 'Leather Goods',
  description: 'Premium handcrafted leather goods made with traditional techniques.',
  filters: [
    {
      id: 'product-type',
      label: 'Product Type',
      type: 'checkbox',
      options: [
        { value: 'wallet', label: 'Wallet' },
        { value: 'bag', label: 'Bag' },
        { value: 'belt', label: 'Belt' },
        { value: 'card-holder', label: 'Card Holder' },
        { value: 'journal', label: 'Journal/Notebook' },
        { value: 'keychain', label: 'Keychain' },
        { value: 'watch-strap', label: 'Watch Strap' },
      ],
    },
    {
      id: 'leather-type',
      label: 'Leather Type',
      type: 'checkbox',
      options: [
        { value: 'full-grain', label: 'Full Grain' },
        { value: 'top-grain', label: 'Top Grain' },
        { value: 'vegetable-tanned', label: 'Vegetable Tanned' },
        { value: 'chrome-tanned', label: 'Chrome Tanned' },
        { value: 'oil-tanned', label: 'Oil Tanned' },
        { value: 'nubuck', label: 'Nubuck' },
        { value: 'suede', label: 'Suede' },
      ],
    },
    {
      id: 'color',
      label: 'Color',
      type: 'checkbox',
      options: [
        { value: 'natural', label: 'Natural/Tan' },
        { value: 'brown', label: 'Brown' },
        { value: 'dark-brown', label: 'Dark Brown' },
        { value: 'black', label: 'Black' },
        { value: 'cognac', label: 'Cognac' },
        { value: 'burgundy', label: 'Burgundy' },
        { value: 'navy', label: 'Navy' },
      ],
    },
    {
      id: 'finish',
      label: 'Finish',
      type: 'checkbox',
      options: [
        { value: 'matte', label: 'Matte' },
        { value: 'polished', label: 'Polished' },
        { value: 'distressed', label: 'Distressed' },
        { value: 'burnished', label: 'Burnished' },
      ],
    },
  ],
  careInfoUrl: '/care-guides#leather',
};

// Jewelry Collection Filters
const jewelryFilters: CategoryFilterConfig = {
  handle: 'jewelry',
  name: 'Jewelry',
  description: 'Handcrafted artisan jewelry featuring unique designs and quality materials.',
  filters: [
    {
      id: 'jewelry-type',
      label: 'Type',
      type: 'checkbox',
      options: [
        { value: 'necklace', label: 'Necklace' },
        { value: 'earrings', label: 'Earrings' },
        { value: 'ring', label: 'Ring' },
        { value: 'bracelet', label: 'Bracelet' },
        { value: 'anklet', label: 'Anklet' },
        { value: 'pendant', label: 'Pendant' },
        { value: 'set', label: 'Jewelry Set' },
      ],
    },
    {
      id: 'metal',
      label: 'Metal Type',
      type: 'checkbox',
      options: [
        { value: 'gold', label: 'Gold' },
        { value: 'gold-filled', label: 'Gold Filled' },
        { value: 'gold-vermeil', label: 'Gold Vermeil' },
        { value: 'sterling-silver', label: 'Sterling Silver' },
        { value: 'rose-gold', label: 'Rose Gold' },
        { value: 'brass', label: 'Brass' },
        { value: 'copper', label: 'Copper' },
        { value: 'mixed-metal', label: 'Mixed Metal' },
      ],
    },
    {
      id: 'stone',
      label: 'Stone/Material',
      type: 'checkbox',
      options: [
        { value: 'pearl', label: 'Pearl' },
        { value: 'turquoise', label: 'Turquoise' },
        { value: 'amethyst', label: 'Amethyst' },
        { value: 'opal', label: 'Opal' },
        { value: 'moonstone', label: 'Moonstone' },
        { value: 'labradorite', label: 'Labradorite' },
        { value: 'jade', label: 'Jade' },
        { value: 'onyx', label: 'Onyx' },
        { value: 'hematite', label: 'Hematite' },
        { value: 'obsidian', label: 'Obsidian' },
        { value: 'tigers-eye', label: "Tiger's Eye" },
        { value: 'smoky-quartz', label: 'Smoky Quartz' },
        { value: 'black-tourmaline', label: 'Black Tourmaline' },
        { value: 'bronzite', label: 'Bronzite' },
        { value: 'citrine', label: 'Citrine' },
        { value: 'crazy-lace-agate', label: 'Crazy Lace Agate' },
        { value: 'fire-agate', label: 'Fire Agate' },
        { value: 'fluorite', label: 'Fluorite' },
        { value: 'garnet', label: 'Garnet' },
        { value: 'gobi-desert-agate', label: 'Gobi Desert Agate' },
        { value: 'hematoid-quartz', label: 'Hematoid Quartz' },
        { value: 'malachite', label: 'Malachite' },
        { value: 'moss-agate', label: 'Moss Agate' },
        { value: 'red-jasper', label: 'Red Jasper' },
        { value: 'rose-quartz', label: 'Rose Quartz' },
        { value: 'ruby-zoisite', label: 'Ruby Zoisite' },
        { value: 'selenite', label: 'Selenite' },
        { value: 'sunstone', label: 'Sunstone' },
        { value: 'seraphinite', label: 'Seraphinite' },
        { value: 'clear-quartz', label: 'Clear Quartz' },
        { value: 'carnelian', label: 'Carnelian' },
        { value: 'aventurine', label: 'Aventurine' },
        { value: 'lapis-lazuli', label: 'Lapis Lazuli' },
        { value: 'sodalite', label: 'Sodalite' },
        { value: 'amazonite', label: 'Amazonite' },
        { value: 'rhodonite', label: 'Rhodonite' },
        { value: 'unakite', label: 'Unakite' },
        { value: 'howlite', label: 'Howlite' },
        { value: 'lepidolite', label: 'Lepidolite' },
        { value: 'pyrite', label: 'Pyrite' },
        { value: 'aquamarine', label: 'Aquamarine' },
        { value: 'peridot', label: 'Peridot' },
        { value: 'rhodochrosite', label: 'Rhodochrosite' },
        { value: 'ocean-jasper', label: 'Ocean Jasper' },
        { value: 'none', label: 'No Stone' },
      ],
    },
    {
      id: 'style',
      label: 'Style',
      type: 'checkbox',
      options: [
        { value: 'minimalist', label: 'Minimalist' },
        { value: 'bohemian', label: 'Bohemian' },
        { value: 'statement', label: 'Statement' },
        { value: 'vintage', label: 'Vintage' },
        { value: 'modern', label: 'Modern' },
        { value: 'layering', label: 'Layering' },
      ],
    },
  ],
};

// Artwork Collection Filters
const artFilters: CategoryFilterConfig = {
  handle: 'artwork',
  name: 'Artwork',
  description: 'Handmade art.',
  filters: [
    {
      id: 'medium',
      label: 'Medium',
      type: 'checkbox',
      options: [
        { value: 'print', label: 'Print' },
        { value: 'canvas', label: 'Canvas' },
        { value: 'watercolor', label: 'Watercolor' },
        { value: 'acrylic', label: 'Acrylic' },
        { value: 'oil', label: 'Oil' },
        { value: 'mixed-media', label: 'Mixed Media' },
        { value: 'digital', label: 'Digital Art' },
        { value: 'photography', label: 'Photography' },
      ],
    },
    {
      id: 'size',
      label: 'Size',
      type: 'checkbox',
      options: [
        { value: 'small', label: 'Small (up to 12")' },
        { value: 'medium', label: 'Medium (12"-24")' },
        { value: 'large', label: 'Large (24"-36")' },
        { value: 'extra-large', label: 'Extra Large (36"+)' },
      ],
    },
    {
      id: 'style',
      label: 'Style',
      type: 'checkbox',
      options: [
        { value: 'abstract', label: 'Abstract' },
        { value: 'landscape', label: 'Landscape' },
        { value: 'portrait', label: 'Portrait' },
        { value: 'botanical', label: 'Botanical' },
        { value: 'minimalist', label: 'Minimalist' },
        { value: 'contemporary', label: 'Contemporary' },
        { value: 'vintage', label: 'Vintage' },
        { value: 'pop-art', label: 'Pop Art' },
      ],
    },
    {
      id: 'framing',
      label: 'Framing Options',
      type: 'checkbox',
      options: [
        { value: 'unframed', label: 'Unframed' },
        { value: 'black-frame', label: 'Black Frame' },
        { value: 'white-frame', label: 'White Frame' },
        { value: 'natural-wood', label: 'Natural Wood Frame' },
        { value: 'gallery-wrapped', label: 'Gallery Wrapped' },
      ],
    },
    {
      id: 'edition',
      label: 'Edition',
      type: 'checkbox',
      options: [
        { value: 'original', label: 'Original' },
        { value: 'limited', label: 'Limited Edition' },
        { value: 'open', label: 'Open Edition' },
      ],
    },
  ],
};

// Map of all category filter configs
export const categoryFilterConfigs: Record<string, CategoryFilterConfig> = {
  'tie-dye': tieDyeFilters,
  'leather': leatherFilters,
  'jewelry': jewelryFilters,
  'artwork': artFilters,
};

const section = (config: CategoryFilterConfig, id: string, label?: string): FilterSection => {
  const found = config.filters.find((f) => f.id === id)!;
  return label ? { ...found, label } : found;
};

// Collections that mix categories. Kept out of categoryFilterConfigs: products are
// never filed under these, so product facets must not link to them.
const mixedFilterConfigs: Record<string, CategoryFilterConfig> = {
  all: {
    handle: 'all',
    name: 'products',
    description: 'Everything in the shop',
    priceRange: true,
    filters: [
      section(tieDyeFilters, 'size'),
      section(tieDyeFilters, 'garment', 'Clothing'),
      section(tieDyeFilters, 'color'),
      section(tieDyeFilters, 'design'),
      section(jewelryFilters, 'jewelry-type', 'Jewelry'),
      section(jewelryFilters, 'stone', 'Stone'),
    ],
  },
  crystals: {
    handle: 'crystals',
    name: 'Crystals',
    description: 'Natural stone pieces.',
    priceRange: true,
    filters: [section(jewelryFilters, 'stone', 'Stone'), section(jewelryFilters, 'jewelry-type')],
  },
};

/**
 * Get filter configuration for a collection handle
 * Returns undefined if no category-specific filters exist
 */
export function getCategoryFilters(handle: string): CategoryFilterConfig | undefined {
  const key = handle.toLowerCase();
  return categoryFilterConfigs[key] ?? mixedFilterConfigs[key];
}

/**
 * Check if a collection has category-specific filters
 */
export function hasCategoryFilters(handle: string): boolean {
  return getCategoryFilters(handle) !== undefined;
}

/**
 * Filter category filter configs to only collections that currently have stock.
 * When `stockedHandles` is null (API fallback), returns all configs.
 */
export function getStockedCategoryConfigs(
  stockedHandles: ReadonlySet<string> | null
): Record<string, CategoryFilterConfig> {
  if (stockedHandles === null) return { ...categoryFilterConfigs };
  return Object.fromEntries(
    Object.entries(categoryFilterConfigs).filter(([handle]) => stockedHandles.has(handle))
  );
}

/**
 * Does a product (by its tags) match one filter group? A tag matches value `v` of
 * group `g` when it is exactly `g:v` (current convention) or exactly `v` (older
 * plain tags). Exact only: a substring match made size "s" hit "spiral", "stripes"…
 */
export function tagMatches(tags: string[], groupId: string, value: string): boolean {
  const v = value.toLowerCase();
  const want = `${groupId.toLowerCase()}:${v}`;
  return tags.some((t) => {
    const tag = t.toLowerCase().trim();
    return tag === want || tag === v;
  });
}

/** Product passes every active group: OR within a group, AND across groups. */
export function productMatchesFilters(tags: string[], active: Record<string, string[]>): boolean {
  return Object.entries(active).every(
    ([groupId, values]) => values.length === 0 || values.some((v) => tagMatches(tags, groupId, v))
  );
}

/** Config with only the options at least one product has; empty groups dropped. */
export function availableFilterConfig(
  config: CategoryFilterConfig,
  productTags: string[][]
): CategoryFilterConfig {
  return {
    ...config,
    filters: config.filters
      .map((f) =>
        f.type === 'range' || !f.options
          ? f
          : { ...f, options: f.options.filter((o) => productTags.some((tags) => tagMatches(tags, f.id, o.value))) }
      )
      .filter((f) => f.type === 'range' || (f.options?.length ?? 0) > 0),
  };
}

/**
 * Next collection query string after applying `updates` (empty value = remove
 * the key). All keys land in one URL, so a price range sets min AND max
 * together; two sequential router calls built from the same snapshot dropped
 * the first key. Any change other than `page` resets pagination.
 */
export function nextCollectionQuery(current: string, updates: Record<string, string>): string {
  const params = new URLSearchParams(current);
  for (const [key, value] of Object.entries(updates)) {
    if (value) params.set(key, value);
    else params.delete(key);
  }
  if (Object.keys(updates).some((key) => key !== 'page')) params.delete('page');
  return params.toString();
}

/**
 * Crawlable href for a collection page number: keeps the shopper's filters,
 * drops `page` on page 1 so it matches the clean canonical URL.
 */
export function collectionPageHref(pathname: string, current: string, page: number): string {
  const query = nextCollectionQuery(current, { page: page > 1 ? String(page) : '' });
  return query ? `${pathname}?${query}` : pathname;
}

export interface ProductFacet {
  /** Filter group label, e.g. "Color". */
  group: string;
  /** Human label for the value, e.g. "Rainbow". */
  label: string;
  /** Collection page filtered to this value. */
  href: string;
}

/**
 * The catalog facets a product is filed under, in its category's filter order
 * (size, type, design, color, ...), for the PDP's catalog-label row. Only
 * `group:value` tags that map to a known filter option are shown, so raw
 * tags like `garment:tee` never reach the page. The category comes from the
 * product type (e.g. "Tie-Dye" -> tie-dye), falling back to whichever config
 * the tags match best.
 */
export function productFacets(tags: string[], productType = ''): ProductFacet[] {
  const own = new Set(tags.map((t) => t.toLowerCase().trim()));
  const facetsFor = (config: CategoryFilterConfig): ProductFacet[] =>
    config.filters.flatMap((section) =>
      section.type === 'range'
        ? []
        : (section.options ?? [])
            .filter((o) => own.has(`${section.id}:${o.value}`.toLowerCase()))
            .map((o) => ({
              group: section.label,
              label: o.label,
              href: `/collections/${config.handle}?${section.id}=${encodeURIComponent(o.value)}`,
            }))
    );

  const byType = getCategoryFilters(productType.toLowerCase().trim().replace(/\s+/g, '-'));
  if (byType) return facetsFor(byType);
  return Object.values(categoryFilterConfigs)
    .map(facetsFor)
    .reduce((best, f) => (f.length > best.length ? f : best), [] as ProductFacet[]);
}
