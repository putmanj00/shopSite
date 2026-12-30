/**
 * Shopify Admin saved views — create missing product saved searches from
 * `garment:*` and `size:*` tags.
 *
 *   set -a; . ~/.config/wildenflower-admin.env; set +a
 *   npm run admin:saved-views                                      # DRY RUN (default)
 *   npm run admin:saved-views -- --apply --confirm-store <store>.myshopify.com
 *
 * --apply writes; it needs --confirm-store equal to SHOPIFY_STORE_DOMAIN so a
 * stale env file cannot write to the wrong store. Create-only: existing saved
 * searches are never modified or removed.
 *
 * Exit: 0 ok · 1 one or more saved searches failed to create · 2 setup/guard error.
 */
import { adminApiFetch } from '../lib/shopify-admin';
import { runSavedViewsCli, type AdminFetch } from '../lib/admin-saved-views';

// lib/shopify-admin logs token/scope lines via console.log; keep stdout = report only.
console.log = (...args: unknown[]) => console.error(...args);

const out = (s = '') => process.stdout.write(s + '\n');

async function main() {
  const fetch: AdminFetch = adminApiFetch;
  const code = await runSavedViewsCli(process.argv.slice(2), process.env, fetch, out);
  if (code !== 0) process.exitCode = code;
}

main().catch(e => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 2;
});
