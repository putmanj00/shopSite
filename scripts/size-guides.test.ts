/**
 * Garment- and age-specific size guide selection (lib/size-guides.ts).
 * Baby, toddler and youth pieces must NEVER receive an adult size chart.
 * Run: npm run test:size-guides
 */
import assert from 'node:assert/strict';
import {
  BRACELET_MEASUREMENTS,
  DRESS_MEASUREMENTS,
  FINAL_SALE_FIT_LINE,
  HOODIE_MEASUREMENTS,
  KIDS_MEASUREMENTS,
  LONG_SLEEVE_MEASUREMENTS,
  selectSizeGuide,
} from '../lib/size-guides';
import { APPAREL_SIZE_ORDER } from '../lib/category-filters';

// 1. Adult tee gets the verified Gildan G640 measurements.
const adultTee = selectSizeGuide({
  tags: ['garment:tee', 'size:m'],
  productType: 'Tie-Dye',
  title: 'Tie-Dye Tee No. 01 · Adult Medium',
});
assert.ok(adultTee && adultTee.kind === 'adult-tee', 'adult tee uses adult-tee chart');
assert.equal(adultTee.activeSizeKey, 'm');
assert.equal(adultTee.measurements.m.chestWidth, 20);
assert.equal(adultTee.fitLine, FINAL_SALE_FIT_LINE);

// 2. Every baby, toddler, and youth size NEVER gets the adult chart.
const adultSizes = new Set(['xs', 's', 'm', 'l', 'xl', '1x', '2xl', '3xl']);
for (const size of APPAREL_SIZE_ORDER) {
  const isAdult = adultSizes.has(size);
  const guide = selectSizeGuide({
    tags: ['garment:tee', `size:${size}`],
    productType: 'Tie-Dye',
  });
  assert.ok(guide !== null, `size:${size} should have a guide`);
  if (isAdult) {
    assert.equal(guide.kind, 'adult-tee', `adult size:${size} gets adult tee chart`);
  } else {
    assert.notEqual(guide.kind, 'adult-tee', `kids size:${size} must NEVER get adult chart`);
    assert.equal(guide.kind, 'garment-measure', `kids size:${size} gets measure guide`);
    assert.equal(guide.fitLine, FINAL_SALE_FIT_LINE);
  }
}

// 3. Baby onesie / bodysuit shows laid-flat width & shoulder-to-snap length.
const onesie = selectSizeGuide({
  tags: ['garment:onesie', 'size:6-9m'],
  productType: 'Tie-Dye',
  title: 'Tie-Dye Onesie No. 01 · 6-9 Months',
});
assert.ok(onesie && onesie.kind === 'garment-measure');
assert.equal(onesie.ageGroup, 'baby');
assert.equal(onesie.garment, 'onesie');
assert.ok(onesie.measureSteps.some((s) => /laid-flat width/i.test(s.label)));
assert.ok(onesie.measureSteps.some((s) => /shoulder-to-snap/i.test(s.label)));
assert.equal(onesie.fitLine, FINAL_SALE_FIT_LINE);

// 4. Long sleeve shows width, length, and sleeve measuring instructions.
const longSleeve = selectSizeGuide({
  tags: ['garment:long-sleeve', 'size:l'],
  productType: 'Tie-Dye',
});
assert.ok(longSleeve && longSleeve.kind === 'garment-measure');
assert.equal(longSleeve.garment, 'long-sleeve');
assert.ok(longSleeve.measureSteps.some((s) => /width/i.test(s.label)));
assert.ok(longSleeve.measureSteps.some((s) => /length/i.test(s.label)));
assert.ok(longSleeve.measureSteps.some((s) => /sleeve/i.test(s.label)));

// 5. Hoodie and dress get garment-specific guides; youth dress is marked youth.
const hoodie = selectSizeGuide({ tags: ['garment:hoodie', 'size:xl'], productType: 'Tie-Dye' });
assert.ok(hoodie && hoodie.kind === 'garment-measure' && hoodie.garment === 'hoodie');

const youthDress = selectSizeGuide({ tags: ['garment:dress', 'size:youth-8'], productType: 'Tie-Dye' });
assert.ok(youthDress && youthDress.kind === 'garment-measure');
assert.equal(youthDress.ageGroup, 'youth');
assert.equal(youthDress.garment, 'dress');

// 6. Tapestry gets no size guide at all.
assert.equal(
  selectSizeGuide({ tags: ['garment:tapestry'], productType: 'Tie-Dye', title: 'Rainbow Tapestry' }),
  null,
  'tapestry must have no size guide'
);

// 7. Jewelry: ring, bracelet, generic jewelry, and unsized pendant.
const ring = selectSizeGuide({ tags: ['jewelry-type:ring'], productType: 'Jewelry' });
assert.ok(ring && ring.kind === 'ring');

const bracelet = selectSizeGuide({
  tags: ['jewelry-type:bracelet', 'stone:amethyst'],
  productType: 'Jewelry',
  title: 'Amethyst Bead Bracelet',
});
assert.ok(bracelet && bracelet.kind === 'garment-measure' && bracelet.garment === 'bracelet');

const genericJewelry = selectSizeGuide({ tags: [], productType: 'Jewelry' });
assert.ok(genericJewelry && genericJewelry.kind === 'jewelry');

const pendant = selectSizeGuide({
  tags: ['jewelry-type:pendant', 'stone:fire-agate'],
  productType: 'Jewelry',
  title: 'Fire Agate Pendant',
});
assert.equal(pendant, null, 'pendant needs no ring/bracelet size chart');

// 8. Unverified measurement tables stay empty until owner fills measured values.
assert.deepEqual(KIDS_MEASUREMENTS, {});
assert.deepEqual(LONG_SLEEVE_MEASUREMENTS, {});
assert.deepEqual(HOODIE_MEASUREMENTS, {});
assert.deepEqual(DRESS_MEASUREMENTS, {});
assert.deepEqual(BRACELET_MEASUREMENTS, {});

// 9. No fiber content text introduced anywhere in guide copy.
for (const g of [adultTee, onesie, longSleeve, hoodie, youthDress, ring, bracelet, genericJewelry]) {
  const serialized = JSON.stringify(g);
  assert.doesNotMatch(serialized, /cotton|polyester|spandex|rayon|blend/i, 'must not add fiber content text');
}

console.log('size-guides: all assertions passed');
