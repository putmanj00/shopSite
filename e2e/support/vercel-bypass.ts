import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { request } from 'playwright/test';

// Vercel preview deployments sit behind Deployment Protection (302 to a
// login). With VERCEL_AUTOMATION_BYPASS_SECRET set (Vercel project →
// Settings → Deployment Protection → Protection Bypass for Automation), the
// global setup trades it for Vercel's bypass cookie and every test context
// starts with that cookie (playwright.config.ts → storageState).
//
// A cookie, not extraHTTPHeaders: an extra header goes to every origin,
// including cdn.shopify.com, and turns plain image/API requests into CORS
// preflights that the CDN rejects.
export const BYPASS_STATE = path.resolve(__dirname, '../../playwright/.auth/vercel-bypass.json');

export async function storeVercelBypassCookie(baseURL: string, secret: string): Promise<void> {
  mkdirSync(path.dirname(BYPASS_STATE), { recursive: true });
  const ctx = await request.newContext({ baseURL });
  const res = await ctx.get(
    `/?x-vercel-protection-bypass=${encodeURIComponent(secret)}&x-vercel-set-bypass-cookie=samesitenone`,
    { maxRedirects: 0 }
  );
  if (res.status() >= 400) {
    throw new Error(
      `Vercel bypass rejected (${res.status()}): check VERCEL_AUTOMATION_BYPASS_SECRET`
    );
  }
  await ctx.storageState({ path: BYPASS_STATE });
  await ctx.dispose();
}
