import { HIDDEN_COLLECTION_HANDLES } from './collection-visibility';

// Indexing policy for collection-style listing pages (/collections/*, /sold).
// Plain pagination is a real page: own canonical, indexable. Search, sort and
// filter variations point at the clean URL and stay out of the index. Empty
// or hidden collections are noindex,follow until they have stock again.

type SearchParams = Record<string, string | string[] | undefined>;

const NEUTRAL_PARAMS = new Set(['page', 'focus']);

export interface ListingSeo {
  canonical: string;
  page: number;
  noindex: boolean;
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function listingSeo(
  path: string,
  searchParams: SearchParams,
  options: { empty?: boolean; handle?: string } = {}
): ListingSeo {
  const hasVariation = Object.entries(searchParams).some(
    ([key, value]) => !NEUTRAL_PARAMS.has(key) && !key.startsWith('utm_') && first(value) !== undefined && first(value) !== ''
  );
  const rawPage = first(searchParams.page);
  const parsed = rawPage === undefined ? 1 : Number(rawPage);
  const validPage = Number.isInteger(parsed) && parsed >= 1 && String(parsed) === (rawPage ?? '1');
  const page = validPage ? parsed : 1;

  const hidden = options.handle ? HIDDEN_COLLECTION_HANDLES.has(options.handle) : false;
  const noindex = hasVariation || !validPage || Boolean(options.empty) || hidden;
  const canonical = !hasVariation && validPage && page > 1 ? `${path}?page=${page}` : path;
  return { canonical, page, noindex };
}
