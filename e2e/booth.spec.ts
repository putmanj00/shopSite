import { test, expect } from './support/test';
import { hasUpcomingEvents } from '../lib/events';

test.describe('Booth route', { tag: '@smoke' }, () => {
  test('booth page renders with a page-level h1', async ({ page }) => {
    await page.goto('/booth');
    await expect(
      page.getByRole('heading', { name: /Markets and events/i, level: 1 })
    ).toBeVisible();
  });

  // The market ribbon only renders while an upcoming market is on file
  // (components/market-ribbon.tsx), so the stable route in is the homepage
  // Field Log section.
  test('homepage markets section links to the booth route', async ({ page }) => {
    await page.goto('/');
    const boothLink = page.getByRole('link', { name: 'Booth details and past markets' });
    await expect(boothLink).toBeVisible();
    await boothLink.click();
    await expect(page).toHaveURL(/\/booth$/);
    await expect(
      page.getByRole('heading', { name: /Markets and events/i, level: 1 })
    ).toBeVisible();
  });

  test('mobile bottom-nav third slot shows Booth when events are upcoming, otherwise Saved', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    // The shared fixture pre-dismisses the cookie banner, which would
    // otherwise overlap the bottom nav (e2e/support/test.ts).
    const nav = page.locator('nav[aria-label="Mobile navigation"]');
    if (hasUpcomingEvents()) {
      await nav.getByRole('link', { name: 'Booth' }).click();
      await expect(page).toHaveURL(/\/booth$/);
    } else {
      await expect(nav.getByRole('link', { name: 'Booth' })).toHaveCount(0);
      await nav.getByRole('link', { name: 'Saved' }).click();
      await expect(page).toHaveURL(/\/wishlist$/);
    }
  });
});
