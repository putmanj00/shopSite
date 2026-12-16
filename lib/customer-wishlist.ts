/**
 * Favorites on the signed-in customer's Shopify record (server side).
 *
 * Stored as JSON (an array of product ids) in the customer metafield
 * custom.wishlist. The customer's own Customer Account API token reads and writes
 * it, so no Admin scope is involved. That needs one metafield definition in
 * Shopify whose customer-account access is READ_WRITE; without it writes fail with
 * a userError and favorites stay browser-only.
 *
 * JSON rather than list.product_reference: a deleted product must not make every
 * later write fail validation.
 */

export const WISHLIST_NAMESPACE = 'custom';
export const WISHLIST_KEY = 'wishlist';
/** Newest favorites win past this. simple: one metafield; page it if anyone hits it. */
export const MAX_WISHLIST_ITEMS = 250;

export const WISHLIST_QUERY = /* GraphQL */ `
  query CustomerWishlist {
    customer {
      id
      metafield(namespace: "custom", key: "wishlist") {
        value
        compareDigest
      }
    }
  }
`;

export const WISHLIST_SET_MUTATION = /* GraphQL */ `
  mutation CustomerWishlistSet($metafields: [MetafieldsSetInput!]!) {
    metafieldsSet(metafields: $metafields) {
      metafields {
        key
      }
      userErrors {
        field
        message
        code
      }
    }
  }
`;

const PRODUCT_GID = /^gid:\/\/shopify\/Product\/\d{1,20}$/;

/** Untrusted ids → unique valid product gids, or null if the shape is wrong. */
export function parseProductIds(raw: unknown): string[] | null {
  if (raw === undefined) return [];
  if (!Array.isArray(raw) || raw.length > MAX_WISHLIST_ITEMS) return null;
  if (!raw.every((id): id is string => typeof id === 'string' && PRODUCT_GID.test(id))) return null;
  return [...new Set(raw)];
}

/** Stored metafield value → ids. Anything unreadable counts as empty. */
export function parseStoredWishlist(value: string | null | undefined): string[] {
  if (!value) return [];
  try {
    const data: unknown = JSON.parse(value);
    if (!Array.isArray(data)) return [];
    return [...new Set(data.filter((id): id is string => typeof id === 'string' && PRODUCT_GID.test(id)))];
  } catch {
    return [];
  }
}

export function applyWishlistChange(current: string[], add: string[], remove: string[]): string[] {
  const drop = new Set(remove);
  return [...new Set([...current, ...add])].filter((id) => !drop.has(id)).slice(-MAX_WISHLIST_ITEMS);
}

type CustomerFetch = <T>(args: { query: string; variables?: Record<string, unknown> }) => Promise<T>;

interface WishlistResponse {
  customer: { id: string; metafield: { value: string; compareDigest: string } | null };
}

interface WishlistSetResponse {
  metafieldsSet: { userErrors: { message: string; code: string | null }[] };
}

export async function readWishlist(fetchCustomer: CustomerFetch): Promise<string[]> {
  const { customer } = await fetchCustomer<WishlistResponse>({ query: WISHLIST_QUERY });
  return parseStoredWishlist(customer.metafield?.value);
}

/**
 * Read, change, write. compareDigest makes Shopify refuse the write if another
 * device saved in between; then re-read and try again so neither change is lost.
 */
export async function updateWishlist(
  fetchCustomer: CustomerFetch,
  add: string[],
  remove: string[],
): Promise<string[]> {
  for (let attempt = 1; ; attempt++) {
    const { customer } = await fetchCustomer<WishlistResponse>({ query: WISHLIST_QUERY });
    const current = parseStoredWishlist(customer.metafield?.value);
    const next = applyWishlistChange(current, add, remove);
    if (next.length === current.length && next.every((id, i) => id === current[i])) return current;

    const { metafieldsSet } = await fetchCustomer<WishlistSetResponse>({
      query: WISHLIST_SET_MUTATION,
      variables: {
        metafields: [
          {
            ownerId: customer.id,
            namespace: WISHLIST_NAMESPACE,
            key: WISHLIST_KEY,
            type: 'json',
            value: JSON.stringify(next),
            compareDigest: customer.metafield?.compareDigest ?? null,
          },
        ],
      },
    });
    const [error] = metafieldsSet.userErrors;
    if (!error) return next;
    if (error.code !== 'STALE_OBJECT' || attempt >= 3) {
      throw new Error(`Wishlist save failed: ${error.message}`);
    }
  }
}
