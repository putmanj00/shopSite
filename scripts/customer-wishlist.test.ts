/**
 * Contract test for account favorites (lib/customer-wishlist.ts): the documents
 * and variables we send match the Customer Account API schema snapshot, untrusted
 * ids are rejected, and two devices saving at once do not lose a change.
 *
 * Run: npm run test:customer-wishlist
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { buildSchema, getVariableValues, Kind, parse, validate, type OperationDefinitionNode } from 'graphql';
import {
  applyWishlistChange,
  MAX_WISHLIST_ITEMS,
  parseProductIds,
  parseStoredWishlist,
  readWishlist,
  updateWishlist,
  WISHLIST_QUERY,
  WISHLIST_SET_MUTATION,
} from '../lib/customer-wishlist';

const schema = buildSchema(readFileSync(path.join(__dirname, 'fixtures/customer-account.graphql'), 'utf8'));
const id = (n: number) => `gid://shopify/Product/${n}`;

for (const doc of [WISHLIST_QUERY, WISHLIST_SET_MUTATION]) {
  assert.deepEqual(validate(schema, parse(doc)).map((e) => e.message), [], 'document matches schema');
}

assert.deepEqual(parseProductIds(undefined), []);
assert.deepEqual(parseProductIds([id(1), id(1)]), [id(1)], 'duplicates collapse');
for (const bad of ['x', [1], ['gid://shopify/Customer/1'], [`${id(1)}"}`], Array(MAX_WISHLIST_ITEMS + 1).fill(id(1))]) {
  assert.equal(parseProductIds(bad), null, 'bad ids rejected');
}
for (const junk of [null, '', 'not json', '{"a":1}', '[1,null]']) assert.deepEqual(parseStoredWishlist(junk), []);

assert.deepEqual(applyWishlistChange([id(1), id(2)], [id(3)], [id(1)]), [id(2), id(3)]);
const full = Array.from({ length: MAX_WISHLIST_ITEMS }, (_, i) => id(i + 1));
const capped = applyWishlistChange(full, [id(9999)], []);
assert.equal(capped.length, MAX_WISHLIST_ITEMS);
assert.equal(capped.at(-1), id(9999), 'newest favorite is kept');

/** Minimal Shopify: one metafield with a digest, optionally raced by another device. */
function fakeShopify(initial: string[] | null, options: { race?: string[]; denied?: boolean } = {}) {
  let value = initial && JSON.stringify(initial);
  let version = 1;
  let race = options.race;
  let writes = 0;
  const fetchCustomer = async <T>({ query, variables }: { query: string; variables?: Record<string, unknown> }) => {
    if (query === WISHLIST_QUERY) {
      const metafield = value ? { value, compareDigest: `v${version}` } : null;
      return { customer: { id: 'gid://shopify/Customer/1', metafield } } as T;
    }
    const operation = parse(query).definitions.find((d) => d.kind === Kind.OPERATION_DEFINITION);
    const checked = getVariableValues(schema, (operation as OperationDefinitionNode).variableDefinitions ?? [], variables ?? {});
    assert.equal('errors' in checked && checked.errors ? checked.errors.length : 0, 0, 'variables match schema');
    if (race) {
      value = JSON.stringify(race);
      version++;
      race = undefined;
    }
    const [input] = (variables as { metafields: { value: string; compareDigest: string | null }[] }).metafields;
    const error = (code: string) => ({ metafieldsSet: { userErrors: [{ message: code, code }] } }) as T;
    if (options.denied) return error('APP_NOT_AUTHORIZED');
    if (input.compareDigest !== (value ? `v${version}` : null)) return error('STALE_OBJECT');
    value = input.value;
    version++;
    writes++;
    return { metafieldsSet: { userErrors: [] } } as T;
  };
  return { fetchCustomer, saved: () => parseStoredWishlist(value), writes: () => writes };
}

async function main() {
  const fresh = fakeShopify(null);
  assert.deepEqual(await readWishlist(fresh.fetchCustomer), [], 'no metafield yet');
  await updateWishlist(fresh.fetchCustomer, [id(1)], []);
  assert.deepEqual(fresh.saved(), [id(1)], 'first favorite creates it');
  await updateWishlist(fresh.fetchCustomer, [id(1)], []);
  assert.equal(fresh.writes(), 1, 'no write when nothing changes');

  const raced = fakeShopify([id(1)], { race: [id(1), id(2)] });
  await updateWishlist(raced.fetchCustomer, [id(3)], [id(1)]);
  assert.deepEqual(raced.saved(), [id(2), id(3)], 'the other device\'s favorite survives');

  await assert.rejects(
    updateWishlist(fakeShopify([id(1)], { denied: true }).fetchCustomer, [id(2)], []),
    /Wishlist save failed/,
    'missing Shopify permission is an error, not a silent success',
  );
  console.log('customer-wishlist contract: PASS');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
