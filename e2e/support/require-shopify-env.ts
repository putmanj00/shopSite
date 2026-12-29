import { existsSync } from 'node:fs';
import path from 'node:path';
import { storeVercelBypassCookie } from './vercel-bypass';

// Mirrors the either-or pairs lib/shopify.ts resolves at request time, so the
// suite fails fast with one clear error instead of 7 per-test timeouts.
const REQUIRED_ENV_PAIRS: ReadonlyArray<readonly [string, string]> = [
  ['SHOPIFY_STORE_DOMAIN', 'NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN'],
  [
    'SHOPIFY_STOREFRONT_ACCESS_TOKEN',
    'NEXT_PUBLIC_SHOPIFY_STOREFRONT_ACCESS_TOKEN',
  ],
];

export default async function requireShopifyEnv(): Promise<void> {
  // Load first even for a deployed target: .env.local may carry the
  // E2E_TEST_PRODUCT_* overrides a BASE_URL smoke run needs.
  const envFile = path.resolve(__dirname, '../../.env.local');
  if (existsSync(envFile)) {
    process.loadEnvFile(envFile);
  }

  // A deployed target (BASE_URL) carries its own Shopify config.
  if (process.env.BASE_URL) {
    const secret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
    if (secret) await storeVercelBypassCookie(process.env.BASE_URL, secret);
    return;
  }

  const missing = REQUIRED_ENV_PAIRS.filter(
    ([primary, fallback]) => !process.env[primary] && !process.env[fallback],
  ).map(([primary]) => primary);

  if (missing.length > 0) {
    throw new Error(
      [
        `Shopify-backed E2E tests need storefront credentials; missing: ${missing.join(', ')}.`,
        'Copy .env.example to .env.local and fill the Shopify values,',
        'or export them in the shell before running Playwright.',
      ].join('\n'),
    );
  }
}
