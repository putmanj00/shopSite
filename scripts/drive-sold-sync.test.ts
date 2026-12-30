/**
 * Drive Sold sync (lib/drive-sold-sync.ts, docs/listing-runbook.md §6).
 * Run: npm run test:drive-sold-sync
 *
 * The planner decides which Drive folders move; the apply path runs against
 * a fake in-memory Drive, so no rclone or Shopify call happens here.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  applyMoves,
  CATEGORY_FOLDERS,
  DEFAULT_MAX_MOVES,
  listFolders,
  planSoldSync,
  toSoldSyncProduct,
  type FolderIndex,
  type Runner,
  type SoldSyncProduct,
} from '../lib/drive-sold-sync';

function product(handle: string, over: Partial<SoldSyncProduct> = {}): SoldSyncProduct {
  return {
    handle,
    status: 'ACTIVE',
    edition: 'one_of_one',
    tracksInventory: true,
    totalInventory: 1,
    collections: ['tie-dye'],
    ...over,
  };
}
const sold = (h: string, over: Partial<SoldSyncProduct> = {}) => product(h, { totalInventory: 0, ...over });
const idx = (o: FolderIndex = {}): FolderIndex => ({ 'Tie-Dye': [], Leather: [], ...o });
const kinds = (p: ReturnType<typeof planSoldSync>) => p.issues.map((i) => `${i.kind}:${i.handle}`).sort();

// 1. A sold one-of-one whose folder is in Listed moves to Sold, same category.
{
  const p = planSoldSync([sold('tee-09'), product('tee-10')], idx({ 'Tie-Dye': ['tee-09', 'tee-10'] }), idx());
  assert.equal(p.refused, undefined);
  assert.deepEqual(p.moves, [
    { handle: 'tee-09', category: 'Tie-Dye', from: 'Listed/Tie-Dye/tee-09', to: 'Sold/Tie-Dye/tee-09' },
  ]);
  assert.deepEqual(p.issues, []);
}

// 2. Never moved: small_run, no edition, DRAFT at 0, untracked or unknown inventory, in stock.
{
  const products = [
    sold('small', { edition: 'small_run' }),
    sold('noedition', { edition: null }),
    sold('draft', { status: 'DRAFT' }),
    sold('untracked', { tracksInventory: false }),
    sold('nullinv', { totalInventory: null }),
    product('instock', { totalInventory: 2 }),
  ];
  const all = products.map((x) => x.handle);
  const p = planSoldSync(products, idx({ 'Tie-Dye': all }), idx());
  assert.deepEqual(p.moves, [], 'none of these may move');
  assert.deepEqual(p.issues, []);
}

// 3. Negative inventory (oversold) still counts as sold; ARCHIVED sold items move too.
{
  const p = planSoldSync(
    [sold('neg', { totalInventory: -1 }), sold('arch', { status: 'ARCHIVED' })],
    idx({ 'Tie-Dye': ['neg', 'arch'] }),
    idx()
  );
  assert.deepEqual(p.moves.map((m) => m.handle), ['neg', 'arch']);
}

// 4. Reported, not moved: restocked item already in Sold; sold with no folder;
//    folder in both Listed and Sold; folder in two Listed categories.
{
  const p = planSoldSync(
    [product('back', { totalInventory: 1 }), sold('nofolder'), sold('both'), sold('twice', { collections: ['tie-dye', 'leather'] })],
    idx({ 'Tie-Dye': ['both', 'twice'], Leather: ['twice'] }),
    idx({ 'Tie-Dye': ['back', 'both'] })
  );
  assert.deepEqual(p.moves, []);
  assert.deepEqual(kinds(p), [
    'already-in-sold:both',
    'ambiguous-folder:twice',
    'restocked-in-sold:back',
    'sold-no-folder:nofolder',
  ]);
}

// 5. Sold and already in Sold: nothing to do, nothing to report.
{
  const p = planSoldSync([sold('done')], idx(), idx({ 'Tie-Dye': ['done'] }));
  assert.deepEqual(p.moves, []);
  assert.deepEqual(p.issues, []);
}

// 6. The folder moves within the category it was filed under, even if the
//    product's collections changed since.
{
  const p = planSoldSync([sold('moved', { collections: ['leather'] })], idx({ 'Tie-Dye': ['moved'] }), idx());
  assert.deepEqual(p.moves.map((m) => m.to), ['Sold/Tie-Dye/moved']);
}

// 7. Folder names that are not handles, or match no product, are reported and never moved.
{
  const p = planSoldSync(
    [sold('ok-1')],
    idx({ 'Tie-Dye': ['ok-1', '../escape', 'Edited - ADULT LARGE', 'ghost-2'] }),
    idx()
  );
  assert.deepEqual(p.moves.map((m) => m.handle), ['ok-1']);
  assert.deepEqual(kinds(p), [
    'bad-folder-name:../escape',
    'bad-folder-name:Edited - ADULT LARGE',
    'unknown-folder:ghost-2',
  ]);
}

// 8. Refusals: an empty Shopify read, and more moves than the limit (a bad
//    read that says everything sold must not empty Listed).
{
  const empty = planSoldSync([], idx({ 'Tie-Dye': ['a'] }), idx());
  assert.ok(empty.refused, 'empty catalog must refuse');
  assert.deepEqual(empty.moves, []);

  const many = Array.from({ length: DEFAULT_MAX_MOVES + 1 }, (_, i) => sold(`tee-${i}`));
  const over = planSoldSync(many, idx({ 'Tie-Dye': many.map((m) => m.handle) }), idx());
  assert.ok(over.refused, 'over the move limit must refuse');
  assert.equal(planSoldSync(many, idx({ 'Tie-Dye': many.map((m) => m.handle) }), idx(), { maxMoves: many.length }).refused, undefined);
}

// 9. Shopify node -> product: edition from the metafield, collections flattened.
assert.deepEqual(
  toSoldSyncProduct({
    handle: 'h',
    status: 'ACTIVE',
    tracksInventory: true,
    totalInventory: 0,
    metafield: { value: 'one_of_one' },
    collections: { nodes: [{ handle: 'tie-dye' }] },
  }),
  { handle: 'h', status: 'ACTIVE', edition: 'one_of_one', tracksInventory: true, totalInventory: 0, collections: ['tie-dye'] }
);
assert.equal(
  toSoldSyncProduct({ handle: 'h', status: 'ACTIVE', tracksInventory: true, totalInventory: 0, metafield: null, collections: { nodes: [] } }).edition,
  null
);

// ---------- Drive side, against a fake Drive ----------

/** Fake Drive: path -> file names. Supports the rclone verbs the sync uses
 *  and records every call so the test can prove nothing destructive ran. */
function fakeDrive(tree: Record<string, string[]>, opts: { failMove?: boolean; leaveSource?: boolean; lsError?: boolean } = {}) {
  const calls: string[][] = [];
  const strip = (p: string) => p.replace(/^gdrive:/, '');
  const run: Runner = (args) => {
    calls.push(args);
    const [verb, ...rest] = args;
    if (verb === 'lsjson') {
      if (opts.lsError) return { code: 1, stdout: '', stderr: 'auth failed' };
      const dirsOnly = rest[0] === '--dirs-only';
      const p = strip(rest[rest.length - 1]);
      const kids = Object.keys(tree).filter((k) => k.startsWith(p + '/') && !k.slice(p.length + 1).includes('/'));
      if (!(p in tree) && kids.length === 0) return { code: 3, stdout: '', stderr: 'directory not found' };
      const items = dirsOnly
        ? kids.map((k) => ({ Name: k.slice(p.length + 1), IsDir: true }))
        : [...(tree[p] ?? []).map((f) => ({ Name: f, IsDir: false })), ...kids.map((k) => ({ Name: k.slice(p.length + 1), IsDir: true }))];
      return { code: 0, stdout: JSON.stringify(items), stderr: '' };
    }
    if (verb === 'moveto') {
      if (opts.failMove) return { code: 1, stdout: '', stderr: 'rate limited' };
      const [from, to] = rest.map(strip);
      tree[to] = tree[from];
      if (opts.leaveSource) tree[from] = [];
      else delete tree[from];
      return { code: 0, stdout: '', stderr: '' };
    }
    return { code: 2, stdout: '', stderr: `fake drive: unsupported ${verb}` };
  };
  return { run, calls, tree };
}

// 10. listFolders: folders only, a missing category folder is empty, any other error throws.
{
  const d = fakeDrive({ 'Listed/Tie-Dye': ['stray.jpg'], 'Listed/Tie-Dye/tee-09': ['01.jpg'], 'Listed/Leather': [] });
  const listed = listFolders('Listed', d.run);
  assert.deepEqual(listed['Tie-Dye'], ['tee-09'], 'files are not folders');
  assert.deepEqual(listed.Jewelry, [], 'missing category folder counts as empty');
  assert.deepEqual(Object.keys(listed).sort(), Object.values(CATEGORY_FOLDERS).sort());
  assert.throws(() => listFolders('Listed', fakeDrive({}, { lsError: true }).run), /auth failed/);
}

// 11. applyMoves: moves, verifies, and only ever uses lsjson + moveto.
{
  const d = fakeDrive({ 'Listed/Tie-Dye/tee-09': ['01.jpg', '02.jpg', '03.jpg'], 'Sold/Tie-Dye': [] });
  const plan = planSoldSync([sold('tee-09')], listFolders('Listed', d.run), listFolders('Sold', d.run));
  const [r] = applyMoves(plan.moves, d.run);
  assert.equal(r.ok, true, r.detail);
  assert.deepEqual(d.tree['Sold/Tie-Dye/tee-09'], ['01.jpg', '02.jpg', '03.jpg']);
  assert.equal('Listed/Tie-Dye/tee-09' in d.tree, false);
  for (const c of d.calls) assert.ok(['lsjson', 'moveto'].includes(c[0]), `unexpected rclone verb ${c[0]}`);
}

// 12. applyMoves refuses when the target appeared since planning, and reports failures.
{
  const move = { handle: 'x', category: 'Tie-Dye', from: 'Listed/Tie-Dye/x', to: 'Sold/Tie-Dye/x' };

  const raced = fakeDrive({ 'Listed/Tie-Dye/x': ['01.jpg'], 'Sold/Tie-Dye/x': ['01.jpg'] });
  const [a] = applyMoves([move], raced.run);
  assert.equal(a.ok, false);
  assert.match(a.detail, /refused/);
  assert.ok(!raced.calls.some((c) => c[0] === 'moveto'), 'must not move onto an existing folder');

  const [b] = applyMoves([move], fakeDrive({ 'Listed/Tie-Dye/x': ['01.jpg'] }, { failMove: true }).run);
  assert.equal(b.ok, false);
  assert.match(b.detail, /rate limited/);

  const [c] = applyMoves([move], fakeDrive({ 'Listed/Tie-Dye/x': ['01.jpg'] }, { leaveSource: true }).run);
  assert.equal(c.ok, false, 'a source left behind must be reported');
  assert.match(c.detail, /still exists/);
}

// 13. Category map matches the site's collections and the photo tool.
{
  const helpers = readFileSync('lib/shopify-helpers.ts', 'utf8');
  const valid = helpers.match(/VALID_HANDLES = new Set\(\[([^\]]+)\]/);
  assert.ok(valid, 'VALID_HANDLES not found in lib/shopify-helpers.ts');
  const site = [...valid[1].matchAll(/'([a-z-]+)'/g)].map((m) => m[1]).sort();
  assert.deepEqual(Object.keys(CATEGORY_FOLDERS).sort(), site, 'every site collection needs a Drive category');

  const py = readFileSync('scripts/photos/wf_photos.py', 'utf8');
  const block = py.match(/CATEGORY_FOLDERS = \{([^}]+)\}/);
  assert.ok(block, 'CATEGORY_FOLDERS not found in wf_photos.py');
  const pyMap = Object.fromEntries([...block[1].matchAll(/'([^']+)': '([^']+)'/g)].map((m) => [m[1], m[2]]));
  assert.deepEqual(pyMap, CATEGORY_FOLDERS, 'wf_photos.py and lib/drive-sold-sync.ts must agree');
}

console.log('drive-sold-sync: all checks passed');
