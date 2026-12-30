# Shopify Admin saved views (`admin:saved-views`)

Creates missing Shopify Admin product saved searches from product `garment:*` and `size:*` tags so Wildenflower's catalog can be filtered by garment type and garment + size in Shopify Admin.

## What it does

1. Paginates every product in the store (`products(first: 250, after: $cursor)` — including `DRAFT` products) and reads `tags`.
2. Keeps `garment:<x>` and `size:<y>` tags (case-insensitive) and computes:
   - one garment-only view for every garment present on at least one product: `tag:'garment:hoodie'`
   - one garment+size view for every `(garment, size)` pair present together on at least one product: `tag:'garment:hoodie' AND tag:'size:3xl'`
3. Paginates existing product saved searches via `productSavedSearches(first: 250, after: $cursor)`.
4. Skips any desired view that already exists by **name** OR by **normalized query** (trimmed, collapsed whitespace, lower-cased, double/single quotes normalized), so hand-made views under custom names are preserved without duplicates.
5. With `--apply --confirm-store <domain>`, creates only the missing views using `savedSearchCreate` (`resourceType: PRODUCT`).

**Create-only safety:** This tool never updates or deletes existing saved searches (enforced by a source test in `scripts/admin-saved-views.test.ts`).

## Naming rules

Handled by `buildViewName(garment, size)` in `lib/admin-saved-views.ts`:

| Garment tag | Size tag | View name | Query |
| --- | --- | --- | --- |
| `garment:hoodie` | — | `Tie-dye Hoodie` | `tag:'garment:hoodie'` |
| `garment:hoodie` | `size:3xl` | `Tie-dye Hoodie 3xl` | `tag:'garment:hoodie' AND tag:'size:3xl'` |
| `garment:tee` | `size:l` | `Tie-dye Tee l` | `tag:'garment:tee' AND tag:'size:l'` |
| `garment:long-sleeve-crop-top` | `size:m` | `Tie-dye Long Sleeve Crop Top m` | `tag:'garment:long-sleeve-crop-top' AND tag:'size:m'` |

- Garment slugs are title-cased with hyphens converted to spaces.
- Sizes remain lower-case as stored in the tag.
- Non-tie-dye product families can be mapped by adding one entry to `GARMENT_FAMILY_PREFIX` in `lib/admin-saved-views.ts` (e.g., `belt: 'Leather'`).

## Usage

Dry run (default — read-only, sends zero mutations):

```sh
set -a; . ~/.config/wildenflower-admin.env; set +a
npm run admin:saved-views
```

Apply (writes missing views; requires `--confirm-store` matching `SHOPIFY_STORE_DOMAIN`):

```sh
npm run admin:saved-views -- --apply --confirm-store <store>.myshopify.com
```

### Automatic `catalog:sync` hook

After a **successful** `npm run catalog:sync -- --apply --confirm-store <store>`, `catalog:sync` automatically runs the saved-views step using the same `--confirm-store` guard:

- Pass `--no-saved-views` to opt out on a run.
- Dry-run `catalog:sync` skips saved views (printing a note to preview with `npm run admin:saved-views`) so single-item CSV diffs stay fast.
- If `catalog:sync` has product failures, saved views are skipped.
- If the saved-views step fails (network error or `userErrors`), all `catalog:sync` results remain visible above it, the saved-views failure is reported, and the process exits non-zero (`1`).

## Research: Products list vs. Inventory page (`Products > Inventory`)

### Do `savedSearchCreate` views show on **Products > Inventory** or only on **Products**?

- **`Products` list page only.** `savedSearchCreate` with `resourceType: PRODUCT` creates a `SavedSearch` object exposed by `productSavedSearches`, which targets the **Products** index table.
- **Not on `Products > Inventory`.** The Inventory page displays variant-level quantities across locations and manages its own Admin UI custom views separately from `productSavedSearches`.

### Which `resourceType` (`SearchResultType`) values exist?

In the Shopify Admin GraphQL API (`2026-01`, matching `lib/shopify-admin.ts`), `SavedSearchCreateInput.resourceType` takes the `SearchResultType` enum:

- `ARTICLE`
- `BALANCE_TRANSACTION`
- `BLOG`
- `COLLECTION`
- `CUSTOMER` (legacy; customer saved searches were superseded by Customer Segments)
- `DISCOUNT_REDEEM_CODE`
- `DRAFT_ORDER`
- `FILE`
- `INVENTORY_TRANSFER` (stock transfers between locations — **not** the `Products > Inventory` table)
- `ORDER`
- `PAGE`
- `PRICE_RULE`
- `PRODUCT`
- `URL_REDIRECT`

There is **no** `INVENTORY`, `INVENTORY_ITEM`, or `PRODUCT_VARIANT` saved-search resource type for `savedSearchCreate`.

### Is there any API to create Inventory-page saved views?

- **No.** There is no public Shopify Admin GraphQL or REST API mutation to create saved views on **Products > Inventory** (and no `inventorySavedSearches` query).
- Merchants can create and save custom views on **Products > Inventory** manually in the Shopify Admin UI (filtering by tags, quantities, or locations and saving the view).
- For programmatic inventory filtering via API, Shopify provides `inventoryItems(query: ...)` and `inventoryLevels` queries directly rather than UI saved views.

### Sources & UNCONFIRMED items

All web documentation below was inspected via **web search summaries/snippets only** (no direct page fetch or live store introspection was available during implementation):

- `savedSearchCreate` mutation (search snippets): `https://shopify.dev/docs/api/admin-graphql/2026-01/mutations/savedSearchCreate` (and `latest/mutations/savedSearchCreate`)
- `SavedSearch` object (search snippets): `https://shopify.dev/docs/api/admin-graphql/latest/objects/SavedSearch`
- `productSavedSearches` query (search snippets): `https://shopify.dev/docs/api/admin-graphql/2026-01/queries/productSavedSearches` (and `latest/queries/productSavedSearches`)
- `SearchResultType` enum (search snippets): `https://shopify.dev/docs/api/admin-graphql/2026-01/enums/SearchResultType` (and `latest/enums/SearchResultType`)
- `products` / `inventoryItems` queries (search snippets): `https://shopify.dev/docs/api/admin-graphql/latest/queries/products`, `https://shopify.dev/docs/api/admin-graphql/latest/queries/inventoryItems`
- Shopify search query syntax (search snippets): `https://shopify.dev/docs/api/usage/search-syntax`
- Shopify Help Center — Inventory filtering / saved views (search snippets): `help.shopify.com` (Inventory page custom views)

**UNCONFIRMED (verify on first live dry-run / `--apply` with James's OK):**
1. **UNCONFIRMED (Admin UI rendering):** Shopify has been transitioning parts of Admin index views from legacy `saved_search_id` to `savedViewId`. Confirm in the live Shopify Admin UI after the first `--apply` that views created via `savedSearchCreate(resourceType: PRODUCT)` appear as tabs on **Products** as expected (and confirm they do not appear on **Products > Inventory**).
2. **UNCONFIRMED (live `2026-01` schema & query validator):** Because live introspection was not run and `scripts/fixtures/shopify-admin.graphql` only includes `catalog:sync` operations, confirm on the first live dry-run / `--apply` that the store's `2026-01` endpoint accepts `productSavedSearches` and `savedSearchCreate` with single-quoted colon tags (`tag:'garment:hoodie' AND tag:'size:3xl'`) without `userErrors`.
