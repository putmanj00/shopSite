/**
 * Focused check for the entry-model normalizer (lib/product-entry.ts, S3).
 *
 * Pure logic assertions (no DOM / React) — mirrors the self-contained tsx style
 * of button-variants.test.ts. Run: npm run test:entry
 *
 * Guards the contract that matters for the funnel: products with NO metafields
 * (the current seed catalog — SHOP-01 data entry pending) must normalize to an
 * empty-but-valid entry so the PLP/PDP render sanely; and admin-entered values
 * ("№ 219", "One of One") must parse to the canonical shape.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ShopifyProduct, ShopifyMetafield } from '../types/shopify';
import { readTable } from '../lib/catalog-sync';
import {
  parseEntry,
  formatEntryNo,
  formatMakerAttribution,
  entryNoFromMetafields,
  isOneOfOne,
  soldStateLabel,
} from '../lib/product-entry';

let failures = 0;
function check(name: string, fn: () => void) {
  try {
    fn();
    console.log(`✅ ${name}`);
  } catch (err) {
    failures += 1;
    console.error(`❌ ${name}\n   ${(err as Error).message}`);
  }
}

// Minimal product factory — parseEntry only reads `metafields`.
function product(
  metafields?: (ShopifyMetafield | null)[]
): ShopifyProduct {
  return { metafields } as ShopifyProduct;
}
function mf(key: string, value: string, type = 'single_line_text_field'): ShopifyMetafield {
  return { namespace: 'custom', key, value, type };
}

check('zero-metafield product → all-null entry (fallback path)', () => {
  const e = parseEntry(product(undefined));
  assert.equal(e.entryNo, null);
  assert.equal(e.technique, null);
  assert.equal(e.maker, null);
  assert.equal(e.gathered, null);
  assert.equal(e.edition, null);
  assert.equal(isOneOfOne(e), false);
});

check('sparse metafields array (null slots for unset keys) is tolerated', () => {
  const e = parseEntry(product([mf('entry_no', '219'), null, null, null, null]));
  assert.equal(e.entryNo, 219);
  assert.equal(e.technique, null);
});

check('full entry normalizes every field', () => {
  const e = parseEntry(
    product([
      mf('entry_no', '219', 'number_integer'),
      mf('technique', 'ice-dye over split-fold'),
      mf('maker', 'Karen — dye vats'),
      mf('gathered', 'June 2026, Alexandria KY'),
      mf('edition', 'one_of_one'),
    ])
  );
  assert.equal(e.entryNo, 219);
  assert.equal(e.technique, 'ice-dye over split-fold');
  assert.equal(e.maker, 'Karen — dye vats');
  assert.equal(e.gathered, 'June 2026, Alexandria KY');
  assert.equal(e.edition, 'one_of_one');
  assert.equal(isOneOfOne(e), true);
});

check('entry_no tolerates admin formats and rejects invalid', () => {
  assert.equal(parseEntry(product([mf('entry_no', '№ 219')])).entryNo, 219);
  assert.equal(parseEntry(product([mf('entry_no', '#7')])).entryNo, 7);
  assert.equal(parseEntry(product([mf('entry_no', '0')])).entryNo, null);
  assert.equal(parseEntry(product([mf('entry_no', 'abc')])).entryNo, null);
  assert.equal(parseEntry(product([mf('entry_no', '  ')])).entryNo, null);
});

check('edition normalizes spacing/case; unknown → null (treated small-run)', () => {
  assert.equal(parseEntry(product([mf('edition', 'One of One')])).edition, 'one_of_one');
  assert.equal(parseEntry(product([mf('edition', 'one of one')])).edition, 'one_of_one');
  assert.equal(parseEntry(product([mf('edition', 'Small Run')])).edition, 'small_run');
  assert.equal(parseEntry(product([mf('edition', 'small-run')])).edition, 'small_run');
  const weird = parseEntry(product([mf('edition', 'limited')]));
  assert.equal(weird.edition, null);
  assert.equal(isOneOfOne(weird), false); // unknown is NOT locked as unique
});

check('blank text values collapse to null', () => {
  const e = parseEntry(product([mf('technique', '   '), mf('maker', '')]));
  assert.equal(e.technique, null);
  assert.equal(e.maker, null);
});

check('soldStateLabel: one-of-a-kind "Sold", everything else "Sold out" (2026-12-29)', () => {
  assert.equal(soldStateLabel(parseEntry(product([mf('edition', 'one_of_one')]))), 'Sold');
  for (const fields of [[mf('edition', 'small_run')], [mf('edition', 'limited')], undefined]) {
    assert.equal(soldStateLabel(parseEntry(product(fields))), 'Sold out');
  }
});

check('formatEntryNo renders № prefix or empty string', () => {
  assert.equal(formatEntryNo(219), '№ 219');
  assert.equal(formatEntryNo(null), '');
});

check('entryNoFromMetafields reads cart-line light product (S6 cart plate)', () => {
  // Cart lines carry only a sparse metafields array, not a full ShopifyProduct.
  assert.equal(entryNoFromMetafields(undefined), null); // zero-metafield seed → no eyebrow
  assert.equal(entryNoFromMetafields([]), null);
  assert.equal(entryNoFromMetafields([mf('entry_no', '219')]), 219);
  assert.equal(entryNoFromMetafields([null, mf('entry_no', '№ 7')]), 7); // sparse + admin format
  assert.equal(entryNoFromMetafields([mf('entry_no', '0')]), null); // non-positive rejected
  assert.equal(entryNoFromMetafields([mf('technique', 'ice-dye')]), null); // no entry_no key
  // Same string the drawer renders through formatEntryNo.
  assert.equal(formatEntryNo(entryNoFromMetafields([mf('entry_no', '219')])), '№ 219');
});

check('formatMakerAttribution returns Selected by Wildenflower unchanged (never prefixed with by)', () => {
  const selected = parseEntry(product([mf('maker', 'Selected by Wildenflower')]));
  assert.equal(
    formatMakerAttribution(selected, 'Wildenflower', { prefixFallbackWithBy: true }),
    'Selected by Wildenflower'
  );
  assert.equal(formatMakerAttribution(selected, 'Wildenflower'), 'Selected by Wildenflower');
  assert.equal(
    formatMakerAttribution(selected, null, { prefixFallbackWithBy: true }),
    'Selected by Wildenflower'
  );
  assert.equal(
    formatMakerAttribution({ maker: '  Selected by Wildenflower  ' }, 'Wildenflower', {
      prefixFallbackWithBy: true,
    }),
    'Selected by Wildenflower'
  );
});

check('formatMakerAttribution keeps default vendor fallback when maker is unset', () => {
  const empty = parseEntry(product(undefined));
  assert.equal(
    formatMakerAttribution(empty, 'Wildenflower', { prefixFallbackWithBy: true }),
    'by Wildenflower'
  );
  assert.equal(formatMakerAttribution(empty, 'Wildenflower'), 'Wildenflower');
  assert.equal(
    formatMakerAttribution({ maker: '   ' }, 'Wildenflower', { prefixFallbackWithBy: true }),
    'by Wildenflower'
  );
  assert.equal(formatMakerAttribution(empty, null, { prefixFallbackWithBy: true }), null);
  assert.equal(formatMakerAttribution(empty, '', { prefixFallbackWithBy: true }), null);
});

check('catalog rows with maker "Selected by Wildenflower" never say hand-strung', () => {
  const csv = readFileSync(join(__dirname, '../catalog/products.csv'), 'utf8');
  const rows = readTable(csv);
  const selected = rows.filter((r) => r.maker === 'Selected by Wildenflower');
  assert.equal(selected.length, 20, `expected 20 Selected by Wildenflower rows, got ${selected.length}`);
  for (const row of selected) {
    assert.doesNotMatch(
      row.technique,
      /hand-strung/i,
      `${row.handle}: technique still mentions hand-strung`
    );
    assert.doesNotMatch(
      row.description,
      /hand-strung/i,
      `${row.handle}: description still mentions hand-strung`
    );
  }
  const gobi = rows.find((r) => r.handle === 'crystal-bracelet-gobi-desert-agate-fluorite');
  assert.ok(gobi, 'expected gobi desert agate fluorite bracelet row');
  assert.equal(gobi.maker, '');
});

console.log(`\n${failures === 0 ? 'PASS' : 'FAIL'} — ${failures} failing check(s)`);
process.exit(failures === 0 ? 0 : 1);
