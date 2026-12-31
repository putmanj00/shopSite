import type { Page } from 'playwright/test';
import { test, expect } from './support/test';
import { settle } from './support/settle';

// Favorite (heart) button and wishlist removal.
// Look: tapping the heart used to leave a square ring/box around it. The only
// state change allowed is the heart filling with the terracotta token, which
// holds a lighter mulberry since the 2026-12-26 palette change (DESIGN.md).
// Wishlist data lives in localStorage, so these specs never write to the store.

const TERRACOTTA = 'rgb(154, 61, 114)'; // --color-terracotta #9A3D72
const TRANSPARENT = 'rgba(0, 0, 0, 0)';

test.describe('Favorite button', { tag: '@smoke' }, () => {
  test('tapping fills the heart with no box around it', async ({ page }) => {
    await page.goto('/collections/all');
    const card = page.getByRole('list', { name: 'Products' }).getByRole('listitem').first();
    const title = (await card.getByRole('heading', { level: 3 }).innerText()).trim();
    await card.getByRole('button', { name: `Save ${title}` }).click();

    const saved = card.getByRole('button', { name: `Remove ${title} from wishlist` });
    await expect(saved).toBeVisible();

    // The pointer is still over the button, so this covers hover and focus too.
    await expect(saved).toHaveCSS('box-shadow', 'none');
    await expect(saved).toHaveCSS('background-color', TRANSPARENT);
    await expect(saved).toHaveCSS('border-top-width', '0px');
    await expect(saved).toHaveCSS('outline-style', 'none');
    await expect(saved.locator('svg')).toHaveCSS('fill', TERRACOTTA);

    const box = (await saved.boundingBox())!;
    expect(Math.round(box.width)).toBeGreaterThanOrEqual(44);
    expect(Math.round(box.height)).toBeGreaterThanOrEqual(44);
  });

  test('keyboard focus still shows a round focus ring', async ({ page }) => {
    await page.goto('/collections/all');
    const card = page.getByRole('list', { name: 'Products' }).getByRole('listitem').first();
    const title = (await card.getByRole('heading', { level: 3 }).innerText()).trim();
    const heart = card.getByRole('button', { name: `Save ${title}` });
    await heart.focus();
    await page.keyboard.press('Enter');
    const saved = card.getByRole('button', { name: `Remove ${title} from wishlist` });
    await expect(saved).toBeFocused();
    await expect(saved).toHaveCSS('outline-style', 'solid');
    const radius = await saved.evaluate((el) => parseFloat(getComputedStyle(el).borderTopLeftRadius));
    expect(radius).toBeGreaterThanOrEqual(22);
  });

  test('a favorite survives reload, shows on the wishlist, and can be removed', async ({ page }) => {
    await page.goto('/collections/all');
    const card = page.getByRole('list', { name: 'Products' }).getByRole('listitem').first();
    const title = (await card.getByRole('heading', { level: 3 }).innerText()).trim();
    await card.getByRole('button', { name: `Save ${title}` }).click();
    await settle(page);
    await page.reload();
    await expect(card.getByRole('button', { name: `Remove ${title} from wishlist` })).toBeVisible();

    await settle(page);
    await page.goto('/wishlist');
    await expect(page.getByRole('heading', { level: 3, name: title })).toBeVisible();
    await page.getByRole('button', { name: `Remove ${title} from wishlist` }).click();
    await expect(page.getByRole('heading', { name: 'Your wishlist is empty' })).toBeVisible();
  });
});

const money = { amount: '35.0', currencyCode: 'USD' };
const wishlistItem = (n: number) => ({
  id: `gid://shopify/Product/${n}`,
  handle: `sample-${n}`,
  title: `Sample piece ${n}`,
  description: '',
  descriptionHtml: '',
  availableForSale: true,
  priceRange: { minVariantPrice: money, maxVariantPrice: money },
  compareAtPriceRange: { minVariantPrice: money, maxVariantPrice: money },
  images: { edges: [] },
  variants: { edges: [] },
  tags: [],
  productType: '',
  vendor: '',
  createdAt: '',
  updatedAt: '',
});

type Item = ReturnType<typeof wishlistItem>;

/** Stands in for the Shopify account: shared by every page ("device") given it. */
class FakeAccount {
  ids: string[] = [];
  fail = false;
  constructor(readonly id = 'gid://shopify/Customer/1') {}

  async signIn(page: Page) {
    const catalog = new Map([1, 2, 3].map((n) => [wishlistItem(n).id, wishlistItem(n)] as [string, Item]));
    await page.route('**/api/auth/customer/me', (route) =>
      route.fulfill({
        json: {
          authenticated: true,
          customer: { id: this.id, firstName: 'Test', lastName: 'Shopper', email: 'test@example.com', displayName: 'Test' },
        },
      }),
    );
    await page.route('**/api/customer/orders**', (route) => route.fulfill({ json: { orders: [] } }));
    await page.route('**/api/customer/wishlist', async (route) => {
      if (this.fail) return route.fulfill({ status: 502, json: { error: 'down' } });
      if (route.request().method() === 'POST') {
        const { add = [], remove = [] } = route.request().postDataJSON() as Record<string, string[]>;
        this.ids = [...new Set([...this.ids, ...add])].filter((id) => !remove.includes(id));
        return route.fulfill({ json: { success: true } });
      }
      return route.fulfill({ json: { items: this.ids.map((id) => catalog.get(id)) } });
    });
  }
}

const id = (n: number) => wishlistItem(n).id;

/** Favorites saved in this browser while signed out (the pre-sync storage shape). */
async function seedBrowser(page: Page, ...numbers: number[]) {
  // Once per tab: a reload must keep what the test changed.
  await page.addInitScript((items) => {
    if (sessionStorage.getItem('wishlist-seeded')) return;
    sessionStorage.setItem('wishlist-seeded', '1');
    localStorage.setItem('shopsite-wishlist', JSON.stringify({ state: { items }, version: 0 }));
  }, numbers.map(wishlistItem));
}

async function openAccountWishlist(page: Page) {
  await page.goto('/account');
  await page.getByRole('button', { name: 'Wishlist' }).click();
}

// The seeded items are made up, so Next's link prefetch to them 404s.
const SAMPLE_LINKS = /\/products\/sample-\d/;

test.describe('Account wishlist on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, allowedConsoleErrors: [SAMPLE_LINKS] });

  test('each item has a visible Remove button that removes only that item', async ({ page }) => {
    const account = new FakeAccount();
    await account.signIn(page);
    await seedBrowser(page, 1, 2);
    await openAccountWishlist(page);
    await expect(page.getByText('2 items saved')).toBeVisible();

    const remove = page.getByRole('button', { name: 'Remove Sample piece 1 from wishlist' });
    await expect(remove).toBeVisible();
    // toBeVisible ignores opacity, which is how the old hover-only button hid.
    const opacity = await remove.evaluate((el) => {
      let o = 1;
      for (let n: Element | null = el; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity);
      return o;
    });
    expect(opacity).toBe(1);
    expect(await remove.evaluate((el) => el.closest('a'))).toBeNull();
    expect(Math.round((await remove.boundingBox())!.height)).toBeGreaterThanOrEqual(44);

    await remove.click();
    await expect(page).toHaveURL(/\/account/);
    await expect(page.getByText('Sample piece 1')).toHaveCount(0);
    await expect(page.getByText('Sample piece 2')).toBeVisible();
    await expect(page.getByText('1 item saved')).toBeVisible();
    await expect.poll(() => account.ids).toEqual([id(2)]);

    await settle(page);
    await page.reload();
    await page.getByRole('button', { name: 'Wishlist' }).click();
    await expect(page.getByText('1 item saved')).toBeVisible();
    await page.getByRole('button', { name: 'Remove Sample piece 2 from wishlist' }).click();
    await expect(page.getByText('Your wishlist is empty')).toBeVisible();
  });
});

test.describe('Favorites sync with the account', () => {
  test.use({ allowedConsoleErrors: [/\/products\/sample-\d|status of 502/] });

  test('signing in joins browser favorites with the account list', async ({ page }) => {
    const account = new FakeAccount();
    account.ids = [id(1)];
    await account.signIn(page);
    await seedBrowser(page, 2);
    await openAccountWishlist(page);
    await expect(page.getByText('2 items saved')).toBeVisible();
    expect(account.ids).toEqual([id(1), id(2)]);
  });

  test('a removal on one device reaches the other and does not come back', async ({ browser }) => {
    const account = new FakeAccount();
    account.ids = [id(1), id(2)];
    const [phone, laptop] = await Promise.all([browser.newPage(), browser.newPage()]);
    for (const device of [phone, laptop]) {
      await account.signIn(device);
      await openAccountWishlist(device);
      await expect(device.getByText('2 items saved')).toBeVisible();
      await settle(device);
    }

    await phone.getByRole('button', { name: 'Remove Sample piece 1 from wishlist' }).click();
    await expect.poll(() => account.ids).toEqual([id(2)]);

    await laptop.reload();
    await laptop.getByRole('button', { name: 'Wishlist' }).click();
    await expect(laptop.getByText('1 item saved')).toBeVisible();
    await expect(laptop.getByText('Sample piece 1')).toHaveCount(0);
    expect(account.ids).toEqual([id(2)]);
    await Promise.all([phone.close(), laptop.close()]);
  });

  test('a change made while the account is unreachable is kept and saved later', async ({ page }) => {
    const account = new FakeAccount();
    account.ids = [id(1), id(2)];
    await account.signIn(page);
    await openAccountWishlist(page);
    await expect(page.getByText('2 items saved')).toBeVisible();

    account.fail = true;
    await page.getByRole('button', { name: 'Remove Sample piece 1 from wishlist' }).click();
    await expect(page.getByText('1 item saved')).toBeVisible();
    await settle(page);
    expect(account.ids).toEqual([id(1), id(2)]);

    account.fail = false;
    await page.reload();
    await expect.poll(() => account.ids).toEqual([id(2)]);
    await page.getByRole('button', { name: 'Wishlist' }).click();
    await expect(page.getByText('1 item saved')).toBeVisible();
  });

  test('another customer on the same browser does not inherit favorites', async ({ page }) => {
    const first = new FakeAccount('gid://shopify/Customer/1');
    first.ids = [id(1)];
    await first.signIn(page);
    await openAccountWishlist(page);
    await expect(page.getByText('1 item saved')).toBeVisible();
    await settle(page);

    const second = new FakeAccount('gid://shopify/Customer/2');
    second.ids = [id(3)];
    await page.unrouteAll({ behavior: 'wait' });
    await second.signIn(page);
    await openAccountWishlist(page);
    await expect(page.getByText('Sample piece 3')).toBeVisible();
    await expect(page.getByText('Sample piece 1')).toHaveCount(0);
    expect(second.ids).toEqual([id(3)]);
  });

  test('signing out clears account favorites from the browser only', async ({ page }) => {
    const account = new FakeAccount();
    account.ids = [id(1)];
    await account.signIn(page);
    await page.route('**/api/auth/customer/logout', (route) =>
      route.fulfill({ contentType: 'text/html', body: '<h1>Signed out</h1>' }),
    );
    await openAccountWishlist(page);
    await expect(page.getByText('1 item saved')).toBeVisible();
    await settle(page);
    await page.getByRole('button', { name: /sign out/i }).click();
    await expect(page.getByRole('heading', { name: 'Signed out' })).toBeVisible();
    const left = await page.evaluate(() => JSON.parse(localStorage.getItem('shopsite-wishlist')!).state);
    expect(left).toEqual({ items: [], syncedFor: null, pending: {} });
    expect(account.ids).toEqual([id(1)]);
  });
});

test.describe('wishlist API when signed out', () => {
  for (const method of ['get', 'post'] as const) {
    test(`${method.toUpperCase()} /api/customer/wishlist → 401`, async ({ request }) => {
      const res = await request[method]('/api/customer/wishlist', method === 'post' ? { data: { add: [] } } : undefined);
      expect(res.status()).toBe(401);
    });
  }
});
