/**
 * Shopify Admin saved views (product saved searches) derived from `garment:*`
 * and `size:*` product tags.
 *
 * Pure planning + an executor taking an injected Admin fetcher so everything is
 * unit-testable without a network or live store (scripts/admin-saved-views.test.ts).
 * scripts/admin-saved-views.ts is the thin CLI wrapper around it.
 *
 * Safety rules:
 *   - create-only: never modifies or removes existing saved searches
 *   - idempotent: skips a view if any existing saved search matches its name
 *     OR normalized query (whitespace/case/quotes)
 *   - dry run by default: writes only with `--apply --confirm-store <domain>`
 *     matching SHOPIFY_STORE_DOMAIN
 *
 * Shopify Admin GraphQL API 2026-01 references (matching lib/shopify-admin.ts):
 *   - https://shopify.dev/docs/api/admin-graphql/2026-01/queries/products
 *   - https://shopify.dev/docs/api/admin-graphql/2026-01/queries/productSavedSearches
 *   - https://shopify.dev/docs/api/admin-graphql/2026-01/mutations/savedSearchCreate
 *   - https://shopify.dev/docs/api/admin-graphql/2026-01/enums/SearchResultType
 *   - https://shopify.dev/docs/api/usage/search-syntax
 */

import { APPAREL_SIZE_ORDER } from './category-filters';

export type AdminFetch = <T>(args: {
  query: string;
  variables?: Record<string, unknown>;
}) => Promise<T>;

export const GARMENT_TAG_PREFIX = 'garment:';
export const SIZE_TAG_PREFIX = 'size:';

/**
 * Default product-family prefix for `garment:*` tags.
 * If a garment tag maps to a non-tie-dye family later (e.g. `belt: 'Leather'`),
 * add one entry to GARMENT_FAMILY_PREFIX.
 */
export const DEFAULT_FAMILY_PREFIX = 'Tie-dye';
export const GARMENT_FAMILY_PREFIX: Record<string, string> = {};

/**
 * Display/creation order for known sizes: the shop's size filter order
 * (lib/category-filters.ts APPAREL_SIZE_ORDER), so a size added there sorts
 * right here too. Unknown sizes sort alphabetically after.
 */
const KNOWN_SIZE_ORDER: readonly string[] = APPAREL_SIZE_ORDER;

const SIZE_RANK = new Map<string, number>(KNOWN_SIZE_ORDER.map((s, i) => [s, i]));

export const PRODUCTS_TAGS_QUERY = `
  query SavedViewsProducts($cursor: String) {
    products(first: 250, after: $cursor) {
      nodes {
        id
        tags
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }`;

export const PRODUCT_SAVED_SEARCHES_QUERY = `
  query SavedViewsList($cursor: String) {
    productSavedSearches(first: 250, after: $cursor) {
      nodes {
        id
        name
        query
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }`;

export const SAVED_SEARCH_CREATE_MUTATION = `
  mutation SavedViewsCreate($input: SavedSearchCreateInput!) {
    savedSearchCreate(input: $input) {
      savedSearch {
        id
        name
        query
      }
      userErrors {
        field
        message
      }
    }
  }`;

export interface ProductTagNode {
  id: string;
  tags: string[];
}

export interface ExistingSavedSearch {
  id: string;
  name: string;
  query: string;
}

export interface DesiredView {
  garment: string;
  size?: string;
  name: string;
  query: string;
}

export interface KeptView {
  desired: DesiredView;
  existing: ExistingSavedSearch;
  matchedBy: 'name' | 'query';
}

export interface SavedViewsPlan {
  productCount: number;
  existingCount: number;
  desired: DesiredView[];
  kept: KeptView[];
  toCreate: DesiredView[];
}

export interface CreatedView {
  desired: DesiredView;
  savedSearch: ExistingSavedSearch;
}

export interface FailedView {
  desired: DesiredView;
  error: string;
}

export interface SyncSavedViewsOptions {
  apply: boolean;
  confirmStore?: string;
  storeDomain?: string;
  familyPrefixMap?: Record<string, string>;
}

export interface SyncSavedViewsResult {
  store: string;
  apply: boolean;
  plan: SavedViewsPlan;
  created: CreatedView[];
  failed: FailedView[];
}

export interface ParsedSavedViewsArgs {
  apply: boolean;
  confirmStore?: string;
  help: boolean;
}

// ─── Naming & query builders ────────────────────────────────────────────────

/** Convert a garment slug to Title Case (`long-sleeve-crop-top` → `Long Sleeve Crop Top`). */
export function formatGarmentLabel(garment: string): string {
  return garment
    .trim()
    .toLowerCase()
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map(w => w[0].toUpperCase() + w.slice(1))
    .join(' ');
}

/**
 * Build the Shopify admin view name for a garment (and optional size).
 * Examples:
 *   buildViewName('hoodie')               → 'Tie-dye Hoodie'
 *   buildViewName('hoodie', '3xl')        → 'Tie-dye Hoodie 3xl'
 *   buildViewName('tee', 'l')             → 'Tie-dye Tee l'
 *   buildViewName('long-sleeve-crop-top') → 'Tie-dye Long Sleeve Crop Top'
 */
export function buildViewName(
  garment: string,
  size?: string,
  familyPrefixMap: Record<string, string> = GARMENT_FAMILY_PREFIX
): string {
  const g = garment.trim().toLowerCase();
  const prefix = familyPrefixMap[g] ?? DEFAULT_FAMILY_PREFIX;
  const label = formatGarmentLabel(g);
  const s = size?.trim().toLowerCase();
  return s ? `${prefix} ${label} ${s}` : `${prefix} ${label}`;
}

function escapeQueryTag(tag: string): string {
  return tag.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

/**
 * Build the Shopify search query string for a garment (and optional size).
 * Single-quoted because tags contain a literal colon (`garment:hoodie`, `size:3xl`).
 */
export function buildViewQuery(garment: string, size?: string): string {
  const g = escapeQueryTag(`${GARMENT_TAG_PREFIX}${garment.trim().toLowerCase()}`);
  const s = size?.trim().toLowerCase();
  if (!s) return `tag:'${g}'`;
  return `tag:'${g}' AND tag:'${escapeQueryTag(`${SIZE_TAG_PREFIX}${s}`)}'`;
}

export function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function normalizeQuery(query: string): string {
  return query.trim().replace(/\s+/g, ' ').replace(/"/g, "'").toLowerCase();
}

function asciiCompare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function compareSizes(a: string, b: string): number {
  const ra = SIZE_RANK.get(a);
  const rb = SIZE_RANK.get(b);
  if (ra !== undefined && rb !== undefined) return ra - rb;
  if (ra !== undefined) return -1;
  if (rb !== undefined) return 1;
  return asciiCompare(a, b);
}

// ─── Pure planner ───────────────────────────────────────────────────────────

/**
 * Derive all desired garment and (garment, size) views from products' tags.
 * Only pairs present together on at least one product are included.
 */
export function deriveDesiredViews(
  products: readonly Pick<ProductTagNode, 'tags'>[],
  familyPrefixMap: Record<string, string> = GARMENT_FAMILY_PREFIX
): DesiredView[] {
  const sizesByGarment = new Map<string, Set<string>>();

  for (const product of products) {
    const garments = new Set<string>();
    const sizes = new Set<string>();
    for (const raw of product.tags) {
      const tag = raw.trim().toLowerCase();
      if (tag.startsWith(GARMENT_TAG_PREFIX)) {
        const value = tag.slice(GARMENT_TAG_PREFIX.length).trim();
        if (value) garments.add(value);
      } else if (tag.startsWith(SIZE_TAG_PREFIX)) {
        const value = tag.slice(SIZE_TAG_PREFIX.length).trim();
        if (value) sizes.add(value);
      }
    }

    for (const g of garments) {
      let sizeSet = sizesByGarment.get(g);
      if (!sizeSet) {
        sizeSet = new Set<string>();
        sizesByGarment.set(g, sizeSet);
      }
      for (const s of sizes) sizeSet.add(s);
    }
  }

  const views: DesiredView[] = [];
  const sortedGarments = [...sizesByGarment.keys()].sort(asciiCompare);
  for (const garment of sortedGarments) {
    views.push({
      garment,
      name: buildViewName(garment, undefined, familyPrefixMap),
      query: buildViewQuery(garment),
    });
    const sortedSizes = [...sizesByGarment.get(garment)!].sort(compareSizes);
    for (const size of sortedSizes) {
      views.push({
        garment,
        size,
        name: buildViewName(garment, size, familyPrefixMap),
        query: buildViewQuery(garment, size),
      });
    }
  }
  return views;
}

/** Compare desired views against existing product saved searches (idempotent by name or query). */
export function planSavedViews(
  products: readonly ProductTagNode[],
  existing: readonly ExistingSavedSearch[],
  familyPrefixMap: Record<string, string> = GARMENT_FAMILY_PREFIX
): SavedViewsPlan {
  const desired = deriveDesiredViews(products, familyPrefixMap);
  const byName = new Map<string, ExistingSavedSearch>();
  const byQuery = new Map<string, ExistingSavedSearch>();

  for (const s of existing) {
    const nKey = normalizeName(s.name);
    if (nKey && !byName.has(nKey)) byName.set(nKey, s);
    const qKey = normalizeQuery(s.query ?? '');
    if (qKey && !byQuery.has(qKey)) byQuery.set(qKey, s);
  }

  const kept: KeptView[] = [];
  const toCreate: DesiredView[] = [];
  for (const view of desired) {
    const hitByName = byName.get(normalizeName(view.name));
    if (hitByName) {
      kept.push({ desired: view, existing: hitByName, matchedBy: 'name' });
      continue;
    }
    const hitByQuery = byQuery.get(normalizeQuery(view.query));
    if (hitByQuery) {
      kept.push({ desired: view, existing: hitByQuery, matchedBy: 'query' });
      continue;
    }
    toCreate.push(view);
  }

  return {
    productCount: products.length,
    existingCount: existing.length,
    desired,
    kept,
    toCreate,
  };
}

// ─── Shopify Admin API queries & create mutation ────────────────────────────

interface PageInfo {
  hasNextPage: boolean;
  endCursor: string | null;
}

interface ProductsPageData {
  products: {
    nodes: ProductTagNode[];
    pageInfo: PageInfo;
  };
}

interface SavedSearchesPageData {
  productSavedSearches: {
    nodes: ExistingSavedSearch[];
    pageInfo: PageInfo;
  };
}

interface SavedSearchCreateData {
  savedSearchCreate: {
    savedSearch: ExistingSavedSearch | null;
    userErrors: { field?: string[] | null; message: string }[];
  } | null;
}

export async function fetchAllProductTags(fetch: AdminFetch): Promise<ProductTagNode[]> {
  const all: ProductTagNode[] = [];
  const seenCursors = new Set<string>();
  let cursor: string | null = null;

  for (;;) {
    const data: ProductsPageData = await fetch<ProductsPageData>({
      query: PRODUCTS_TAGS_QUERY,
      variables: { cursor },
    });
    all.push(...data.products.nodes);
    const { hasNextPage, endCursor } = data.products.pageInfo;
    if (!hasNextPage || !endCursor) break;
    if (seenCursors.has(endCursor)) {
      throw new Error(`products pagination cursor repeated: ${endCursor}`);
    }
    seenCursors.add(endCursor);
    cursor = endCursor;
  }

  return all;
}

export async function fetchAllProductSavedSearches(
  fetch: AdminFetch
): Promise<ExistingSavedSearch[]> {
  const all: ExistingSavedSearch[] = [];
  const seenCursors = new Set<string>();
  let cursor: string | null = null;

  for (;;) {
    const data: SavedSearchesPageData = await fetch<SavedSearchesPageData>({
      query: PRODUCT_SAVED_SEARCHES_QUERY,
      variables: { cursor },
    });
    all.push(...data.productSavedSearches.nodes);
    const { hasNextPage, endCursor } = data.productSavedSearches.pageInfo;
    if (!hasNextPage || !endCursor) break;
    if (seenCursors.has(endCursor)) {
      throw new Error(`productSavedSearches pagination cursor repeated: ${endCursor}`);
    }
    seenCursors.add(endCursor);
    cursor = endCursor;
  }

  return all;
}

export async function createSavedSearch(
  fetch: AdminFetch,
  view: DesiredView
): Promise<ExistingSavedSearch> {
  const data = await fetch<SavedSearchCreateData>({
    query: SAVED_SEARCH_CREATE_MUTATION,
    variables: {
      input: {
        name: view.name,
        query: view.query,
        resourceType: 'PRODUCT',
      },
    },
  });

  const payload = data.savedSearchCreate;
  if (!payload) throw new Error(`savedSearchCreate "${view.name}": empty response`);
  if (payload.userErrors.length > 0) {
    const details = payload.userErrors
      .map(e => (e.field?.length ? `${e.field.join('.')}: ${e.message}` : e.message))
      .join('; ');
    throw new Error(`savedSearchCreate "${view.name}": ${details}`);
  }
  if (!payload.savedSearch) {
    throw new Error(`savedSearchCreate "${view.name}": no savedSearch returned`);
  }
  return payload.savedSearch;
}

// ─── CLI guard, orchestrator, and report ────────────────────────────────────

export function assertApplyGuard(
  apply: boolean,
  confirmStore: string | undefined,
  envStoreDomain: string | undefined
): string {
  const store = (envStoreDomain ?? '').replace(/^https?:\/\//, '').trim();
  if (apply) {
    if (!store) {
      throw new Error('SHOPIFY_STORE_DOMAIN environment variable is required for --apply');
    }
    const confirmed = (confirmStore ?? '').replace(/^https?:\/\//, '').trim();
    if (confirmed !== store) {
      throw new Error(`--apply needs --confirm-store ${store} (the store this env points at)`);
    }
  }
  return store;
}

export function parseSavedViewsArgs(argv: readonly string[]): ParsedSavedViewsArgs {
  let apply = false;
  let confirmStore: string | undefined;
  let help = false;

  for (let i = 0; i < argv.length; i++) {
    const tok = argv[i];
    if (tok === '--apply') {
      apply = true;
    } else if (tok === '--confirm-store') {
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith('--')) {
        confirmStore = next;
        i++;
      } else {
        confirmStore = undefined;
      }
    } else if (tok === '--help' || tok === '-h') {
      help = true;
    } else {
      throw new Error(`Unknown argument: ${tok}`);
    }
  }

  return { apply, confirmStore, help };
}

export async function syncSavedViews(
  fetch: AdminFetch,
  opts: SyncSavedViewsOptions
): Promise<SyncSavedViewsResult> {
  const store = assertApplyGuard(opts.apply, opts.confirmStore, opts.storeDomain);
  const products = await fetchAllProductTags(fetch);
  const existing = await fetchAllProductSavedSearches(fetch);
  const plan = planSavedViews(products, existing, opts.familyPrefixMap);

  if (!opts.apply) {
    return { store, apply: false, plan, created: [], failed: [] };
  }

  const created: CreatedView[] = [];
  const failed: FailedView[] = [];
  for (const view of plan.toCreate) {
    try {
      const savedSearch = await createSavedSearch(fetch, view);
      created.push({ desired: view, savedSearch });
    } catch (e) {
      failed.push({
        desired: view,
        error: e instanceof Error ? e.message : String(e),
      });
    }
  }

  return { store, apply: true, plan, created, failed };
}

export function formatSavedViewsReport(result: SyncSavedViewsResult): string[] {
  const { store, apply, plan, created, failed } = result;
  const lines: string[] = [];
  const mode = apply ? 'APPLY' : 'DRY RUN';
  const target = store || '<SHOPIFY_STORE_DOMAIN>';

  lines.push(
    `# Admin saved views — ${mode} → ${target} (${plan.productCount} products · ${plan.existingCount} existing product views)`
  );
  lines.push('');

  if (plan.desired.length === 0) {
    lines.push('No garment:* tags found on any product — nothing to create.');
    return lines;
  }

  for (const k of plan.kept) {
    const note =
      k.matchedBy === 'name'
        ? 'matched by name'
        : `matched existing "${k.existing.name}" by query`;
    lines.push(`= keep    ${k.desired.name}  (${note})`);
  }

  if (!apply) {
    for (const v of plan.toCreate) {
      lines.push(`✚ create  ${v.name}  [${v.query}]`);
    }
    lines.push('');
    lines.push(`${plan.kept.length} kept · ${plan.toCreate.length} to create`);
    if (plan.toCreate.length > 0) {
      lines.push(
        `Dry run — nothing written. Re-run with --apply --confirm-store ${target} to create.`
      );
    } else {
      lines.push('All desired saved views already exist.');
    }
    return lines;
  }

  for (const c of created) {
    lines.push(`✓ created ${c.desired.name} (${c.savedSearch.id})  [${c.desired.query}]`);
  }
  for (const f of failed) {
    lines.push(`✖ failed  ${f.desired.name}: ${f.error}`);
  }
  lines.push('');
  lines.push(`${plan.kept.length} kept · ${created.length} created · ${failed.length} failed`);
  if (failed.length > 0) {
    lines.push(`${failed.length} saved view(s) failed to create.`);
  }
  return lines;
}

export const SAVED_VIEWS_USAGE = [
  'Usage:',
  '  npm run admin:saved-views                                   # dry run (default)',
  '  npm run admin:saved-views -- --apply --confirm-store <shop> # create missing views',
].join('\n');

/**
 * Full CLI entrypoint logic with injectable fetch/env/stdout for unit tests.
 * Exit codes: 0 ok · 1 create error(s) · 2 argument/guard/setup error.
 */
export async function runSavedViewsCli(
  argv: readonly string[],
  env: Record<string, string | undefined>,
  fetch: AdminFetch,
  out: (line?: string) => void
): Promise<number> {
  const parsed = parseSavedViewsArgs(argv);
  if (parsed.help) {
    out(SAVED_VIEWS_USAGE);
    return 0;
  }
  const result = await syncSavedViews(fetch, {
    apply: parsed.apply,
    confirmStore: parsed.confirmStore,
    storeDomain: env.SHOPIFY_STORE_DOMAIN,
  });
  for (const line of formatSavedViewsReport(result)) out(line);
  return result.failed.length > 0 ? 1 : 0;
}
