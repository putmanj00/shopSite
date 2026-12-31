/** Offline regression checks. Run npm run test:barcodes. */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  linkSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { inflateSync } from 'node:zlib';
import { BitArray, Code128Reader } from '@zxing/library';
import { PDFDocument, PDFName, PDFNumber, PDFRawStream, StandardFonts } from 'pdf-lib';
import { readTable } from '../lib/catalog-sync';
import {
  main,
  options,
  position,
  propose,
  render,
  select,
  shortTitle,
} from './generate-barcode-labels';

const source = readTable(readFileSync('catalog/products.csv', 'utf8'));
const { proposals: products } = propose(source);
const selected = [
  'tie-dye-tee-adult-small-01',
  'crystal-bracelet-amethyst',
  'tie-dye-onesie-3-6-months-02',
];

test('all catalog codes are unique and independent of input order', () => {
  assert.ok(products.length >= 179);
  assert.equal(products.length, source.length);
  assert.equal(new Set(products.map(p => p.proposed_sku)).size, products.length);
  assert.equal(new Set(products.map(p => p.proposed_barcode)).size, products.length);
  assert.deepEqual(propose([...source].reverse()).proposals.reverse(), products);
  assert.match(products[0].description, /,/);
  assert.ok(products.some(row => row.title.includes('·')));
  for (const row of products) {
    if (!row.sku) assert.match(row.proposed_sku, /^WF-[A-Z]{3}-\d{4}$/);
    assert.equal(row.proposed_barcode, row.barcode || row.proposed_sku);
  }
});

const tee = (handle: string) => ({ handle, title: 'Tee', price: '20', tags: 'Garment:TEE' });

test('fresh numbering sorts by handle per category, additions and retirements never renumber', () => {
  const first = propose([tee('z'), tee('b'), { ...tee('c'), tags: ' Jewelry ' }]);
  assert.deepEqual(
    first.proposals.map(p => p.proposed_sku),
    ['WF-TEE-0002', 'WF-TEE-0001', 'WF-JWL-0001']
  );
  const second = propose([tee('a'), { ...tee('b'), tags: 'leather' }], first.registry);
  assert.deepEqual(
    second.proposals.map(p => p.proposed_sku),
    ['WF-TEE-0003', 'WF-TEE-0001']
  );
  assert.deepEqual(second.registry.slice(0, 3), first.registry);
  assert.equal(propose([tee('z')], second.registry).proposals[0].proposed_sku, 'WF-TEE-0002');
});

test('reserve manual SKUs and barcode-only collisions before allocation, stop at 9999', () => {
  const manual = { ...tee('z'), sku: 'WF-TEE-0040', barcode: 'WF-TEE-0041' };
  const { proposals } = propose([tee('a'), manual]);
  assert.equal(proposals[0].proposed_sku, 'WF-TEE-0042');
  assert.equal(proposals[1].proposed_barcode, manual.barcode);
  assert.throws(() => propose([tee('a'), { ...manual, sku: 'WF-TEE-9999' }]), /No SKUs left/);
  assert.throws(() => propose([tee('a'), tee('a')]), /duplicate handle/);
});

test('legacy codes stay pinned, reject conflicting overrides and cross-field duplicates', () => {
  const prior = [{ handle: 'a', proposed_sku: 'SAVED', barcode_value: '00123' }];
  const [p] = propose([tee('a')], prior).proposals;
  assert.equal(p.proposed_sku, 'SAVED');
  assert.equal(p.proposed_barcode, '00123');
  for (const field of ['sku', 'barcode']) {
    assert.throws(() => propose([{ ...tee('a'), [field]: 'NEW' }], prior), /conflicts/);
  }
  assert.throws(() => propose([], prior, [{ handle: 'a', proposed_sku: 'NEW' }]), /Conflicting/);
  assert.throws(() => propose([{ ...tee('b'), sku: '00123' }], prior), /Duplicate code/);
  assert.throws(() => propose([{ ...tee('a'), barcode: ' XYZ' }]), /Invalid SKU/);
  assert.throws(() => propose([], [{ handle: 'a', proposed_sku: '   ' }]), /Invalid SKU/);
});

test('filtered registry writes retain retired, imported and unselected handles, defaults only preview', async t => {
  const dir = mkdtempSync(path.join(tmpdir(), 'wf-map-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const input = path.join(dir, 'input.csv');
  const registry = path.join(dir, 'registry.csv');
  const previous = path.join(dir, 'old.csv');
  const batch = path.join(dir, 'proposed-skus.csv');
  const header = 'handle,title,price,tags\n';
  const args = ['--input', input, '--out', dir, '--registry', registry, '--only', 'b'];
  writeFileSync(input, header + 'b,Tee,20,garment:tee\nz,Tee,20,garment:tee\n');
  const legacy = 'handle,proposed_sku,barcode_value\nold,WF-TEE-0010,000123\n';
  writeFileSync(previous, legacy);
  await main(args);
  assert.equal(existsSync(registry), false);
  await main([...args, '--existing-map', previous, '--write-registry']);
  assert.equal(readFileSync(previous, 'utf8'), legacy);
  const before = readFileSync(registry, 'utf8');
  assert.deepEqual(
    readTable(before).map(r => [r.handle, r.proposed_sku, r.proposed_barcode]),
    [
      ['old', 'WF-TEE-0010', '000123'],
      ['b', 'WF-TEE-0011', 'WF-TEE-0011'],
      ['z', 'WF-TEE-0012', 'WF-TEE-0012'],
    ]
  );
  assert.deepEqual(
    readTable(readFileSync(batch, 'utf8')).map(r => r.handle),
    ['b']
  );
  writeFileSync(input, header + 'a,Tee,20,garment:tee\nb,Tee,20,garment:tee\n');
  await main(args);
  assert.equal(readFileSync(registry, 'utf8'), before);
  await main([...args, '--write-registry']);
  assert.equal(readFileSync(registry, 'utf8'), before + 'a,WF-TEE-0013,WF-TEE-0013\n');
  assert.equal(readTable(readFileSync(batch, 'utf8'))[0].proposed_sku, 'WF-TEE-0011');
  await assert.rejects(main([...args, '--out-csv', registry]), /overlaps/);
  await assert.rejects(main([...args, '--registry', input, '--write-registry']), /overlaps/);
  writeFileSync(input, 'handle,title,price,sku\nb,Tee,20,"BAD "\n');
  await assert.rejects(main(args.slice(0, 4)), /Invalid SKU/);
});

test('filters select exact handles, collections or explicit globs, reject unknown terms', () => {
  const matches = select(
    products,
    options(['--only', selected.slice(0, 2).join(','), '--handles', selected[2]])
  );
  assert.deepEqual(matches.map(p => p.handle).sort(), [...selected].sort());
  assert.deepEqual(
    select(products, options(['--only', 'jewelry'])),
    products.filter(p => p.collections.split('|').includes('jewelry'))
  );
  assert.deepEqual(
    select(products, options(['--only', 'tie-dye-tee-*'])),
    products.filter(p => p.handle.startsWith('tie-dye-tee-'))
  );
  assert.throws(() => select(products, options(['--only', selected[0] + ',oops'])), /oops/);
});

test('Letter presets respect every margin, row and gutter', () => {
  for (const [name, capacity, columns, width, height, left, pitch] of [
    ['avery-5160', 30, 3, 189, 72, 13.5, 198],
    ['8163', 10, 2, 288, 144, 11.25, 301.5],
  ] as const) {
    const opts = options(['--sheet', name]);
    assert.equal(opts.capacity, capacity);
    assert.equal(opts.sheet.width, width);
    assert.equal(opts.sheet.height, height);
    for (let i = 0; i < capacity; i++) {
      const { x, y } = position(i, opts);
      assert.equal(x, left + (i % columns) * pitch);
      assert.equal(y, 756 - (1 + Math.floor(i / columns)) * height);
      assert.ok(x >= left && x + width <= 612 - left && y >= 36 && y + height <= 756);
    }
  }
});

test('skip used slots on page one only', () => {
  const opts = options(['--start', '27']);
  assert.deepEqual(opts, options(['--start-position', '28', '--sheet', '8160']));
  assert.deepEqual(
    [0, 1, 2, 3, 4].map(i => {
      const { page, slot } = position(i, opts);
      return [page, slot];
    }),
    [
      [0, 27],
      [0, 28],
      [0, 29],
      [1, 0],
      [1, 1],
    ]
  );
  for (const args of [
    ['--start', '30'],
    ['--sheet', '5163', '--start', '10'],
    ['--start-position', '0'],
    ['--copies', '0'],
    ['--copies', '1.5'],
    ['--sheet', '5167'],
  ]) {
    assert.throws(() => options(args));
  }
});

test('offsets in mm move right and down, reject invalid values outside ±10 mm', () => {
  const base = position(0, options([]));
  const shifted = position(0, options(['--offset-x-mm', '2', '--offset-y-mm', '2']));
  assert.equal(shifted.x, base.x + 2 * (72 / 25.4));
  assert.equal(shifted.y, base.y - 2 * (72 / 25.4));
  options(['--offset-x-mm=-10', '--offset-y-mm=10']);
  for (const flag of ['--offset-x-mm', '--offset-y-mm']) {
    for (const value of ['-10.1', '10.1', 'NaN'])
      assert.throws(() => options([flag + '=' + value]), /10 mm/);
  }
});

test('grid renders with skipped slots, zero stock consumes no label', async () => {
  const opts = options(['--debug-grid', '--start', '5', '--copies', 'inventory']);
  const out = { ...products[0], inventory: '0' };
  const { pdf, count } = await render([out, { ...products[1], inventory: '1' }], opts);
  assert.equal(count, 1);
  assert.equal((await PDFDocument.load(pdf)).getPageCount(), 1);
  await assert.rejects(render([out], opts), /No labels to print/);
});

test('printed titles normalize punctuation, drop unsupported symbols and preserve sizes', async () => {
  const font = await (await PDFDocument.create()).embedFont(StandardFonts.Helvetica);
  const shorten = (title: string) => shortTitle(title, font, 9, 145);
  assert.equal(shorten('“One” 🌼 — Two’s'), `"One" - Two's`);
  assert.equal(
    shorten('Tie-Dye Long Sleeve No. 01 · Adult Medium'),
    'Long Sleeve No. 01 · Adult Medium'
  );
  for (const [age, short] of [
    ['Youth', 'Yth'],
    ['Adult', 'Adt'],
    ['Toddler', 'Tod'],
  ]) {
    const text = shorten(`Tie-Dye Extra Long Name With Many Words No. 99 · ${age} Large`);
    assert.ok(text.endsWith(`… · ${short} Large`));
    assert.ok(font.widthOfTextAtSize(text, 9) <= 145);
  }
});

function decode(line: Uint8Array) {
  const bits = new BitArray(line.length);
  line.forEach((pixel, i) => {
    if (pixel < 128) bits.set(i);
  });
  return new Code128Reader().decodeRow(0, bits).getText();
}

test('ZXing decodes embedded PDF images with 10X quiet zones across categories', async () => {
  const opts = options(['--only', selected.join(','), '--start', '29']);
  const rows = select(products, opts);
  const { pdf } = await render(rows, opts);
  const doc = await PDFDocument.load(pdf);
  assert.equal(doc.getPageCount(), 2);
  for (const page of doc.getPages()) assert.deepEqual(page.getSize(), { width: 612, height: 792 });
  const decoded = [];
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    if (
      !(obj instanceof PDFRawStream) ||
      obj.dict.get(PDFName.of('Subtype')) !== PDFName.of('Image')
    )
      continue;
    const width = obj.dict.lookup(PDFName.of('Width'), PDFNumber).asNumber();
    const rgb = inflateSync(obj.contents);
    const line = Uint8Array.from({ length: width }, (_, i) => rgb[i * 3]);
    const moduleWidth = width / 165; // 145 symbol modules + two 10X quiet zones.
    assert.equal(line.indexOf(0), 10 * moduleWidth);
    assert.equal(width - line.lastIndexOf(0) - 1, 10 * moduleWidth);
    decoded.push(decode(line));
  }
  assert.deepEqual(decoded.sort(), rows.map(p => p.proposed_barcode).sort());
  await assert.rejects(
    render([{ ...rows[0], proposed_barcode: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' }], opts),
    /0.33 mm/
  );
});

test('copies expand the PDF only, CSV round-trips quotes and Unicode, input aliases refused', async t => {
  const dir = mkdtempSync(path.join(tmpdir(), 'wf-labels-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const input = path.join(dir, 'input.csv');
  const csv =
    'handle,title,price,inventory,sku,barcode\r\na,"One, ""two"" · 🌼",1.50,2,TEST,000123\r\n';
  writeFileSync(input, csv);
  const args = [
    '--input',
    input,
    '--out',
    dir,
    '--sheet',
    '5163',
    '--start',
    '9',
    '--copies',
    'inventory',
  ];
  await main(args);
  const output = readFileSync(path.join(dir, 'proposed-skus.csv'), 'utf8');
  assert.equal(
    output.split(/\r?\n/)[0],
    'handle,title,price,inventory,edition,category,proposed_sku,proposed_barcode'
  );
  assert.deepEqual(readTable(output), [
    {
      handle: 'a',
      title: 'One, "two" · 🌼',
      price: '1.50',
      inventory: '2',
      edition: '',
      category: 'GEN',
      proposed_sku: 'TEST',
      proposed_barcode: '000123',
    },
  ]);
  const doc = await PDFDocument.load(readFileSync(path.join(dir, 'barcode-labels.pdf')));
  assert.equal(doc.getPageCount(), 2);
  assert.equal((await render(products.slice(0, 1), options(['--copies', '3']))).count, 3);
  const alias = path.join(dir, 'alias.csv');
  symlinkSync(input, alias);
  await assert.rejects(main([...args, '--out-csv', alias]), /overlaps/);
  const hardlink = path.join(dir, 'hard.csv');
  linkSync(input, hardlink);
  await assert.rejects(main([...args, '--out-pdf', hardlink]), /overlaps/);
  const dangling = path.join(dir, 'dangling');
  symlinkSync(path.join(dir, 'missing'), dangling);
  await assert.rejects(main([...args, '--out-csv', dangling]), /overlaps/);
  const same = path.join(dir, 'new', 'both');
  await assert.rejects(main([...args, '--out-csv', dir + '/new/../input.csv']), /overlaps/);
  await assert.rejects(main([...args, '--out-pdf', same, '--out-csv', same]), /overlaps/);
  assert.equal(existsSync(path.dirname(same)), false);
  assert.equal(readFileSync(input, 'utf8'), csv);
});

test('300 dpi print raster decodes across a full 30-up sheet', async t => {
  const opts = options([]);
  const rows = products.slice(0, opts.capacity);
  const { pdf } = await render(rows, opts);
  const result = spawnSync('pdftoppm', ['-r', '300', '-gray', '-singlefile', '-'], {
    input: pdf,
    maxBuffer: 10_000_000,
  });
  if ((result.error as NodeJS.ErrnoException)?.code === 'ENOENT')
    return t.skip('pdftoppm unavailable');
  assert.equal(result.status, 0, result.stderr.toString());
  const header = 'P5\n2550 3300\n255\n';
  assert.equal(result.stdout.subarray(0, header.length).toString(), header);
  const pixels = result.stdout.subarray(header.length);
  const px = (pt: number) => Math.round((pt * 300) / 72);
  rows.forEach((row, i) => {
    const { x, y } = position(i, opts);
    const start = px(792 - y - opts.sheet.height / 2) * 2550 + px(x);
    const line = pixels.subarray(start, start + px(opts.sheet.width));
    assert.equal(decode(line), row.proposed_barcode);
  });
});
