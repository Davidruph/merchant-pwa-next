import { test, expect } from '@playwright/test';
const row = (name: string, status: string, id: string) => ({ businessName: name, businessId: id, code: `ACCT_${id}`, accountEnding: '6789', status, active: true, checkedAt: '2026-09-24T12:00:00Z' });

test('verification checks every batch and distinguishes pending, verified and unknown merchants', async ({ page }) => {
  const cursors: unknown[] = [];
  await page.route('**/api/admin/subaccounts', async route => {
    const { cursor } = route.request().postDataJSON(); cursors.push(cursor);
    await route.fulfill({ json: cursor ? { mode: 'live', rows: [row('Verified Shop', 'verified', 'three')], nextCursor: null } : { mode: 'live', rows: [row('Pending Shop', 'pending', 'one'), row('Unknown Shop', 'unknown', 'two')], nextCursor: 'next' } });
  });
  await page.goto('/admin');
  await page.getByRole('link', { name: 'Pending verification' }).click();
  await page.getByRole('button', { name: 'Check verification status' }).click();
  await expect(page.getByRole('status')).toContainText('All 3 accounts checked.');
  expect(cursors).toEqual([null, 'next']);
  await expect(page.getByRole('heading', { name: 'Pending Shop' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Unknown Shop' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Verified Shop' })).toHaveCount(0);
  await page.getByLabel('Show verified accounts').check();
  await expect(page.getByRole('heading', { name: 'Verified Shop' })).toBeVisible();
  await page.getByLabel('Search merchant or subaccount code').fill('ACCT_one');
  await expect(page.getByRole('heading', { name: 'Pending Shop' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Unknown Shop' })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('a failed batch never appears as a completed verification scan', async ({ page }) => {
  await page.route('**/api/admin/subaccounts', route => route.fulfill({ status: 503, json: { error: 'Paystack checks are unavailable.' } }));
  await page.goto('/admin/subaccounts');
  await page.getByRole('button', { name: 'Check verification status' }).click();
  await expect(page.getByRole('alert')).toContainText('Paystack checks are unavailable.');
  await expect(page.getByRole('status')).toContainText('Check incomplete');
  await expect(page.getByText('No pending verification among the accounts checked.')).toHaveCount(0);
});

test('production verification routes require admin authentication and reject cross-origin requests', async ({ request }) => {
  const base = 'http://127.0.0.1:3211';
  const page = await request.get(`${base}/admin/subaccounts`, { maxRedirects: 0 });
  expect(page.status()).toBe(307);
  expect(page.headers().location).toContain('/login');
  const anonymous = await request.post(`${base}/api/admin/subaccounts`, { headers: { Origin: base }, data: { cursor: null }, maxRedirects: 0 });
  expect(anonymous.status()).toBe(307);
  expect(anonymous.headers().location).toContain('/login');
  const crossOrigin = await request.post(`${base}/api/admin/subaccounts`, { headers: { Origin: 'https://other.example' }, data: { cursor: null }, maxRedirects: 0 });
  expect(crossOrigin.status()).toBe(403);
});

test('production SEO serves public canonicals, crawler files and a social image', async ({ request }) => {
  const base = 'http://127.0.0.1:3211';
  const home = await request.get(base);
  expect(home.status()).toBe(200);
  const html = await home.text();
  expect(html.match(/<link rel="canonical" href="([^"]+)"/)?.[1].replace(/\/$/, '')).toBe('https://merchant-plum.vercel.app');
  expect(html).toContain('name="robots" content="index, follow"');
  expect(html).toContain('property="og:image"');
  expect(html).toContain('application/ld+json');
  for (const path of ['/terms', '/privacy']) expect(await (await request.get(base + path)).text()).toContain(`rel="canonical" href="https://merchant-plum.vercel.app${path}"`);
  const robots = await request.get(base + '/robots.txt');
  expect(robots.headers()['content-type']).toContain('text/plain');
  expect(await robots.text()).toContain('Sitemap: https://merchant-plum.vercel.app/sitemap.xml');
  const sitemap = await request.get(base + '/sitemap.xml');
  expect(sitemap.headers()['content-type']).toContain('xml');
  const xml = await sitemap.text();
  expect(xml).toContain('<loc>https://merchant-plum.vercel.app/</loc>');
  expect(xml).not.toMatch(/\/admin|\/o\/|\/dashboard|\/login/);
  expect(await (await request.get(base + '/login')).text()).toContain('name="robots" content="noindex, nofollow"');
  const image = await request.get(base + '/social-image');
  expect(image.status()).toBe(200);
  expect(image.headers()['content-type']).toContain('image/png');
});


test('an interrupted scan can resume without losing or duplicating checked accounts', async ({ page }) => {
  let failed = false;
  await page.route('**/api/admin/subaccounts', async route => {
    const { cursor } = route.request().postDataJSON();
    if (!cursor) return route.fulfill({ json: { mode: 'live', rows: [row('First Shop', 'pending', 'first')], nextCursor: 'next' } });
    if (!failed) { failed = true; return route.fulfill({ status: 429, json: { error: 'Wait a minute, then continue.' } }); }
    return route.fulfill({ json: { mode: 'live', rows: [row('Second Shop', 'pending', 'second')], nextCursor: null } });
  });
  await page.goto('/admin/subaccounts');
  await page.getByRole('button', { name: 'Check verification status' }).click();
  await expect(page.getByRole('status')).toContainText('Check incomplete: 1 accounts checked.');
  await page.getByRole('button', { name: 'Continue check' }).click();
  await expect(page.getByRole('status')).toContainText('All 2 accounts checked.');
  await expect(page.getByRole('heading', { name: 'First Shop' })).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'Second Shop' })).toHaveCount(1);
});
