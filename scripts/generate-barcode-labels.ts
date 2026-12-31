/**
 * Offline proposals only. Run npm run labels:barcodes -- --only <handle,...>
 * See docs/barcode-labels.md for printer setup and options.
 *
 * WF-CAT-NNNN keeps the final four digits compact in Code 128 subset C.
 * Assign new handles in sorted order above each category's highest saved SKU.
 * Only --write-registry persists assignments, including retired handles.
 */
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import bwipjs from 'bwip-js/node';
import { PDFDocument, PDFFont, StandardFonts, grayscale } from 'pdf-lib';
import { parseCsv } from '../lib/catalog-sync';

type Row = Record<string, string>;
const catalog = path.resolve(__dirname, '../catalog/products.csv');
const defaultRegistry = path.resolve(__dirname, '../catalog/barcode-registry.csv');
const registryFields = ['handle', 'proposed_sku', 'proposed_barcode'] as const;
type Mapping = Record<(typeof registryFields)[number], string>;
const fields = [
  'handle',
  'title',
  'price',
  'inventory',
  'edition',
  'category',
  'proposed_sku',
  'proposed_barcode',
] as const;
type Proposal = Row & Record<(typeof fields)[number], string>;

const categories = new Map([
  ['garment:tee', 'TEE'],
  ['garment:onesie', 'ONE'],
  ['garment:long-sleeve', 'LST'],
  ['garment:long-sleeve-crop-top', 'CRP'],
  ['garment:dress', 'DRS'],
  ['garment:hoodie', 'HDY'],
  ['tapestry', 'TAP'],
  ['jewelry', 'JWL'],
  ['crystals', 'JWL'],
  ['leather', 'LTH'],
  ['resale', 'RES'],
]);

function categoryFor(row: Row) {
  const keys = [row.tags, row.collections].join('|').split('|');
  return keys.map(key => categories.get(key.trim().toLowerCase())).find(Boolean) ?? 'GEN';
}

// readTable trims all values, which would hide accidental spaces in scan codes.
function readRows(text: string, registry = false): Row[] {
  const [header, ...body] = parseCsv(text);
  if (!header) throw new Error('Empty CSV');
  const keys = header.map(key => key.trim().toLowerCase());
  if (
    registry &&
    (keys.join(',') !== registryFields.join(',') ||
      body.some(row => row.length !== keys.length || !row[2]))
  )
    throw new Error('Invalid registry. Use --existing-map to import a proposal CSV.');
  const codes = new Set(['sku', 'barcode', 'proposed_sku', 'proposed_barcode', 'barcode_value']);
  return body.map(values =>
    Object.fromEntries(
      keys.map((key, i) => {
        const value = values[i] ?? '';
        return [key, codes.has(key) ? value : value.trim()];
      })
    )
  );
}

export function propose(rows: Row[], previous: Row[] = [], imported: Row[] = []) {
  const owners = new Map<string, string>();
  const maxima = new Map<string, number>();
  function reserve(handle: string, value: string, sku = false) {
    if (value !== value.trim() || !/^[ -~]+$/.test(value))
      throw new Error(`Invalid SKU or barcode for ${handle}`);
    const owner = owners.get(value);
    if (owner && owner !== handle)
      throw new Error(`Duplicate code ${value} for ${owner} and ${handle}`);
    owners.set(value, handle);
    const match = sku && /^WF-([A-Z]{3})-(\d{4})$/.exec(value);
    if (match) maxima.set(match[1], Math.max(maxima.get(match[1]) ?? 0, Number(match[2])));
  }

  const saved = new Map<string, Mapping>();
  for (const mappings of [previous, imported]) {
    const seen = new Set<string>();
    for (const row of mappings) {
      const { handle, proposed_sku } = row;
      if (!handle || seen.has(handle) || !proposed_sku)
        throw new Error(`Invalid or duplicate mapping for ${handle}`);
      seen.add(handle);
      const proposed_barcode = row.proposed_barcode || row.barcode_value || proposed_sku;
      const old = saved.get(handle);
      if (old && (old.proposed_sku !== proposed_sku || old.proposed_barcode !== proposed_barcode))
        throw new Error(`Conflicting mapping for ${handle}`);
      reserve(handle, proposed_sku, true);
      reserve(handle, proposed_barcode);
      saved.set(handle, { handle, proposed_sku, proposed_barcode });
    }
  }

  // Reserve every explicit code before allocating, regardless of CSV order or filter.
  const active = new Map<string, Row>();
  for (const row of rows) {
    const { handle, title, price, sku, barcode } = row;
    if (!handle || active.has(handle)) throw new Error(`Missing or duplicate handle: ${handle}`);
    if (!title || !/^\d+(\.\d{1,2})?$/.test(price))
      throw new Error(`Invalid title or price for ${handle}`);
    const old = saved.get(handle);
    if (old && ((sku && sku !== old.proposed_sku) || (barcode && barcode !== old.proposed_barcode)))
      throw new Error(`Catalog conflicts with saved mapping for ${handle}`);
    if (sku) reserve(handle, sku, true);
    if (barcode) reserve(handle, barcode);
    active.set(handle, row);
  }

  for (const handle of [...active.keys()].sort()) {
    if (saved.has(handle)) continue;
    const row = active.get(handle)!;
    let sku = row.sku;
    if (!sku) {
      const category = categoryFor(row);
      let next = maxima.get(category) ?? 0;
      do {
        if (++next > 9999) throw new Error(`No SKUs left for ${category}`);
        sku = `WF-${category}-${String(next).padStart(4, '0')}`;
      } while (owners.has(sku));
      reserve(handle, sku, true);
    }
    saved.set(handle, { handle, proposed_sku: sku, proposed_barcode: row.barcode || sku });
  }

  const proposals: Proposal[] = rows.map(row => ({
    ...row,
    ...saved.get(row.handle)!,
    title: row.title,
    price: row.price,
    inventory: row.inventory ?? '',
    edition: row.edition ?? '',
    category: categoryFor(row),
  }));
  return { proposals, registry: [...saved.values()] };
}

function csv(rows: Row[], columns: readonly string[]) {
  const escape = (s: string) => (/[",\r\n]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s);
  return [
    columns.join(','),
    ...rows.map(row => columns.map(f => escape(row[f])).join(',')),
    '',
  ].join('\n');
}

// Letter dimensions in PDF points. Both sheets have contiguous rows.
const letter = [612, 792] as const;
const mm = 72 / 25.4;
export const LABEL_PRESETS = {
  '5160': { columns: 3, rows: 10, width: 189, height: 72, pitch: 198 },
  '5163': { columns: 2, rows: 5, width: 288, height: 144, pitch: 301.5 },
};
type Sheet = (typeof LABEL_PRESETS)['5160'];

function integer(value: string, name: string) {
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))) {
    throw new Error(`${name} must be a non-negative integer`);
  }
  return Number(value);
}

export function options(args: string[]) {
  const string = { type: 'string' } as const;
  const { values: v } = parseArgs({
    args,
    options: {
      input: string,
      out: string,
      'out-pdf': string,
      'out-csv': string,
      'existing-map': string,
      registry: string,
      'write-registry': { type: 'boolean' },
      sheet: string,
      preset: string,
      only: string,
      handles: string,
      start: string,
      'start-position': string,
      copies: string,
      'offset-x-mm': string,
      'offset-y-mm': string,
      'debug-grid': { type: 'boolean' },
    },
  });
  const name = (v.sheet ?? v.preset ?? '5160')
    .toLowerCase()
    .replace(/^avery-?/, '')
    .replace(/^816([03])$/, '516$1');
  if (name !== '5160' && name !== '5163')
    throw new Error('Unknown sheet. Use 5160, 8160, 5163 or 8163.');
  const sheet = LABEL_PRESETS[name];
  const capacity = sheet.columns * sheet.rows;
  if (v.start !== undefined && v['start-position'] !== undefined)
    throw new Error('Use either --start or --start-position');
  const skip =
    v.start !== undefined
      ? integer(v.start, '--start')
      : integer(v['start-position'] ?? '1', '--start-position') - 1;
  if (skip < 0 || skip >= capacity)
    throw new Error(`Use --start 0..${capacity - 1} or --start-position 1..${capacity}`);
  const copies =
    v.copies === 'inventory' ? ('inventory' as const) : integer(v.copies ?? '1', '--copies');
  if (!copies) throw new Error('--copies must be positive');
  const ox = Number(v['offset-x-mm'] ?? 0);
  const oy = Number(v['offset-y-mm'] ?? 0);
  if (!(Math.abs(ox) <= 10 && Math.abs(oy) <= 10))
    throw new Error('Offsets must be between -10 and 10 mm');
  const dir = v.out ?? 'tmp/barcode-labels';
  return {
    sheet,
    capacity,
    copies,
    skip,
    dx: ox * mm,
    dy: oy * mm,
    registry: path.resolve(v.registry ?? defaultRegistry),
    writeRegistry: v['write-registry'],
    grid: v['debug-grid'],
    handles: v.handles,
    only: v.only,
    input: v.input ?? catalog,
    map: v['existing-map'],
    pdf: path.resolve(v['out-pdf'] ?? path.join(dir, 'barcode-labels.pdf')),
    csv: path.resolve(v['out-csv'] ?? path.join(dir, 'proposed-skus.csv')),
  };
}
type Options = ReturnType<typeof options>;

export function select(rows: Proposal[], opts: Options) {
  const wanted = new Set<string>();
  for (const [flag, filter] of [
    ['handles', opts.handles],
    ['only', opts.only],
  ] as const) {
    if (filter === undefined) continue;
    for (const term of filter.split(',').map(s => s.trim())) {
      const matches = rows.filter(
        row =>
          row.handle === term ||
          (flag === 'only' &&
            (row.collections?.split('|').includes(term) ||
              (term.includes('*') && path.matchesGlob(row.handle, term))))
      );
      if (!term || !matches.length) throw new Error(`Unknown --${flag} filter "${term}"`);
      for (const row of matches) wanted.add(row.handle);
    }
  }
  const selected = rows.filter(row => !wanted.size || wanted.has(row.handle));
  if (!selected.length) throw new Error('No products selected');
  return selected;
}

export function position(index: number, opts: Options) {
  const { sheet: s, capacity, skip, dx, dy } = opts;
  const slot = (index + skip) % capacity;
  const left = (letter[0] - s.width - (s.columns - 1) * s.pitch) / 2;
  const top = (letter[1] - s.rows * s.height) / 2;
  return {
    page: Math.floor((index + skip) / capacity),
    slot,
    x: left + (slot % s.columns) * s.pitch + dx,
    y: letter[1] - top - (Math.floor(slot / s.columns) + 1) * s.height - dy,
  };
}

const scale = 6;
async function barcode(doc: PDFDocument, value: string, sheet: Sheet) {
  const large = sheet.height > 72;
  // Neon work order §3.2–3.3: 10X blank on each side, target 0.37 mm X.
  // Codex prototype brief: conservative 0.33 mm floor (~4 dots at 300 dpi)
  // pending a physical phone test. Measure the encoded width, since Code 128
  // packs digit pairs and existing barcodes may have different lengths.
  const image = await doc.embedPng(
    await bwipjs.toBuffer({
      bcid: 'code128',
      text: value,
      scale,
      height: large ? 16 : 12,
      paddingwidth: 10,
      backgroundcolor: 'FFFFFF',
    })
  );
  const modules = image.width / scale;
  const x = Math.min((large ? 0.508 : 0.37) * mm, (sheet.width - 10) / modules);
  if (x < 0.33 * mm) throw new Error(`Barcode ${value} too wide for this sheet at 0.33 mm X`);
  return { image, ...image.scale(x / scale) };
}

export function shortTitle(title: string, font: PDFFont, size: number, width: number) {
  const chars = new Set(font.getCharacterSet());
  const normalized = title
    .replace(/[—–]/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\s/g, ' ');
  let text = [...normalized]
    .filter(c => chars.has(c.codePointAt(0)!))
    .join('')
    .replace(/ +/g, ' ')
    .trim();
  const fits = (s: string) => font.widthOfTextAtSize(s, size) <= width;
  if (!fits(text)) text = text.replace(/^Tie-Dye /, '');
  if (!fits(text)) text = text.replace(' No. ', ' #');
  if (!fits(text))
    text = text.replace('Adult ', 'Adt ').replace('Youth ', 'Yth ').replace('Toddler ', 'Tod ');
  if (fits(text)) return text;
  const split = text.lastIndexOf(' · ');
  const suffix = split < 0 ? '' : text.slice(split);
  if (!fits('…' + suffix)) throw new Error(`Size too wide for label: ${suffix.trim()}`);
  if (split >= 0) text = text.slice(0, split);
  while (text && !fits(text + '…' + suffix)) text = text.slice(0, -1);
  return text.trimEnd() + '…' + suffix;
}

export async function render(rows: Proposal[], opts: Options) {
  const doc = await PDFDocument.create();
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const mono = await doc.embedFont(StandardFonts.CourierBold);
  const { width, height } = opts.sheet;
  const large = height > 72;
  const size = large ? 13 : 9;
  const inset = large ? 14 : 7;
  let count = 0;
  for (const row of rows) {
    const copies = opts.copies === 'inventory' ? integer(row.inventory, row.handle) : opts.copies;
    if (!copies) continue;
    const bars = await barcode(doc, row.proposed_barcode, opts.sheet);
    const price = '$' + Number(row.price).toFixed(2).replace(/\.00$/, '');
    const priceWidth = bold.widthOfTextAtSize(price, size + 2);
    const title = shortTitle(row.title, regular, size, width - 2 * inset - priceWidth - 6);
    const code =
      row.proposed_sku === row.proposed_barcode
        ? row.proposed_sku
        : row.proposed_sku + ' / ' + row.proposed_barcode;
    const codeSize = Math.min(size + 2, (width - 10) / mono.widthOfTextAtSize(code, 1));
    if (codeSize < 8 || priceWidth > width / 2) throw new Error(`Text too wide for ${row.handle}`);
    for (let i = 0; i < copies; i++) {
      const { page: number, x, y } = position(count++, opts);
      if (doc.getPageCount() === number) {
        const page = doc.addPage([...letter]);
        if (opts.grid) {
          for (let j = 0; j < opts.capacity; j++) {
            const slot = position(j - opts.skip, opts);
            page.drawRectangle({
              x: slot.x,
              y: slot.y,
              width,
              height,
              borderColor: grayscale(0.7),
              borderWidth: 0.4,
              borderDashArray: [2, 2],
            });
            page.drawText(String(j + 1), {
              x: slot.x + 2,
              y: slot.y + 2,
              size: 5,
              font: regular,
              color: grayscale(0.5),
            });
          }
        }
      }
      const page = doc.getPage(number);
      const top = y + height - (large ? 24 : 13);
      page.drawText(title, { x: x + inset, y: top, font: regular, size });
      page.drawText(price, {
        x: x + width - inset - priceWidth,
        y: top,
        font: bold,
        size: size + 2,
      });
      page.drawImage(bars.image, {
        x: x + (width - bars.width) / 2,
        y: y + (height - bars.height) / 2,
        width: bars.width,
        height: bars.height,
      });
      page.drawText(code, {
        x: x + (width - mono.widthOfTextAtSize(code, codeSize)) / 2,
        y: y + (large ? 18 : 6),
        font: mono,
        size: codeSize,
      });
    }
  }
  if (!count) throw new Error('No labels to print');
  return { pdf: await doc.save(), count };
}

// Existing aliases share an inode. Resolve the nearest existing parent for new paths.
function identity(file: string): string {
  const stat = statSync(file, { throwIfNoEntry: false });
  if (stat) return `${stat.dev}:${stat.ino}`;
  const parent = path.dirname(file);
  return path.join(
    existsSync(parent) ? realpathSync(parent) : identity(parent),
    path.basename(file)
  );
}

function checkPaths(opts: Options) {
  const used = new Set([identity(catalog), identity(opts.input)]);
  if (opts.map) used.add(identity(opts.map));
  function check(file: string) {
    const key = identity(file);
    if (used.has(key) || lstatSync(file, { throwIfNoEntry: false })?.isSymbolicLink())
      throw new Error(`Output overlaps another file or symlink: ${file}`);
    used.add(key);
  }
  if (opts.writeRegistry) check(opts.registry);
  used.add(identity(defaultRegistry));
  used.add(identity(opts.registry));
  check(opts.pdf);
  check(opts.csv);
}

function readRegistry(file: string) {
  return existsSync(file) ? readFileSync(file, 'utf8') : undefined;
}

// Exclusive staging file serializes writers. Never replace a newer registry with a stale snapshot.
function saveRegistry(file: string, before: string | undefined, registry: Mapping[]) {
  const after = csv(registry, registryFields);
  if (before === after) return;
  mkdirSync(path.dirname(file), { recursive: true });
  const temp = file + '.tmp';
  writeFileSync(temp, after, { flag: 'wx' });
  try {
    if (readRegistry(file) !== before)
      throw new Error('Registry changed during generation. Run again.');
    renameSync(temp, file);
  } catch (error) {
    unlinkSync(temp);
    throw error;
  }
}

export async function main(args: string[]) {
  const opts = options(args);
  checkPaths(opts);
  const before = readRegistry(opts.registry);
  const { proposals, registry } = propose(
    readRows(readFileSync(opts.input, 'utf8')),
    before === undefined ? [] : readRows(before, true),
    opts.map ? readRows(readFileSync(opts.map, 'utf8')) : []
  );
  const rows = select(proposals, opts);
  const { pdf, count } = await render(rows, opts);

  for (const file of [opts.pdf, opts.csv]) mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(opts.pdf, pdf);
  writeFileSync(opts.csv, csv(rows, fields));
  if (opts.writeRegistry) saveRegistry(opts.registry, before, registry);
  console.log(`${count} labels in ${opts.pdf}, ${rows.length} proposals in ${opts.csv}`);
  if (opts.writeRegistry) console.log(`${registry.length} mappings in ${opts.registry}`);
}

if (require.main === module) {
  main(process.argv.slice(2)).catch(error => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
