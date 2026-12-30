/**
 * Desktop & mobile filter panels (Phase 1 + Phase 2):
 *  - panels themselves are never `sticky` (desktop sticky + bounded scroll lives
 *    in CollectionContent's <aside> wrapper so MobileFilterDrawer stays clean);
 *  - filter sections start collapsed so every heading fits above the fold;
 *  - active selection counts stay visible on collapsed headers;
 *  - no nested option-list scroll container inside FilterPanel;
 *  - apparel sizes group into compact Adult / Youth / Infant & Toddler grids,
 *    while non-apparel sizes (Artwork) stay standard checkboxes;
 *  - active filter chips render human-readable labels and never expose raw tags;
 *  - collection filter order leads with the most useful shopping dimension.
 *
 * Run: npm run test:filter-sidebar
 */
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import CategoryFilterPanel from '../components/category-filter-panel';
import FilterPanel from '../components/filter-panel';
import { getCategoryFilters } from '../lib/category-filters';
import { buildActiveFilterChips, groupApparelSizes } from '../lib/filter-ui';

let failures = 0;
function check(name: string, fn: () => void) {
  try {
    fn();
    console.log(`PASS: ${name}`);
  } catch (err) {
    failures += 1;
    console.error(`FAIL: ${name}\n   ${(err as Error).message}`);
  }
}

const noop = () => {};

check('CategoryFilterPanel has no sticky class and starts all Tie-Dye sections collapsed', () => {
  const tieDye = getCategoryFilters('tie-dye')!;
  const html = renderToStaticMarkup(
    createElement(CategoryFilterPanel, {
      config: tieDye,
      selectedFilters: {},
      onFilterChange: noop,
      onClearFilters: noop,
      hasActiveFilters: false,
      onPriceChange: noop,
    }),
  );

  assert.doesNotMatch(html, /\bsticky\b/, 'CategoryFilterPanel must not apply sticky itself');
  for (const section of tieDye.filters) {
    assert.match(
      html,
      new RegExp(`aria-expanded="false"[^>]*aria-controls="filter-section-${section.id}"`),
      `${section.label} section should start collapsed`,
    );
  }
  assert.doesNotMatch(html, /type="checkbox"/, 'no checkbox options rendered while all sections are collapsed');
});

check('CategoryFilterPanel displays active selection counts even while collapsed', () => {
  const tieDye = getCategoryFilters('tie-dye')!;
  const html = renderToStaticMarkup(
    createElement(CategoryFilterPanel, {
      config: tieDye,
      selectedFilters: { size: ['m', 'l'], color: ['rainbow'] },
      onFilterChange: noop,
      onClearFilters: noop,
      hasActiveFilters: true,
      onPriceChange: noop,
    }),
  );

  assert.match(html, /Size<span[^>]*>2<\/span>/, 'Size collapsed header shows count badge 2');
  assert.match(html, /Color<span[^>]*>1<\/span>/, 'Color collapsed header shows count badge 1');
  assert.match(html, />Clear all</, 'Clear all button is shown when filters are active');
});

check('FilterPanel shares FilterAccordionSection, starts collapsed, and has no sticky/nested scroll', () => {
  const html = renderToStaticMarkup(
    createElement(FilterPanel, {
      productTypes: ['Tie-Dye', 'Leather'],
      tags: ['spiral', 'heart', 'rainbow'],
      selectedType: 'Tie-Dye',
      selectedTags: ['spiral', 'rainbow'],
      minPrice: '20',
      maxPrice: '60',
      onTypeChange: noop,
      onTagsChange: noop,
      onPriceChange: noop,
      onClearFilters: noop,
      hasActiveFilters: true,
    }),
  );

  assert.doesNotMatch(html, /\bsticky\b/, 'FilterPanel must not apply sticky itself');
  assert.doesNotMatch(html, /overflow-y-auto|max-h-64/, 'FilterPanel must not nest an inner scroll container');
  assert.match(html, /aria-expanded="false"[^>]*aria-controls="filter-panel-price"/, 'Price Range starts collapsed');
  assert.match(html, /aria-expanded="false"[^>]*aria-controls="filter-panel-type"/, 'Product Type starts collapsed');
  assert.match(html, /aria-expanded="false"[^>]*aria-controls="filter-panel-tags"/, 'Tags starts collapsed');
  assert.match(html, /Price Range<span[^>]*>1<\/span>/, 'Price Range badge stays visible while collapsed');
  assert.match(html, /Product Type<span[^>]*>1<\/span>/, 'Product Type badge stays visible while collapsed');
  assert.match(html, /Tags<span[^>]*>2<\/span>/, 'Tags badge stays visible while collapsed');
});

check('groupApparelSizes buckets Adult, Youth, and Infant & Toddler sizes and omits empty groups', () => {
  const tieDyeSizes = getCategoryFilters('tie-dye')!.filters.find((f) => f.id === 'size')!.options!;
  const groups = groupApparelSizes(tieDyeSizes);
  assert.ok(groups, 'tie-dye sizes should bucket into apparel groups');
  assert.deepEqual(
    groups.map((g) => g.label),
    ['Adult', 'Youth', 'Infant & Toddler'],
  );
  assert.deepEqual(
    groups[0].options.map((o) => o.shortLabel),
    ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL'],
  );
  assert.deepEqual(
    groups[1].options.map((o) => o.shortLabel),
    ['S', 'M', 'L', 'XL'],
  );
  assert.equal(groups[2].options[0].shortLabel, '0–3m');

  const partial = groupApparelSizes([
    { value: 'm', label: 'Medium' },
    { value: 'l', label: 'Large' },
  ]);
  assert.deepEqual(partial?.map((g) => g.id), ['adult'], 'empty youth/infant buckets are omitted');

  const artSizes = getCategoryFilters('artwork')!.filters.find((f) => f.id === 'size')!.options!;
  assert.equal(groupApparelSizes(artSizes), null, 'artwork sizes stay normal checkboxes');
});

check('buildActiveFilterChips builds human-readable chips without raw group:value codes', () => {
  const tieDye = getCategoryFilters('tie-dye')!;
  const chips = buildActiveFilterChips({
    categoryConfig: tieDye,
    categoryFilters: { size: ['m'], design: ['spiral'] },
    selectedTags: ['featured', 'color:rainbow'],
    minPrice: '25',
    maxPrice: '75',
    searchQuery: '  guitar  ',
  });

  assert.deepEqual(
    chips.map((c) => `${c.groupLabel}: ${c.label}`),
    ['Size: Medium', 'Design: Spiral', 'Tag: featured', 'Price: $25–$75', 'Search: "guitar"'],
  );

  const minOnly = buildActiveFilterChips({
    categoryFilters: {},
    selectedTags: [],
    minPrice: '40',
  });
  assert.equal(minOnly[0]?.label, '$40+');

  const maxOnly = buildActiveFilterChips({
    categoryFilters: {},
    selectedTags: [],
    maxPrice: '50',
  });
  assert.equal(maxOnly[0]?.label, 'Up to $50');
});

check('collection filter order leads with the primary browsing dimension', () => {
  assert.equal(getCategoryFilters('tie-dye')!.filters[0].id, 'size');
  assert.equal(getCategoryFilters('all')!.filters[0].id, 'size');
  assert.equal(getCategoryFilters('leather')!.filters[0].id, 'product-type');
  assert.equal(getCategoryFilters('jewelry')!.filters[0].id, 'jewelry-type');
  assert.equal(getCategoryFilters('artwork')!.filters[0].id, 'medium');
  assert.equal(getCategoryFilters('crystals')!.filters[0].id, 'stone');
});

if (failures > 0) process.exit(1);
