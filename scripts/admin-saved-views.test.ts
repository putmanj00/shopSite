/**
 * Admin saved views (lib/admin-saved-views.ts): view naming, garment/size pair
 * derivation, idempotency, pagination, dry-run & confirm-store guards, error
 * handling, and create-only source verification — all against an in-memory fake
 * Admin API with zero network calls.
 *
 * Run: npm run test:saved-views
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  buildSchema,
  getVariableValues,
  Kind,
  parse,
  validate,
  type OperationDefinitionNode,
} from 'graphql';
import {
  PRODUCTS_TAGS_QUERY,
  PRODUCT_SAVED_SEARCHES_QUERY,
  SAVED_SEARCH_CREATE_MUTATION,
  buildViewName,
  buildViewQuery,
  deriveDesiredViews,
  normalizeQuery,
  planSavedViews,
  runSavedViewsCli,
  syncSavedViews,
  type AdminFetch,
  type ExistingSavedSearch,
  type ProductTagNode,
} from '../lib/admin-saved-views';

/**
 * Minimal Shopify Admin GraphQL 2026-01 schema slice matching the documented
 * products / productSavedSearches / savedSearchCreate contract.
 */
const SAVED_VIEWS_SDL = `
  schema { query: QueryRoot mutation: Mutation }

  enum SearchResultType {
    ARTICLE
    BALANCE_TRANSACTION
    BLOG
    COLLECTION
    CUSTOMER
    DISCOUNT_REDEEM_CODE
    DRAFT_ORDER
    FILE
    INVENTORY_TRANSFER
    ORDER
    PAGE
    PRICE_RULE
    PRODUCT
    URL_REDIRECT
  }

  type PageInfo {
    hasNextPage: Boolean!
    endCursor: String
  }

  type Product {
    id: ID!
    tags: [String!]!
  }

  type ProductConnection {
    nodes: [Product!]!
    pageInfo: PageInfo!
  }

  type SavedSearch {
    id: ID!
    name: String!
    query: String!
  }

  type SavedSearchConnection {
    nodes: [SavedSearch!]!
    pageInfo: PageInfo!
  }

  type UserError {
    field: [String!]
    message: String!
  }

  input SavedSearchCreateInput {
    name: String!
    query: String!
    resourceType: SearchResultType!
  }

  type SavedSearchCreatePayload {
    savedSearch: SavedSearch
    userErrors: [UserError!]!
  }

  type QueryRoot {
    products(first: Int, after: String): ProductConnection!
    productSavedSearches(first: Int, after: String): SavedSearchConnection!
  }

  type Mutation {
    savedSearchCreate(input: SavedSearchCreateInput!): SavedSearchCreatePayload
  }
`;

const schema = buildSchema(SAVED_VIEWS_SDL);

function validateGraphQL(query: string, variables: Record<string, unknown> = {}) {
  const ast = parse(query);
  const errors = validate(schema, ast).map(e => e.message);
  assert.deepEqual(errors, [], `GraphQL document must validate:\n${query}`);
  const op = ast.definitions.find(
    d => d.kind === Kind.OPERATION_DEFINITION
  ) as OperationDefinitionNode;
  const coerced = getVariableValues(schema, op.variableDefinitions ?? [], variables);
  const vErrors = 'errors' in coerced && coerced.errors ? coerced.errors.map(e => e.message) : [];
  assert.deepEqual(
    vErrors,
    [],
    `variables must match schema input types:\n${JSON.stringify(variables)}`
  );
}

interface RecordedCall {
  query: string;
  variables?: Record<string, unknown>;
}

interface FakeStoreOptions {
  products: ProductTagNode[];
  savedSearches?: ExistingSavedSearch[];
  pageSize?: number;
  failOnName?: Record<string, { field?: string[]; message: string }[]>;
}

function createFakeStore(opts: FakeStoreOptions) {
  const products = [...opts.products];
  const savedSearches: ExistingSavedSearch[] = [...(opts.savedSearches ?? [])];
  const pageSize = opts.pageSize ?? 250;
  const calls: RecordedCall[] = [];
  const mutations: { name: string; query: string; resourceType: string }[] = [];
  let nextId = 100;

  const fetch: AdminFetch = async <T>({
    query,
    variables,
  }: {
    query: string;
    variables?: Record<string, unknown>;
  }) => {
    validateGraphQL(query, variables);
    calls.push({ query, variables });

    if (query === PRODUCTS_TAGS_QUERY) {
      const start = variables?.cursor ? Number(String(variables.cursor).replace(/^p:/, '')) : 0;
      const slice = products.slice(start, start + pageSize);
      const next = start + slice.length;
      const hasNextPage = next < products.length;
      return {
        products: {
          nodes: slice,
          pageInfo: { hasNextPage, endCursor: hasNextPage ? `p:${next}` : null },
        },
      } as T;
    }

    if (query === PRODUCT_SAVED_SEARCHES_QUERY) {
      const start = variables?.cursor ? Number(String(variables.cursor).replace(/^s:/, '')) : 0;
      const slice = savedSearches.slice(start, start + pageSize);
      const next = start + slice.length;
      const hasNextPage = next < savedSearches.length;
      return {
        productSavedSearches: {
          nodes: slice,
          pageInfo: { hasNextPage, endCursor: hasNextPage ? `s:${next}` : null },
        },
      } as T;
    }

    if (query === SAVED_SEARCH_CREATE_MUTATION) {
      const input = (variables?.input ?? {}) as {
        name: string;
        query: string;
        resourceType: string;
      };
      mutations.push(input);
      const userErrors = opts.failOnName?.[input.name] ?? [];
      if (userErrors.length > 0) {
        return {
          savedSearchCreate: {
            savedSearch: null,
            userErrors,
          },
        } as T;
      }
      const created: ExistingSavedSearch = {
        id: `gid://shopify/SavedSearch/${nextId++}`,
        name: input.name,
        query: input.query,
      };
      savedSearches.push(created);
      return {
        savedSearchCreate: {
          savedSearch: created,
          userErrors: [],
        },
      } as T;
    }

    throw new Error(`Unexpected GraphQL operation:\n${query}`);
  };

  return { fetch, calls, mutations, products, savedSearches };
}

let passed = 0;
async function test(name: string, fn: () => Promise<void> | void) {
  await fn();
  passed++;
  console.log(`  ok  ${name}`);
}

(async () => {
  await test('all GraphQL documents validate against the 2026-01 schema slice', () => {
    validateGraphQL(PRODUCTS_TAGS_QUERY, { cursor: null });
    validateGraphQL(PRODUCT_SAVED_SEARCHES_QUERY, { cursor: null });
    validateGraphQL(SAVED_SEARCH_CREATE_MUTATION, {
      input: {
        name: 'Tie-dye Hoodie 3xl',
        query: "tag:'garment:hoodie' AND tag:'size:3xl'",
        resourceType: 'PRODUCT',
      },
    });
  });

  await test('buildViewName & buildViewQuery table test (including family prefix map)', () => {
    const familyOverrides = { belt: 'Leather', wallet: 'Leather' };
    const cases: {
      garment: string;
      size?: string;
      overrides?: Record<string, string>;
      expectedName: string;
      expectedQuery: string;
    }[] = [
      {
        garment: 'hoodie',
        expectedName: 'Tie-dye Hoodie',
        expectedQuery: "tag:'garment:hoodie'",
      },
      {
        garment: 'hoodie',
        size: '3xl',
        expectedName: 'Tie-dye Hoodie 3xl',
        expectedQuery: "tag:'garment:hoodie' AND tag:'size:3xl'",
      },
      {
        garment: 'tee',
        size: 'l',
        expectedName: 'Tie-dye Tee l',
        expectedQuery: "tag:'garment:tee' AND tag:'size:l'",
      },
      {
        garment: 'long-sleeve-crop-top',
        expectedName: 'Tie-dye Long Sleeve Crop Top',
        expectedQuery: "tag:'garment:long-sleeve-crop-top'",
      },
      {
        garment: 'long-sleeve-crop-top',
        size: 'M',
        expectedName: 'Tie-dye Long Sleeve Crop Top m',
        expectedQuery: "tag:'garment:long-sleeve-crop-top' AND tag:'size:m'",
      },
      {
        garment: 'onesie',
        size: '0-3m',
        expectedName: 'Tie-dye Onesie 0-3m',
        expectedQuery: "tag:'garment:onesie' AND tag:'size:0-3m'",
      },
      {
        garment: 'rayon-dress',
        size: 'xl',
        expectedName: 'Tie-dye Rayon Dress xl',
        expectedQuery: "tag:'garment:rayon-dress' AND tag:'size:xl'",
      },
      {
        garment: 'wallet',
        overrides: familyOverrides,
        expectedName: 'Leather Wallet',
        expectedQuery: "tag:'garment:wallet'",
      },
      {
        garment: 'belt',
        size: '34',
        overrides: familyOverrides,
        expectedName: 'Leather Belt 34',
        expectedQuery: "tag:'garment:belt' AND tag:'size:34'",
      },
    ];

    for (const c of cases) {
      assert.equal(
        buildViewName(c.garment, c.size, c.overrides),
        c.expectedName,
        `name for ${c.garment} / ${c.size ?? '(none)'}`
      );
      assert.equal(
        buildViewQuery(c.garment, c.size),
        c.expectedQuery,
        `query for ${c.garment} / ${c.size ?? '(none)'}`
      );
    }
  });

  await test('builds garment and garment+size views only for pairs that have products', () => {
    const products: ProductTagNode[] = [
      { id: 'p1', tags: ['garment:hoodie', 'size:3xl', 'color:blue'] },
      { id: 'p2', tags: ['garment:tee', 'size:l', 'design:spiral'] },
      { id: 'p3', tags: ['garment:tee', 'size:s'] },
      { id: 'p4', tags: ['garment:tapestry', 'color:rainbow'] }, // no size tag
      { id: 'p5', tags: ['size:2xl', 'color:black'] }, // no garment tag
    ];

    const views = deriveDesiredViews(products);
    assert.deepEqual(
      views.map(v => [v.name, v.query]),
      [
        ['Tie-dye Hoodie', "tag:'garment:hoodie'"],
        ['Tie-dye Hoodie 3xl', "tag:'garment:hoodie' AND tag:'size:3xl'"],
        ['Tie-dye Tapestry', "tag:'garment:tapestry'"],
        ['Tie-dye Tee', "tag:'garment:tee'"],
        ['Tie-dye Tee s', "tag:'garment:tee' AND tag:'size:s'"],
        ['Tie-dye Tee l', "tag:'garment:tee' AND tag:'size:l'"],
      ]
    );
    // Cross-product pairs without actual products must NOT appear.
    assert.equal(
      views.some(v => v.name === 'Tie-dye Hoodie l' || v.name === 'Tie-dye Tee 3xl'),
      false
    );
  });

  await test('kids sizes get their own views, sorted baby → toddler → youth → adult', () => {
    const products: ProductTagNode[] = [
      { id: 'a1', tags: ['garment:tee', 'size:s'] },
      { id: 'y1', tags: ['garment:tee', 'size:youth-s'] },
      { id: 'y2', tags: ['garment:tee', 'size:youth-xl'] },
      { id: 't5', tags: ['garment:tee', 'size:5t'] },
      { id: 't2', tags: ['garment:tee', 'size:2t'] },
      { id: 't4', tags: ['garment:tee', 'size:4t'] },
      { id: 'a2', tags: ['garment:tee', 'size:3xl'] },
      { id: 'd1', tags: ['garment:dress', 'size:youth-m'] },
      { id: 'd2', tags: ['garment:dress', 'size:m'] },
    ];
    const views = deriveDesiredViews(products);
    assert.deepEqual(
      views.filter(v => v.garment === 'tee' && v.size).map(v => v.size),
      ['2t', '4t', '5t', 'youth-s', 'youth-xl', 's', '3xl']
    );
    assert.deepEqual(
      views.filter(v => v.garment === 'dress').map(v => [v.name, v.query]),
      [
        ['Tie-dye Dress', "tag:'garment:dress'"],
        ['Tie-dye Dress youth-m', "tag:'garment:dress' AND tag:'size:youth-m'"],
        ['Tie-dye Dress m', "tag:'garment:dress' AND tag:'size:m'"],
      ]
    );
    // Adult S and youth S are separate views with separate queries.
    const s = views.find(v => v.size === 's')!;
    const ys = views.find(v => v.size === 'youth-s')!;
    assert.notEqual(normalizeQuery(s.query), normalizeQuery(ys.query));
  });

  await test('skips views existing by name or by normalized query under a different name', () => {
    const products: ProductTagNode[] = [
      { id: 'p1', tags: ['garment:hoodie', 'size:3xl'] },
      { id: 'p2', tags: ['garment:tee', 'size:l'] },
    ];
    const existing: ExistingSavedSearch[] = [
      {
        id: 'gid://shopify/SavedSearch/1',
        name: '  tie-dye   hoodie ',
        query: "tag:'garment:hoodie' status:active",
      },
      {
        id: 'gid://shopify/SavedSearch/2',
        name: 'Ashley 3XL Hoodies',
        query: '  TAG:"Garment:Hoodie"   and   tag:\'size:3xl\' ',
      },
      {
        id: 'gid://shopify/SavedSearch/3',
        name: 'Hand-made All Tees',
        query: "tag:'garment:tee'",
      },
    ];

    const plan = planSavedViews(products, existing);
    assert.deepEqual(
      plan.kept.map(k => [k.desired.name, k.matchedBy, k.existing.name]),
      [
        ['Tie-dye Hoodie', 'name', '  tie-dye   hoodie '],
        ['Tie-dye Hoodie 3xl', 'query', 'Ashley 3XL Hoodies'],
        ['Tie-dye Tee', 'query', 'Hand-made All Tees'],
      ]
    );
    assert.deepEqual(
      plan.toCreate.map(v => v.name),
      ['Tie-dye Tee l']
    );
  });

  await test('create-only source grep: lib and script never mention update/delete mutations', () => {
    const forbidden = new RegExp(`savedSearch(${'Update'}|${'Delete'})`, 'i');
    const sourceFiles = [
      path.join(__dirname, '../lib/admin-saved-views.ts'),
      path.join(__dirname, '../scripts/admin-saved-views.ts'),
    ];
    for (const file of sourceFiles) {
      const content = readFileSync(file, 'utf8');
      assert.equal(
        forbidden.test(content),
        false,
        `${path.basename(file)} must not contain forbidden savedSearch update/delete mutation names`
      );
    }
  });

  await test('new garment tag (garment:rayon-dress) gets views on next run without duplicates', async () => {
    const store = createFakeStore({
      products: [{ id: 'p1', tags: ['garment:tee', 'size:l'] }],
    });

    const first = await syncSavedViews(store.fetch, {
      apply: true,
      storeDomain: 'wildenflower-test.myshopify.com',
      confirmStore: 'wildenflower-test.myshopify.com',
    });
    assert.equal(first.created.length, 2);
    assert.equal(first.failed.length, 0);

    // Add a new garment line and re-run.
    store.products.push({ id: 'p2', tags: ['garment:rayon-dress', 'size:m'] });
    const second = await syncSavedViews(store.fetch, {
      apply: true,
      storeDomain: 'wildenflower-test.myshopify.com',
      confirmStore: 'wildenflower-test.myshopify.com',
    });
    assert.deepEqual(
      second.plan.kept.map(k => k.desired.name),
      ['Tie-dye Tee', 'Tie-dye Tee l']
    );
    assert.deepEqual(
      second.created.map(c => c.desired.name),
      ['Tie-dye Rayon Dress', 'Tie-dye Rayon Dress m']
    );

    // Third run with no changes creates nothing.
    const third = await syncSavedViews(store.fetch, {
      apply: true,
      storeDomain: 'wildenflower-test.myshopify.com',
      confirmStore: 'wildenflower-test.myshopify.com',
    });
    assert.equal(third.created.length, 0);
    assert.equal(third.plan.kept.length, 4);
    assert.equal(store.mutations.length, 4);
    assert.ok(store.mutations.every(m => m.resourceType === 'PRODUCT'));
  });

  await test('dry run sends zero mutations; --apply without matching --confirm-store refuses', async () => {
    const store = createFakeStore({
      products: [{ id: 'p1', tags: ['garment:hoodie', 'size:3xl'] }],
    });
    const env = { SHOPIFY_STORE_DOMAIN: 'wildenflower-test.myshopify.com' };

    // Dry run (default)
    const dryOut: string[] = [];
    const dryCode = await runSavedViewsCli([], env, store.fetch, (s = '') => dryOut.push(s));
    assert.equal(dryCode, 0);
    assert.equal(store.mutations.length, 0);
    assert.match(dryOut.join('\n'), /DRY RUN/);
    assert.match(dryOut.join('\n'), /Tie-dye Hoodie 3xl/);
    assert.match(dryOut.join('\n'), /Dry run — nothing written/);

    // --apply without --confirm-store -> refuses before making any API call
    const beforeCalls = store.calls.length;
    await assert.rejects(
      runSavedViewsCli(['--apply'], env, store.fetch, () => {}),
      /--apply needs --confirm-store wildenflower-test\.myshopify\.com/
    );
    assert.equal(store.calls.length, beforeCalls);

    // --apply with wrong --confirm-store -> refuses
    await assert.rejects(
      runSavedViewsCli(['--apply', '--confirm-store', 'other.myshopify.com'], env, store.fetch, () => {}),
      /--apply needs --confirm-store wildenflower-test\.myshopify\.com/
    );
    assert.equal(store.calls.length, beforeCalls);

    // --apply with empty SHOPIFY_STORE_DOMAIN -> refuses
    await assert.rejects(
      runSavedViewsCli(
        ['--apply', '--confirm-store', ''],
        { SHOPIFY_STORE_DOMAIN: '' },
        store.fetch,
        () => {}
      ),
      /SHOPIFY_STORE_DOMAIN environment variable is required/
    );
    assert.equal(store.calls.length, beforeCalls);

    // --apply with matching --confirm-store -> writes
    const applyOut: string[] = [];
    const applyCode = await runSavedViewsCli(
      ['--apply', '--confirm-store', 'wildenflower-test.myshopify.com'],
      env,
      store.fetch,
      (s = '') => applyOut.push(s)
    );
    assert.equal(applyCode, 0);
    assert.equal(store.mutations.length, 2);
    assert.match(applyOut.join('\n'), /✓ created Tie-dye Hoodie 3xl/);
  });

  await test('paginates both products and productSavedSearches across multiple pages', async () => {
    const store = createFakeStore({
      pageSize: 2,
      products: [
        { id: 'p1', tags: ['garment:hoodie', 'size:m'] },
        { id: 'p2', tags: ['garment:hoodie', 'size:l'] },
        { id: 'p3', tags: ['garment:tee', 'size:s'] },
        { id: 'p4', tags: ['garment:tee', 'size:xl'] },
        { id: 'p5', tags: ['garment:onesie', 'size:12m'] },
      ],
      savedSearches: [
        { id: 's1', name: 'Tie-dye Hoodie', query: "tag:'garment:hoodie'" },
        { id: 's2', name: 'Tie-dye Hoodie m', query: "tag:'garment:hoodie' AND tag:'size:m'" },
        { id: 's3', name: 'Custom Tees', query: "tag:'garment:tee'" },
      ],
    });

    const res = await syncSavedViews(store.fetch, {
      apply: false,
      storeDomain: 'wildenflower-test.myshopify.com',
    });

    const productCalls = store.calls.filter(c => c.query === PRODUCTS_TAGS_QUERY);
    const searchCalls = store.calls.filter(c => c.query === PRODUCT_SAVED_SEARCHES_QUERY);
    assert.equal(productCalls.length, 3, '5 products at pageSize 2 takes 3 pages');
    assert.deepEqual(
      productCalls.map(c => c.variables?.cursor),
      [null, 'p:2', 'p:4']
    );
    assert.equal(searchCalls.length, 2, '3 saved searches at pageSize 2 takes 2 pages');
    assert.deepEqual(
      searchCalls.map(c => c.variables?.cursor),
      [null, 's:2']
    );

    assert.equal(res.plan.productCount, 5);
    assert.equal(res.plan.existingCount, 3);
    assert.equal(res.plan.kept.length, 3);
    assert.deepEqual(
      res.plan.toCreate.map(v => v.name),
      ['Tie-dye Hoodie l', 'Tie-dye Onesie', 'Tie-dye Onesie 12m', 'Tie-dye Tee s', 'Tie-dye Tee xl']
    );
    assert.equal(store.mutations.length, 0);
  });

  await test('savedSearchCreate userErrors are reported and cause non-zero CLI exit', async () => {
    const store = createFakeStore({
      products: [{ id: 'p1', tags: ['garment:hoodie', 'size:3xl'] }],
      failOnName: {
        'Tie-dye Hoodie 3xl': [{ field: ['input', 'query'], message: 'Invalid search query' }],
      },
    });

    const lines: string[] = [];
    const code = await runSavedViewsCli(
      ['--apply', '--confirm-store', 'wildenflower-test.myshopify.com'],
      { SHOPIFY_STORE_DOMAIN: 'wildenflower-test.myshopify.com' },
      store.fetch,
      (s = '') => lines.push(s)
    );

    assert.equal(code, 1);
    const output = lines.join('\n');
    assert.match(output, /✓ created Tie-dye Hoodie/);
    assert.match(output, /✖ failed\s+Tie-dye Hoodie 3xl:.*input\.query: Invalid search query/);
    assert.match(output, /1 created · 1 failed/);
  });

  console.log(`admin-saved-views: ${passed} passed`);
})().catch(e => {
  console.error(e);
  process.exit(1);
});
