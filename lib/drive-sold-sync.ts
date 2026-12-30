/**
 * Drive Sold sync planner (docs/listing-runbook.md §6). Pure: no I/O.
 *
 * Input: Shopify products (edition, inventory, collections) and the folder
 * names under Drive Listed/<Category>/ and Sold/<Category>/. Output: the
 * moves Listed -> Sold for sold one-of-a-kind items, plus everything that
 * looks wrong but must not be touched automatically (reported only).
 *
 * listFolders/applyMoves take an injected rclone runner, so tests drive them
 * against a fake Drive; the CLI (scripts/drive-sold-sync.ts) passes the real one.
 */

/** Site collection handle -> Drive category folder. Keep in step with
 *  CATEGORY_FOLDERS in scripts/photos/wf_photos.py. */
export const CATEGORY_FOLDERS: Record<string, string> = {
  'tie-dye': 'Tie-Dye',
  leather: 'Leather',
  jewelry: 'Jewelry',
  crystals: 'Crystals',
  artwork: 'Artwork',
};

/** A move is refused when the plan has more than this many, unless the
 *  caller raises it. Guards against a bad read (every inventory 0) moving
 *  the whole Listed tree. A real day of sales is far below this. */
export const DEFAULT_MAX_MOVES = 5;

export interface SoldSyncProduct {
  handle: string;
  status: string; // ACTIVE | DRAFT | ARCHIVED
  edition: string | null; // custom.edition: one_of_one | small_run | null
  tracksInventory: boolean;
  totalInventory: number | null;
  collections: string[]; // collection handles
}

/** Folder names per Drive category, e.g. { 'Tie-Dye': ['tie-dye-tee-adult-large-09'] }. */
export type FolderIndex = Record<string, string[]>;

export interface Move {
  handle: string;
  category: string;
  from: string; // Listed/<Category>/<handle>
  to: string; // Sold/<Category>/<handle>
}

export type IssueKind =
  | 'sold-no-folder' // sold one_of_one with no folder in Listed or Sold
  | 'already-in-sold' // folder in both Listed and Sold: refused, a person sorts it out
  | 'restocked-in-sold' // inventory > 0 but its folder is in Sold: not moved back
  | 'ambiguous-folder' // folder in Listed under more than one category
  | 'unknown-folder' // folder whose name matches no Shopify product
  | 'bad-folder-name'; // folder name that is not a valid handle

export interface Issue {
  kind: IssueKind;
  handle: string;
  detail: string;
}

export interface SoldSyncPlan {
  moves: Move[];
  issues: Issue[];
  /** Set when the plan must not be applied at all. */
  refused?: string;
}

const HANDLE_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isValidHandle(name: string): boolean {
  return HANDLE_RE.test(name);
}

/** A one_of_one that is gone: inventory tracked and at or below 0, and not a
 *  DRAFT (a draft at 0 is unfinished, not sold). */
export function isSoldOneOfOne(p: SoldSyncProduct): boolean {
  return (
    p.edition === 'one_of_one' &&
    p.status !== 'DRAFT' &&
    p.tracksInventory &&
    typeof p.totalInventory === 'number' &&
    p.totalInventory <= 0
  );
}

function where(index: FolderIndex, handle: string): string[] {
  return Object.keys(index).filter((cat) => index[cat].includes(handle));
}

export function planSoldSync(
  products: SoldSyncProduct[],
  listed: FolderIndex,
  sold: FolderIndex,
  opts: { maxMoves?: number } = {}
): SoldSyncPlan {
  const maxMoves = opts.maxMoves ?? DEFAULT_MAX_MOVES;
  const moves: Move[] = [];
  const issues: Issue[] = [];

  if (products.length === 0) {
    return { moves, issues, refused: 'Shopify returned no products; refusing to plan against an empty catalog.' };
  }

  const byHandle = new Map(products.map((p) => [p.handle, p]));

  // Folder names first: anything that is not a handle, or matches no product.
  for (const [side, index] of [['Listed', listed], ['Sold', sold]] as const) {
    for (const [cat, names] of Object.entries(index)) {
      for (const name of names) {
        if (!isValidHandle(name)) {
          issues.push({ kind: 'bad-folder-name', handle: name, detail: `${side}/${cat}/${name} is not a product handle` });
        } else if (!byHandle.has(name)) {
          issues.push({ kind: 'unknown-folder', handle: name, detail: `${side}/${cat}/${name} matches no Shopify product` });
        }
      }
    }
  }

  for (const p of products) {
    if (p.edition !== 'one_of_one') continue; // small_run and unset are never moved
    if (!isValidHandle(p.handle)) continue;
    const inListed = where(listed, p.handle);
    const inSold = where(sold, p.handle);

    if (!isSoldOneOfOne(p)) {
      if (inSold.length > 0 && (p.totalInventory ?? 0) > 0) {
        issues.push({
          kind: 'restocked-in-sold',
          handle: p.handle,
          detail: `inventory ${p.totalInventory} but folder is in Sold/${inSold.join(', Sold/')}; not moved back`,
        });
      }
      continue;
    }

    // Sold one_of_one from here on.
    if (inListed.length === 0) {
      if (inSold.length === 0) {
        issues.push({ kind: 'sold-no-folder', handle: p.handle, detail: 'sold, but no folder in Listed or Sold' });
      }
      continue; // already in Sold: nothing to do
    }
    if (inListed.length > 1) {
      issues.push({
        kind: 'ambiguous-folder',
        handle: p.handle,
        detail: `folder in Listed/${inListed.join(', Listed/')}; move it by hand`,
      });
      continue;
    }
    const category = inListed[0];
    // The handle is unique, so the folder moves within whatever category it
    // was filed under, even if the product's collections changed since.
    if (inSold.length > 0) {
      issues.push({
        kind: 'already-in-sold',
        handle: p.handle,
        detail: `folder in both Listed/${category} and Sold/${inSold.join(', Sold/')}; refused`,
      });
      continue;
    }
    moves.push({
      handle: p.handle,
      category,
      from: `Listed/${category}/${p.handle}`,
      to: `Sold/${category}/${p.handle}`,
    });
  }

  if (moves.length > maxMoves) {
    return {
      moves,
      issues,
      refused: `${moves.length} moves planned, over the limit of ${maxMoves}; check the plan, then re-run with --max-moves ${moves.length} if it is right.`,
    };
  }
  return { moves, issues };
}

// ---------- Drive side (rclone runner injected) ----------

export interface RunResult {
  code: number;
  stdout: string;
  stderr: string;
}
export type Runner = (args: string[]) => RunResult;

/** rclone exit code 3 = directory not found. */
const NOT_FOUND = 3;

/** Folder names directly under <side>/<Category>/ for every category. A
 *  missing category folder counts as empty; any other rclone error throws,
 *  so a Drive outage can never look like "nothing listed". */
export function listFolders(side: 'Listed' | 'Sold', run: Runner): FolderIndex {
  const out: FolderIndex = {};
  for (const cat of Object.values(CATEGORY_FOLDERS)) {
    const r = run(['lsjson', '--dirs-only', `gdrive:${side}/${cat}`]);
    if (r.code === NOT_FOUND) {
      out[cat] = [];
      continue;
    }
    if (r.code !== 0) throw new Error(`rclone lsjson ${side}/${cat} failed (${r.code}): ${r.stderr.trim()}`);
    const items = JSON.parse(r.stdout) as { Name: string; IsDir: boolean }[];
    out[cat] = items.filter((i) => i.IsDir).map((i) => i.Name);
  }
  return out;
}

export interface MoveResult {
  move: Move;
  ok: boolean;
  detail: string;
}

/** Move each folder, then confirm it is in Sold and gone from Listed. */
export function applyMoves(moves: Move[], run: Runner): MoveResult[] {
  const results: MoveResult[] = [];
  for (const m of moves) {
    // Re-check the target right before moving: the plan may be minutes old.
    const pre = run(['lsjson', `gdrive:${m.to}`]);
    if (pre.code !== NOT_FOUND) {
      results.push({ move: m, ok: false, detail: `refused: ${m.to} exists (or could not be checked: ${pre.code})` });
      continue;
    }
    const mv = run(['moveto', `gdrive:${m.from}`, `gdrive:${m.to}`]);
    if (mv.code !== 0) {
      results.push({ move: m, ok: false, detail: `rclone moveto failed (${mv.code}): ${mv.stderr.trim()}` });
      continue;
    }
    const dst = run(['lsjson', `gdrive:${m.to}`]);
    const src = run(['lsjson', `gdrive:${m.from}`]);
    const dstFiles = dst.code === 0 ? (JSON.parse(dst.stdout) as unknown[]).length : -1;
    if (dstFiles <= 0) {
      results.push({ move: m, ok: false, detail: `after move, ${m.to} is ${dst.code === 0 ? 'empty' : 'missing'}` });
    } else if (src.code !== NOT_FOUND) {
      results.push({ move: m, ok: false, detail: `moved ${dstFiles} file(s), but ${m.from} still exists; check it by hand` });
    } else {
      results.push({ move: m, ok: true, detail: `moved ${dstFiles} file(s)` });
    }
  }
  return results;
}

export interface ProductNode {
  handle: string;
  status: string;
  tracksInventory: boolean;
  totalInventory: number | null;
  metafield: { value: string } | null;
  collections: { nodes: { handle: string }[] };
}

export function toSoldSyncProduct(n: ProductNode): SoldSyncProduct {
  return {
    handle: n.handle,
    status: n.status,
    edition: n.metafield?.value ?? null,
    tracksInventory: n.tracksInventory,
    totalInventory: n.totalInventory,
    collections: n.collections.nodes.map((c) => c.handle),
  };
}

