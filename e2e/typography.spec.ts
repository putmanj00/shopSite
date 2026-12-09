import type { Page } from 'playwright/test';
import { test, expect } from './support/test';

// Brand fonts (AGENTS.md): IM Fell English for display, Literata for body.
// Guards against the next/font CSS variables or Tailwind font tokens silently
// falling back to Georgia (font-serif/font-display did exactly that before #154).
const FELL = /IM[ _]Fell[ _]English/;
const LITERATA = /Literata/;

async function primaryFamily(page: Page, selector: string): Promise<string> {
  const el = page.locator(selector).first();
  await expect(el).toBeAttached();
  return el.evaluate((node) => getComputedStyle(node).fontFamily.split(',')[0]);
}

async function loadedFamilies(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family);
  });
}

test.describe('Typography tokens', { tag: '@smoke' }, () => {
  test('headings use IM Fell English and body uses Literata', async ({ page }) => {
    await page.goto('/');
    expect(await primaryFamily(page, 'h1')).toMatch(FELL);
    expect(await primaryFamily(page, '.font-heading')).toMatch(FELL);
    expect(await primaryFamily(page, 'main p')).toMatch(LITERATA);

    const loaded = await loadedFamilies(page);
    expect(loaded.some((f) => FELL.test(f))).toBe(true);
    expect(loaded.some((f) => LITERATA.test(f))).toBe(true);
  });

  test('font-serif utility resolves to Literata, not Georgia', async ({ page }) => {
    await page.goto('/legal/privacy-policy');
    expect(await primaryFamily(page, 'article.font-serif')).toMatch(LITERATA);
  });
});
