'use client';

import { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import ProductCard from '@/components/product-card';
import SearchBar from '@/components/search-bar';
import FilterPanel from '@/components/filter-panel';
import CategoryFilterPanel from '@/components/category-filter-panel';
import SortDropdown from '@/components/sort-dropdown';
import MobileFilterDrawer from '@/components/mobile-filter-drawer';
import CollectionBreadcrumbs from '@/components/collection-breadcrumbs';
import EmptyCollection from '@/components/empty-collection';
import {
  availableFilterConfig,
  getCategoryFilters,
  hasCategoryFilters,
  collectionPageHref,
  nextCollectionQuery,
  productMatchesFilters,
} from '@/lib/category-filters';
import { buildActiveFilterChips, type ActiveFilterChip } from '@/lib/filter-ui';
import { isShowableProduct } from '@/lib/product-filters';
import { mixProductsForVariety } from '@/lib/product-mix';
import {
  isApparelCollection,
  readSizePreference,
  sizeToRestore,
  writeSizePreference,
} from '@/lib/size-preference';
import type { ShopifyCollection } from '@/types/shopify';

interface CollectionContentProps {
  collection: ShopifyCollection;
  searchParams: {
    sort?: string;
    search?: string;
    minPrice?: string;
    maxPrice?: string;
    type?: string;
    tags?: string;
    page?: string;
    [key: string]: string | undefined;
  };
  /** Breadcrumb trail override, for pages that reuse the grid (app/sold). */
  crumbs?: { name: string; href: string }[];
}

export default function CollectionContent({
  collection,
  searchParams,
  crumbs,
}: CollectionContentProps) {
  const router = useRouter();
  const pathname = usePathname();
  const urlSearchParams = useSearchParams();

  const [searchQuery, setSearchQuery] = useState(searchParams.search || '');
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);

  // ARIA live region ref for announcing filter changes
  const liveRegionRef = useRef<HTMLDivElement>(null);
  const [announcement, setAnnouncement] = useState('');

  // Check if this collection has category-specific filters
  // Only offer options some product in this collection actually has (no dead-end filters).
  const categoryConfig = useMemo(() => {
    const base = getCategoryFilters(collection.handle);
    return base
      ? availableFilterConfig(base, collection.products.edges.map(({ node }) => node.tags))
      : undefined;
  }, [collection]);
  const hasSpecificFilters = hasCategoryFilters(collection.handle);

  // Fix 5: tees and onesies — pick a size once, keep it while browsing.
  const isApparel = isApparelCollection(collection.handle);
  const sizeOptions = useMemo(
    () => (isApparel ? categoryConfig?.filters.find((f) => f.id === 'size')?.options ?? [] : []),
    [isApparel, categoryConfig]
  );

  // Parse category-specific filters from URL
  const categoryFilters = useMemo(() => {
    if (!categoryConfig) return {};
    const filters: Record<string, string[]> = {};
    categoryConfig.filters.forEach((filter) => {
      const value = searchParams[filter.id];
      if (value) {
        filters[filter.id] = value.split(',').filter(Boolean);
      }
    });
    return filters;
  }, [categoryConfig, searchParams]);

  // Extract all unique product types and tags from collection
  const { productTypes, allTags } = useMemo(() => {
    const types = new Set<string>();
    const tags = new Set<string>();

    collection.products.edges.forEach(({ node }) => {
      if (node.productType) types.add(node.productType);
      // `group:value` tags are catalog codes, not words for shoppers.
      node.tags.filter((tag) => !tag.includes(':')).forEach((tag) => tags.add(tag));
    });

    return {
      productTypes: Array.from(types).sort(),
      allTags: Array.from(tags).sort(),
    };
  }, [collection]);

  // Filter and sort products
  const filteredProducts = useMemo(() => {
    let products = collection.products.edges
      .map(({ node }) => node)
      .filter(isShowableProduct);

    // Apply search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      products = products.filter(
        (product) =>
          product.title.toLowerCase().includes(query) ||
          product.description.toLowerCase().includes(query) ||
          product.productType.toLowerCase().includes(query) ||
          product.tags.some((tag) => tag.toLowerCase().includes(query))
      );
    }

    // Apply price filter
    const minPrice = searchParams.minPrice
      ? parseFloat(searchParams.minPrice)
      : null;
    const maxPrice = searchParams.maxPrice
      ? parseFloat(searchParams.maxPrice)
      : null;

    if (minPrice !== null || maxPrice !== null) {
      products = products.filter((product) => {
        const price = parseFloat(product.priceRange.minVariantPrice.amount);
        if (minPrice !== null && price < minPrice) return false;
        if (maxPrice !== null && price > maxPrice) return false;
        return true;
      });
    }

    // Apply product type filter
    if (searchParams.type) {
      products = products.filter(
        (product) => product.productType === searchParams.type
      );
    }

    // Apply tags filter
    if (searchParams.tags) {
      const selectedTags = searchParams.tags.split(',');
      products = products.filter((product) =>
        selectedTags.some((tag) => product.tags.includes(tag))
      );
    }

    // Apply category-specific filters (filter by tags that match filter values)
    if (hasSpecificFilters && categoryConfig) {
      products = products.filter((product) => productMatchesFilters(product.tags, categoryFilters));
    }

    const hasFilterCriteria =
      Boolean(searchQuery.trim()) ||
      minPrice !== null ||
      maxPrice !== null ||
      Boolean(searchParams.type) ||
      Boolean(searchParams.tags) ||
      Object.values(categoryFilters).some((values) => values.length > 0);

    // Apply sorting
    const sortKey = searchParams.sort || 'default';
    switch (sortKey) {
      case 'price-asc':
        products.sort(
          (a, b) =>
            parseFloat(a.priceRange.minVariantPrice.amount) -
            parseFloat(b.priceRange.minVariantPrice.amount)
        );
        break;
      case 'price-desc':
        products.sort(
          (a, b) =>
            parseFloat(b.priceRange.minVariantPrice.amount) -
            parseFloat(a.priceRange.minVariantPrice.amount)
        );
        break;
      case 'newest':
        products.sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        break;
      case 'title-asc':
        products.sort((a, b) => a.title.localeCompare(b.title));
        break;
      case 'title-desc':
        products.sort((a, b) => b.title.localeCompare(a.title));
        break;
      default:
        // Shop all default view (no explicit sort or filter): interleave
        // available products across garment type / size / jewelry so page 1
        // shows variety without breaking pagination, filters or explicit sorts.
        if (collection.id === 'all-products' && !hasFilterCriteria) {
          products = mixProductsForVariety(products, { includeUnavailableTail: true });
        }
        break;
    }

    return products;
  }, [collection, searchQuery, searchParams, hasSpecificFilters, categoryConfig, categoryFilters]);

  // Pagination
  const itemsPerPage = 12;
  const currentPage = parseInt(searchParams.page || '1', 10);
  const totalPages = Math.ceil(filteredProducts.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedProducts = filteredProducts.slice(
    startIndex,
    startIndex + itemsPerPage
  );

  // Announce filter changes to screen readers
  const announceChange = useCallback((message: string) => {
    setAnnouncement(message);
    // Clear after announcement
    setTimeout(() => setAnnouncement(''), 1000);
  }, []);

  // Update URL with new params. Filter/sort/search changes REPLACE the
  // history entry so the phone Back button leaves the collection instead of
  // stepping back through every filter tap; only paging pushes an entry.
  const updateSearchParams = useCallback(
    (updates: Record<string, string>) => {
      const query = nextCollectionQuery(urlSearchParams.toString(), updates);
      const url = query ? `${pathname}?${query}` : pathname;
      if (Object.keys(updates).every((key) => key === 'page')) {
        router.push(url);
      } else {
        router.replace(url, { scroll: false });
      }
    },
    [router, pathname, urlSearchParams]
  );

  // Search icon/links land here with ?focus=search: put the cursor in the box.
  const focusSearch = urlSearchParams.get('focus') === 'search';
  useEffect(() => {
    if (focusSearch) document.getElementById('search-input')?.focus();
  }, [focusSearch]);

  // Re-apply the remembered size on a plain visit (once per collection; a size,
  // another filter or a search already in the URL wins).
  const sizeRestoredForRef = useRef<string | null>(null);
  useEffect(() => {
    if (sizeOptions.length === 0 || sizeRestoredForRef.current === collection.handle) return;
    sizeRestoredForRef.current = collection.handle;
    const params = new URLSearchParams(urlSearchParams.toString());
    params.delete('size');
    params.delete('focus');
    params.delete('page');
    params.delete('sort');
    const restore = sizeToRestore(
      urlSearchParams.get('size') ?? undefined,
      readSizePreference(),
      sizeOptions.map((o) => o.value),
      params.toString() !== ''
    );
    if (restore) updateSearchParams({ size: restore });
  }, [sizeOptions, collection.handle, urlSearchParams, updateSearchParams]);

  // Handle category filter changes
  const handleCategoryFilterChange = useCallback(
    (filterId: string, values: string[]) => {
      if (filterId === 'size' && isApparel) writeSizePreference(values);
      updateSearchParams({ [filterId]: values.join(',') });
      const filterLabel = categoryConfig?.filters.find((f) => f.id === filterId)?.label || filterId;
      if (values.length > 0) {
        announceChange(`${filterLabel} filter updated. ${values.length} option${values.length > 1 ? 's' : ''} selected.`);
      } else {
        announceChange(`${filterLabel} filter cleared.`);
      }
    },
    [updateSearchParams, categoryConfig, announceChange, isApparel]
  );

  const handlePriceChange = useCallback(
    (min: string, max: string) => {
      updateSearchParams({ minPrice: min, maxPrice: max });
      announceChange('Price range updated');
    },
    [updateSearchParams, announceChange]
  );

  const clearFilters = useCallback(() => {
    if (isApparel) writeSizePreference([]);
    router.replace(pathname, { scroll: false });
    setSearchQuery('');
    announceChange('All filters cleared.');
  }, [router, pathname, announceChange, isApparel]);

  // Check for active filters
  const activeFilterChips = useMemo(
    () =>
      buildActiveFilterChips({
        categoryConfig: hasSpecificFilters ? categoryConfig : undefined,
        categoryFilters,
        selectedType: searchParams.type,
        selectedTags: searchParams.tags?.split(',').filter(Boolean) || [],
        minPrice: searchParams.minPrice,
        maxPrice: searchParams.maxPrice,
        searchQuery,
      }),
    [hasSpecificFilters, categoryConfig, categoryFilters, searchParams, searchQuery]
  );

  const handleRemoveChip = useCallback(
    (chip: ActiveFilterChip) => {
      switch (chip.kind) {
        case 'category': {
          const current = categoryFilters[chip.filterId] || [];
          const next = current.filter((v) => v !== chip.value);
          handleCategoryFilterChange(chip.filterId, next);
          break;
        }
        case 'type':
          updateSearchParams({ type: '' });
          announceChange('Product type filter cleared.');
          break;
        case 'tag': {
          const current = searchParams.tags?.split(',').filter(Boolean) || [];
          const next = current.filter((t) => t !== chip.value);
          updateSearchParams({ tags: next.join(',') });
          announceChange(`${chip.label} filter removed.`);
          break;
        }
        case 'price':
          handlePriceChange('', '');
          break;
        case 'search':
          setSearchQuery('');
          updateSearchParams({ search: '' });
          announceChange('Search cleared.');
          break;
      }
    },
    [categoryFilters, handleCategoryFilterChange, updateSearchParams, announceChange, searchParams.tags, handlePriceChange]
  );

  const hasActiveFilters = activeFilterChips.length > 0;

  // Announce results count when filters change (using ref to avoid setState in effect)
  const prevFilteredCountRef = useRef(filteredProducts.length);
  useEffect(() => {
    if (hasActiveFilters && prevFilteredCountRef.current !== filteredProducts.length) {
      // Use setTimeout to avoid synchronous setState in effect
      const timeoutId = setTimeout(() => {
        setAnnouncement(`Showing ${filteredProducts.length} products.`);
        setTimeout(() => setAnnouncement(''), 1000);
      }, 0);
      prevFilteredCountRef.current = filteredProducts.length;
      return () => clearTimeout(timeoutId);
    }
  }, [filteredProducts.length, hasActiveFilters]);

  // Pagination renders real links (crawlable); a click still announces the
  // page and scrolls to the grid like before.
  const pageHref = useCallback(
    (page: number) => collectionPageHref(pathname, urlSearchParams.toString(), page),
    [pathname, urlSearchParams]
  );
  const handlePageClick = useCallback(
    (page: number) => {
      announceChange(`Page ${page} of ${totalPages}`);
      document.getElementById('product-grid')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    [totalPages, announceChange]
  );

  // Nothing listed yet: skip search, filters and sort, and point at what is in the shop.
  if (!collection.products.edges.some(({ node }) => isShowableProduct(node))) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <CollectionBreadcrumbs collectionTitle={collection.title} collectionHandle={collection.handle} crumbs={crumbs} />
        <EmptyCollection title={collection.title} handle={collection.handle} />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* ARIA Live Region for announcements */}
      <div
        ref={liveRegionRef}
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {announcement}
      </div>

      {/* Breadcrumbs */}
      <CollectionBreadcrumbs
        collectionTitle={collection.title}
        collectionHandle={collection.handle}
        crumbs={crumbs}
      />

      {/* Search and Controls Bar */}
      <div className="mb-6 flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div className="w-full sm:w-96">
          <SearchBar
            value={searchQuery}
            onChange={setSearchQuery}
            onSearch={(query) => {
              updateSearchParams({ search: query });
              if (query) {
                announceChange(`Searching for "${query}"`);
              }
            }}
          />
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          {/* Mobile Filter Button */}
          <button
            onClick={() => setIsMobileFilterOpen(true)}
            className="lg:hidden flex items-center gap-2 px-4 min-h-11 border border-gold/30 rounded-lg hover:bg-cream transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta focus-visible:ring-offset-2"
            aria-label="Open filters"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"
              />
            </svg>
            Filters
            {hasActiveFilters && (
              <span className="bg-primary-600 text-white text-xs px-2 py-0.5 rounded-full">
                •
              </span>
            )}
          </button>

          <SortDropdown
            value={searchParams.sort || 'default'}
            onChange={(value) => {
              updateSearchParams({ sort: value });
              const sortLabels: Record<string, string> = {
                'default': 'Featured',
                'price-asc': 'Price: Low to High',
                'price-desc': 'Price: High to Low',
                'newest': 'Newest',
                'title-asc': 'Name: A to Z',
                'title-desc': 'Name: Z to A',
              };
              announceChange(`Sorted by ${sortLabels[value] || value}`);
            }}
          />
        </div>
      </div>

      <div className="flex gap-8">
        {/* Desktop Filter Panel */}
        <aside className="hidden lg:block w-64 shrink-0" aria-label="Product filters">
          <div
            data-testid="desktop-filter-scroll"
            className="filter-sidebar-scroll sticky top-20 max-h-[calc(100dvh-6rem)] overflow-y-auto overscroll-contain [scrollbar-gutter:stable]"
          >
            {hasSpecificFilters && categoryConfig ? (
              <CategoryFilterPanel
                config={categoryConfig}
                selectedFilters={categoryFilters}
                onFilterChange={handleCategoryFilterChange}
                onClearFilters={clearFilters}
                hasActiveFilters={hasActiveFilters}
                minPrice={searchParams.minPrice}
                maxPrice={searchParams.maxPrice}
                onPriceChange={handlePriceChange}
              />
            ) : (
              <FilterPanel
                key={`${searchParams.minPrice}-${searchParams.maxPrice}`}
                productTypes={productTypes}
                tags={allTags}
                selectedType={searchParams.type}
                selectedTags={searchParams.tags?.split(',').filter(Boolean) || []}
                minPrice={searchParams.minPrice}
                maxPrice={searchParams.maxPrice}
                onTypeChange={(type) => {
                  updateSearchParams({ type });
                  announceChange(type ? `Filtered by ${type}` : 'Type filter cleared');
                }}
                onTagsChange={(tags) => {
                  updateSearchParams({ tags: tags.join(',') });
                  announceChange(`${tags.length} tags selected`);
                }}
                onPriceChange={handlePriceChange}
                onClearFilters={clearFilters}
                hasActiveFilters={hasActiveFilters}
              />
            )}
          </div>
        </aside>

        {/* Product Grid */}
        <div className="min-w-0 flex-1" id="product-grid">
          <h2 className="sr-only">Products</h2>
          {/* Size pick (fix 5): one compact dropdown at the top of the list,
              remembered across visits. */}
          {sizeOptions.length > 0 && (
            <div className="mb-5 flex items-center gap-3">
              <label htmlFor="size-pick" className="text-sm font-semibold text-ink-brown">
                Your size
              </label>
              <select
                id="size-pick"
                value={categoryFilters.size?.length === 1 ? categoryFilters.size[0] : ''}
                onChange={(e) =>
                  handleCategoryFilterChange('size', e.target.value ? [e.target.value] : [])
                }
                className="min-h-11 px-3 pr-8 rounded-lg border border-ink-brown/40 bg-cream text-ink-brown text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta focus-visible:ring-offset-2"
              >
                <option value="">All sizes</option>
                {sizeOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Results Count */}
          <div className="mb-3 text-sm text-earth" aria-live="polite">
            Showing {paginatedProducts.length} of {filteredProducts.length}{' '}
            products
          </div>

          {/* Active filter chips — keep selections clear even when sidebar groups are collapsed */}
          {activeFilterChips.length > 0 && (
            <div
              data-testid="active-filter-chips"
              className="mb-5 flex flex-wrap items-center gap-2"
              role="region"
              aria-label="Active filters"
            >
              {activeFilterChips.map((chip) => {
                const chipKey =
                  chip.kind === 'category'
                    ? `${chip.filterId}:${chip.value}`
                    : chip.kind === 'price'
                      ? 'price'
                      : `${chip.kind}:${chip.value}`;

                return (
                  <button
                    key={chipKey}
                    type="button"
                    onClick={() => handleRemoveChip(chip)}
                    aria-label={`Remove ${chip.groupLabel}: ${chip.label}`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-cream border border-gold/35 text-xs font-medium text-earth hover:border-primary-600 hover:bg-parchment-deep/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2"
                  >
                    <span className="text-ink-brown">{chip.groupLabel}:</span>
                    <span>{chip.label}</span>
                    <span aria-hidden="true" className="text-ink-brown ml-0.5">
                      ×
                    </span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={clearFilters}
                className="text-xs font-medium text-primary-700 hover:text-primary-800 underline underline-offset-4 px-1.5 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-600 focus-visible:ring-offset-2 rounded"
              >
                Clear all
              </button>
            </div>
          )}

          {/* Products */}
          {paginatedProducts.length > 0 ? (
            <>
              <div
                data-testid="product-grid"
                className="grid grid-cols-2 gap-x-3 gap-y-6 sm:gap-6 xl:grid-cols-3"
                role="list"
                aria-label="Products"
              >
                {paginatedProducts.map((product, index) => (
                  <div key={product.id} role="listitem">
                    {/* First card is the LCP; the rest stay lazy (see ProductCard). Two-up on phones. */}
                    <ProductCard
                      product={product}
                      loadHint={index === 0 ? 'lcp' : undefined}
                      phoneColumns={2}
                    />
                  </div>
                ))}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <nav
                  className="mt-8 flex items-center justify-center gap-2"
                  aria-label="Pagination"
                >
                  {/* Real links (not buttons) so crawlers can follow every page. */}
                  {currentPage > 1 ? (
                    <Link
                      href={pageHref(currentPage - 1)}
                      onClick={() => handlePageClick(currentPage - 1)}
                      scroll={false}
                      rel="prev"
                      className="px-4 min-h-11 inline-flex items-center border border-gold/30 rounded-lg hover:bg-cream transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta focus-visible:ring-offset-2 text-ink-brown"
                      aria-label="Go to previous page"
                    >
                      Previous
                    </Link>
                  ) : (
                    <span className="px-4 min-h-11 inline-flex items-center border border-gold/30 rounded-lg hover:bg-cream transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta focus-visible:ring-offset-2 text-ink-brown opacity-50 cursor-not-allowed" aria-disabled="true">
                      Previous
                    </span>
                  )}

                  <div className="flex items-center gap-1" role="group" aria-label="Page numbers">
                    {Array.from({ length: totalPages }, (_, i) => i + 1)
                      .filter((page) => {
                        // Show first, last, current, and adjacent pages
                        return (
                          page === 1 ||
                          page === totalPages ||
                          Math.abs(page - currentPage) <= 1
                        );
                      })
                      .map((page, idx, arr) => {
                        // Add ellipsis between non-consecutive pages
                        const prevPage = arr[idx - 1];
                        const showEllipsis = prevPage && page - prevPage > 1;

                        return (
                          <div key={page} className="flex items-center gap-1">
                            {showEllipsis && (
                              <span className="px-2 text-neutral-400" aria-hidden="true">
                                ...
                              </span>
                            )}
                            <Link
                              href={pageHref(page)}
                              onClick={() => handlePageClick(page)}
                              scroll={false}
                              className={`min-w-11 min-h-11 px-3 inline-flex items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta focus-visible:ring-offset-2 ${page === currentPage
                                  ? 'bg-primary-600 text-white'
                                  : 'border border-gold/30 hover:bg-cream text-ink-brown'
                                }`}
                              aria-label={`Go to page ${page}`}
                              aria-current={page === currentPage ? 'page' : undefined}
                            >
                              {page}
                            </Link>
                          </div>
                        );
                      })}
                  </div>

                  {currentPage < totalPages ? (
                    <Link
                      href={pageHref(currentPage + 1)}
                      onClick={() => handlePageClick(currentPage + 1)}
                      scroll={false}
                      rel="next"
                      className="px-4 min-h-11 inline-flex items-center border border-gold/30 rounded-lg hover:bg-cream transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta focus-visible:ring-offset-2 text-ink-brown"
                      aria-label="Go to next page"
                    >
                      Next
                    </Link>
                  ) : (
                    <span className="px-4 min-h-11 inline-flex items-center border border-gold/30 rounded-lg hover:bg-cream transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta focus-visible:ring-offset-2 text-ink-brown opacity-50 cursor-not-allowed" aria-disabled="true">
                      Next
                    </span>
                  )}
                </nav>
              )}
            </>
          ) : (
            // Empty State
            <div className="text-center py-12" role="status">
              <svg
                className="mx-auto h-12 w-12 text-neutral-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              <h3 className="mt-4 text-lg font-medium text-ink-brown">No products found</h3>
              <p className="mt-2 text-earth">Try adjusting your filters or search query</p>
              {hasActiveFilters && (
                <Button
                  onClick={clearFilters}
                  variant="primary"
                  size="sm"
                  className="mt-4"
                >
                  Clear all filters
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      <MobileFilterDrawer
        key={`${searchParams.minPrice}-${searchParams.maxPrice}`}
        isOpen={isMobileFilterOpen}
        onClose={() => setIsMobileFilterOpen(false)}
        productTypes={productTypes}
        tags={allTags}
        selectedType={searchParams.type}
        selectedTags={searchParams.tags?.split(',').filter(Boolean) || []}
        minPrice={searchParams.minPrice}
        maxPrice={searchParams.maxPrice}
        onTypeChange={(type) => {
          updateSearchParams({ type });
          announceChange(type ? `Filtered by ${type}` : 'Type filter cleared');
        }}
        onTagsChange={(tags) => {
          updateSearchParams({ tags: tags.join(',') });
          announceChange(`${tags.length} tags selected`);
        }}
        onPriceChange={handlePriceChange}
        onClearFilters={clearFilters}
        hasActiveFilters={hasActiveFilters}
        categoryPanel={
          hasSpecificFilters && categoryConfig ? (
            <CategoryFilterPanel
              config={categoryConfig}
              selectedFilters={categoryFilters}
              onFilterChange={handleCategoryFilterChange}
              onClearFilters={clearFilters}
              hasActiveFilters={hasActiveFilters}
              minPrice={searchParams.minPrice}
              maxPrice={searchParams.maxPrice}
              onPriceChange={handlePriceChange}
            />
          ) : undefined
        }
      />
    </div>
  );
}
