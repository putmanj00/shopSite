/**
 * Drive Sold sync — move a sold one-of-a-kind item's photo folder from
 * Drive Listed/<Category>/<handle> to Sold/<Category>/<handle>
 * (docs/listing-runbook.md §6). Runs on Brain from a systemd user timer.
 *
 *   set -a; . ~/.config/wildenflower-admin.env; set +a
 *   npm run drive:sold-sync                      # dry run: print the plan
 *   npm run drive:sold-sync -- --apply           # do the moves
 *   npm run drive:sold-sync -- --apply --max-moves 12   # allow a bigger batch once
 *
 * Reads Shopify (read-only queries) and Drive (rclone lsjson); writes only
 * Drive, with `rclone moveto`. Never deletes, never moves Sold back to Listed,
 * never touches small_run items. Each move is checked afterwards and logged
 * as one JSON line to ~/wildenflower-photos/sold-sync.log (--log to change).
 *
 * Exit 0: plan done (issues are printed but need a person, not a retry).
 * Exit 1: refused or a move failed.
 */
import { spawnSync } from 'node:child_process';
import { appendFileSync, mkdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  applyMoves,
  DEFAULT_MAX_MOVES,
  listFolders,
  planSoldSync,
  toSoldSyncProduct,
  type ProductNode,
  type Runner,
  type SoldSyncProduct,
} from '../lib/drive-sold-sync';

/** Same Drive root as scripts/photos/wf_photos.py (DRIVE_FOLDER_ID). */
export const DRIVE_FOLDER_ID = '1CbUNv8g8jILRNoGpZTx9CsxHhNZMdHAy';
const RCLONE_BASE = ['--drive-root-folder-id', DRIVE_FOLDER_ID];

const rclone: Runner = (args) => {
  const r = spawnSync('rclone', [...RCLONE_BASE, ...args], { encoding: 'utf8', timeout: 120_000 });
  return { code: r.status ?? 1, stdout: r.stdout ?? '', stderr: r.stderr ?? (r.error ? String(r.error) : '') };
};

async function fetchProducts(): Promise<SoldSyncProduct[]> {
  const { adminApiFetch } = await import('../lib/shopify-admin');
  const out: SoldSyncProduct[] = [];
  let after: string | null = null;
  for (;;) {
    const data: {
      products: { pageInfo: { hasNextPage: boolean; endCursor: string | null }; nodes: ProductNode[] };
    } = await adminApiFetch({
      query: `query ($after: String) { products(first: 50, after: $after, sortKey: ID) {
        pageInfo { hasNextPage endCursor }
        nodes { handle status tracksInventory totalInventory
          metafield(namespace: "custom", key: "edition") { value }
          collections(first: 10) { nodes { handle } } } } }`,
      variables: { after },
    });
    out.push(...data.products.nodes.map(toSoldSyncProduct));
    if (!data.products.pageInfo.hasNextPage) return out;
    after = data.products.pageInfo.endCursor;
  }
}

function argValue(args: string[], name: string): string | undefined {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
}

async function main(): Promise<number> {
  // lib/shopify-admin logs token lines via console.log; keep stdout = report only.
  const log = console.log;
  console.log = (...a: unknown[]) => console.error(...a);

  const args = process.argv.slice(2);
  const apply = args.includes('--apply');
  const maxMoves = Number(argValue(args, '--max-moves') ?? DEFAULT_MAX_MOVES);
  if (!Number.isInteger(maxMoves) || maxMoves < 0) throw new Error('--max-moves needs a whole number');
  const logPath = argValue(args, '--log') ?? path.join(os.homedir(), 'wildenflower-photos', 'sold-sync.log');

  const products = await fetchProducts();
  const listed = listFolders('Listed', rclone);
  const sold = listFolders('Sold', rclone);
  const plan = planSoldSync(products, listed, sold, { maxMoves });

  log(`# Drive Sold sync — ${apply ? 'APPLY' : 'DRY RUN'} (${products.length} products)`);
  for (const m of plan.moves) log(`→ move  ${m.from}  ->  ${m.to}`);
  for (const i of plan.issues) log(`⚠ ${i.kind}  ${i.handle}: ${i.detail}`);
  if (plan.moves.length === 0) log('Nothing to move.');

  const stamp = new Date().toISOString();
  const writeLog = (entry: object) => {
    mkdirSync(path.dirname(logPath), { recursive: true });
    appendFileSync(logPath, JSON.stringify({ at: stamp, ...entry }) + '\n');
  };

  if (plan.refused) {
    log(`✗ refused: ${plan.refused}`);
    if (apply) writeLog({ refused: plan.refused, planned: plan.moves.length });
    return 1;
  }
  if (!apply) {
    if (plan.moves.length) log('Dry run — nothing moved. Re-run with --apply.');
    return 0;
  }
  const results = applyMoves(plan.moves, rclone);
  for (const r of results) {
    log(`${r.ok ? '✓' : '✗'} ${r.move.handle}: ${r.detail}`);
    writeLog({ handle: r.move.handle, from: r.move.from, to: r.move.to, ok: r.ok, detail: r.detail });
  }
  return results.every((r) => r.ok) ? 0 : 1;
}

main().then(
  (code) => process.exit(code),
  (err) => {
    console.error(`drive-sold-sync: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
);
