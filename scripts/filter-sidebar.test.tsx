/**
 * Desktop & mobile filter panels:
 *  - panels themselves are never `sticky` (desktop sticky + bounded scroll lives
 *    in CollectionContent's <aside> wrapper so MobileFilterDrawer stays clean);
 *  - filter sections start collapsed so every heading fits above the fold;
 *  - active selection counts stay visible on collapsed headers;
 *  - no nested option-list scroll container inside FilterPanel.
 *
 * Run: npm run test:filter-sidebar
 */
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import CategoryFilterPanel from '../components/category-filter-panel';
import FilterPanel from '../components/filter-panel';
import { getCategoryFilters } from '../lib/category-filters';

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

check('FilterPanel has no sticky class, starts collapsed, and has no nested scroll trap', () => {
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
  assert.match(html, /Price Range<\/h3><span[^>]*>1<\/span>/, 'Price Range badge stays visible while collapsed');
  assert.match(html, /Product Type<\/h3><span[^>]*>1<\/span>/, 'Product Type badge stays visible while collapsed');
  assert.match(html, /Tags<\/h3><span[^>]*>2<\/span>/, 'Tags badge stays visible while collapsed');
});

if (failures > 0) process.exit(1);
