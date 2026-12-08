/**
 * Collection filters: exact tag matching, OR within a group / AND across groups,
 * dead-end options hidden, and every catalog tag maps to a filter option.
 * Run: npm run test:category-filters
 */
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import {
  availableFilterConfig,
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
const groups = new Map(tieDye.filters.map((f) => [f.id, new Set(f.options?.map((o) => o.value))]));
const unknown: string[] = [];
let tagged = 0;
for (const rec of parseCsv(readFileSync('catalog/products.csv', 'utf8'))) {
  const { row } = toCatalogRow(rec);
  if (!row.collections.includes('tie-dye')) continue;
  if (row.tags.length) tagged++;
  for (const t of row.tags) {
    const [g, v] = t.split(':');
    if (groups.has(g) && !groups.get(g)!.has(v)) unknown.push(`${row.handle}: ${t}`);
  }
}
assert.deepEqual(unknown, [], 'catalog tags with no matching filter option');

console.log(`PASS — exact tag filters; ${tagged} tie-dye products tagged, all tags known`);
