/**
 * Collection filters: exact tag matching, OR within a group / AND across groups,
 * dead-end options hidden, and every catalog tag maps to a filter option.
 * Run: npm run test:category-filters
 */
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import {
  APPAREL_SIZE_ORDER,
  TIE_DYE_GARMENTS,
  availableFilterConfig,
  nextCollectionQuery,
  productFacets,
  getCategoryFilters,
  productMatchesFilters,
  tagMatches,
} from '../lib/category-filters';
import { toCatalogRow } from '../lib/catalog-sync';


// 1. Exact matching — the old substring rule made size "s" match "design:spiral".
assert.equal(tagMatches(['size:s'], 'size', 's'), true);
assert.equal(tagMatches(['design:spiral', 'design:stripes'], 'size', 's'), false);
assert.equal(tagMatches(['Size:S'], 'size', 's'), true, 'case-insensitive');
assert.equal(tagMatches(['rainbow'], 'color', 'rainbow'), true, 'legacy plain tag still matches');
assert.equal(tagMatches(['color:rainbow'], 'design', 'rainbow'), false, 'group must match');

// 2. OR within a group, AND across groups.
const guitarS = ['size:s', 'design:guitar', 'color:rainbow'];
const heartM = ['size:m', 'design:heart', 'color:green'];
assert.equal(productMatchesFilters(guitarS, { size: ['s', 'm'] }), true);
assert.equal(productMatchesFilters(heartM, { size: ['s'] }), false);
assert.equal(productMatchesFilters(guitarS, { size: ['s'], design: ['heart'] }), false);
assert.equal(productMatchesFilters(heartM, { size: ['m'], design: ['heart', 'guitar'] }), true);
assert.equal(productMatchesFilters(heartM, { size: [] }), true, 'empty group is inactive');

// 3. Only options some product has are offered; empty groups vanish.
const tieDye = getCategoryFilters('tie-dye')!;
const avail = availableFilterConfig(tieDye, [guitarS, heartM]);
const opts = (id: string) => avail.filters.find((f) => f.id === id)?.options?.map((o) => o.value);
assert.deepEqual(opts('size'), ['s', 'm']);
assert.deepEqual(opts('design'), ['heart', 'guitar']);
assert.deepEqual(availableFilterConfig(tieDye, [['size:s']]).filters.map((f) => f.id), ['size']);

// 4. Catalog tags in a known group must be a known option (catches typos like design:guiter).
function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows.filter((r) => r.some(Boolean));
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}
// Every collection with a filter config is checked (tie-dye sizes, jewelry stone/metal/type, …).
const groupsFor = (collection: string) => {
  const cfg = getCategoryFilters(collection);
  return cfg && new Map(cfg.filters.map((f) => [f.id, new Set(f.options?.map((o) => o.value))]));
};
const unknown: string[] = [];
const tagged: Record<string, number> = {};
for (const rec of parseCsv(readFileSync('catalog/products.csv', 'utf8'))) {
  const { row } = toCatalogRow(rec);
  for (const c of row.collections) {
    const groups = groupsFor(c);
    if (!groups) continue;
    if (row.tags.length) tagged[c] = (tagged[c] ?? 0) + 1;
    for (const t of row.tags) {
      const [g, v] = t.split(':');
      if (groups.has(g) && !groups.get(g)!.has(v)) unknown.push(`${row.handle} (${c}): ${t}`);
    }
  }
}
assert.deepEqual(unknown, [], 'catalog tags with no matching filter option');
assert.ok(tagged['tie-dye'] && tagged['jewelry'], 'tie-dye and jewelry catalog rows are both checked');

// 5. Jewelry offers the stones the catalog uses (fire agate pendant, bracelets).
const jewelry = getCategoryFilters('jewelry')!;
assert.ok(productMatchesFilters(['jewelry-type:pendant', 'stone:fire-agate'], { stone: ['fire-agate'] }));
assert.deepEqual(
  availableFilterConfig(jewelry, [['jewelry-type:pendant', 'stone:fire-agate', 'metal:sterling-silver']])
    .filters.find((f) => f.id === 'stone')?.options?.map((o) => o.value),
  ['fire-agate'],
);

// 6. Pre-added options for future batches exist with these exact tag values, and a
// product tagged with one makes that option appear (so new batches need tags only, no PR).
const preAdded: [string, string, string[]][] = [
  ['tie-dye', 'size', ['2t', '3t', '4t', '5t', 'youth-4', 'youth-6', 'youth-8', 'youth-10', 'youth-12',
    'youth-s', 'youth-m', 'youth-l', 'youth-xl', '1x']],
  ['tie-dye', 'garment', ['tee', 'onesie', 'long-sleeve', 'long-sleeve-crop-top', 'sweatshirt',
    'hoodie', 'dress', 'pants', 'handkerchief', 'tapestry']],
  ['jewelry', 'stone', ['clear-quartz', 'carnelian', 'aventurine', 'lapis-lazuli', 'sodalite',
    'amazonite', 'rhodonite', 'unakite', 'howlite', 'lepidolite', 'pyrite', 'aquamarine',
    'peridot', 'rhodochrosite', 'ocean-jasper']],
];
for (const [collection, group, values] of preAdded) {
  const cfg = getCategoryFilters(collection)!;
  for (const v of values) {
    const tags = [`${group}:${v}`];
    const shown = availableFilterConfig(cfg, [tags]).filters.find((f) => f.id === group)?.options?.map((o) => o.value);
    assert.deepEqual(shown, [v], `${collection} ${group}:${v} should be offered when a product has it`);
    assert.ok(productMatchesFilters(tags, { [group]: [v] }), `${group}:${v} matches`);
  }
}

// 7. Kids' sizes: one size order, kept apart from adult, and the photo tool can only
// write tags the site knows (scripts/photos/wf_photos.py PROFILES / YOUTH_CODES / TODDLER_CODES).
assert.deepEqual([...APPAREL_SIZE_ORDER], [
  '0-3m', '3-6m', '6-9m', '12m', '18m', '24m',
  '2t', '3t', '4t', '5t',
  'youth-4', 'youth-6', 'youth-8', 'youth-10', 'youth-12',
  'youth-s', 'youth-m', 'youth-l', 'youth-xl',
  'xs', 's', 'm', 'l', 'xl', '1x', '2xl', '3xl',
], 'size order: baby, toddler, youth (ages, then letters), adult — each smallest first');
assert.deepEqual(productFacets(['garment:dress', 'size:youth-8'], 'Tie-Dye').map((f) => f.label), ['Age 8', 'Dress']);
assert.equal(productMatchesFilters(['garment:tee', 'size:4t'], { size: ['youth-4'] }), false, 'toddler 4T is not age 4');
assert.equal(productMatchesFilters(['garment:tee', 'size:youth-s'], { size: ['s'] }), false, 'adult S never shows a youth S tee');
assert.equal(productMatchesFilters(['garment:tee', 'size:s'], { size: ['youth-s'] }), false, 'youth S never shows an adult S tee');
assert.equal(productMatchesFilters(['garment:tee', 'size:4t'], { size: ['4t'], garment: ['tee'] }), true);
assert.deepEqual(productFacets(['garment:tee', 'size:youth-m'], 'Tie-Dye').map((f) => f.label), ['Youth M', 'T-Shirt']);
assert.deepEqual(productFacets(['garment:tee', 'size:5t'], 'Tie-Dye').map((f) => f.label), ['5T', 'T-Shirt']);
assert.deepEqual(productFacets(['garment:dress', 'size:m'], 'Tie-Dye').map((f) => f.label), ['Medium', 'Dress']);
assert.deepEqual(productFacets(['garment:tapestry'], 'Tie-Dye').map((f) => f.label), ['Tapestry']);
{
  const py = readFileSync('scripts/photos/wf_photos.py', 'utf8');
  const profiles = py.slice(py.indexOf('PROFILES = {'), py.indexOf('TYPE_FOLDERS = {'));
  const keys = [...profiles.matchAll(/^    '([a-z-]+)': dict\(/gm)].map((m) => m[1]);
  assert.ok(keys.length >= 9, `found photo profiles: ${keys}`);
  const block = (name: string) => profiles.slice(profiles.indexOf(`'${name}': dict(`)).split(/\n    '[a-z-]+': dict\(/)[0];
  for (const k of keys) {
    const garment = block(k).match(/tag='([a-z-]+)'/)?.[1] ?? k;
    assert.ok(TIE_DYE_GARMENTS.includes(garment), `photo profile ${k} writes garment:${garment}, which the site has no filter for`);
  }
  const codes = (name: string) => [...(py.match(new RegExp(`${name} = \\(([^)]*)\\)`))?.[1] ?? '').matchAll(/'([^']+)'/g)].map((m) => m[1]);
  const youth = [...codes('YOUTH_AGE_CODES'), ...codes('YOUTH_CODES')].map((c) => `youth-${c.toLowerCase()}`);
  const toddler = codes('TODDLER_CODES').map((c) => c.toLowerCase());
  assert.deepEqual(youth, ['youth-4', 'youth-6', 'youth-8', 'youth-10', 'youth-12', 'youth-s', 'youth-m', 'youth-l', 'youth-xl']);
  assert.deepEqual(toddler, ['2t', '3t', '4t', '5t']);
  for (const v of [...youth, ...toddler]) assert.ok(APPAREL_SIZE_ORDER.includes(v), `photo tool size ${v} missing from the site`);
}

// Collection query: one URL per change, so a price range keeps both ends.
assert.equal(nextCollectionQuery('tags=a&page=3', { minPrice: '20', maxPrice: '60' }), 'tags=a&minPrice=20&maxPrice=60', 'range sets both keys, resets page');
assert.equal(nextCollectionQuery('minPrice=20&maxPrice=60', { minPrice: '', maxPrice: '' }), '', 'empty values remove keys');
assert.equal(nextCollectionQuery('sort=price-asc', { page: '2' }), 'sort=price-asc&page=2', 'paging keeps filters');

// PDP facet row: known group:value tags only, category filter order, links filter the category.
{
  const f = productFacets(['color:black', 'color:rainbow', 'design:yin-yang', 'garment:tee', 'size:s', 'ci', 'featured'], 'Tie-Dye');
  assert.deepEqual(f.map((x) => x.label), ['Small', 'T-Shirt', 'Yin-Yang', 'Rainbow', 'Black'], 'labels in filter order; unknown tags dropped');
  assert.equal(f.find((x) => x.label === 'Rainbow')?.href, '/collections/tie-dye?color=rainbow', 'facet links to filtered category');
  assert.equal(productFacets(['color:rainbow'], 'Mystery').length > 0, true, 'unknown type falls back to best-matching config');
  assert.deepEqual(productFacets(['rainbow', 'tee'], 'Tie-Dye'), [], 'plain tags are not facets');
}

console.log(`PASS — exact tag filters; tagged rows checked: ${JSON.stringify(tagged)}, all tags known`);

// Shop all and Crystals offer grouped filters, never raw `group:value` codes, and
// products still link to their own category rather than to these mixed lists.
for (const handle of ['all', 'crystals']) {
  const mixed = getCategoryFilters(handle)!;
  assert.ok(mixed.priceRange, `${handle} keeps the price filter`);
  for (const f of mixed.filters)
    for (const o of f.options ?? []) assert.ok(!o.label.includes(':'), `${handle}: ${o.label}`);
}
assert.equal(getCategoryFilters('all')!.filters[0].id, 'size', 'size comes first on Shop all');
assert.ok(productFacets(guitarS).every((f) => f.href.startsWith('/collections/tie-dye?')));
assert.ok(productFacets(['jewelry-type:bracelet', 'stone:jade']).every((f) => f.href.startsWith('/collections/jewelry?')));
