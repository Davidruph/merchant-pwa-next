import { test, expect, type Page } from '@playwright/test';
import { ANALYTICS_CONSENT_KEY, ANALYTICS_CONSENT_MAX_AGE } from '../../src/lib/legal';
const base = 'http://127.0.0.1:3211';
const banner = (page: Page) => page.getByRole('heading', { name: 'Your privacy, your choice' });
const analyticsScript = (page: Page) => page.locator('script[src*="/_vercel/insights/script.js"]');
const savedChoice = (page: Page) => page.evaluate(key => JSON.parse(localStorage.getItem(key) || 'null'), ANALYTICS_CONSENT_KEY);

// Exercise the real SDK's loading/queue and beforeSend integration without sending
// test traffic to Vercel. Capture the event filter installed by PrivacyControls.
async function mockAnalytics(page: Page) {
  await page.route('**/_vercel/insights/script.js', route => route.fulfill({
    contentType: 'application/javascript', body: `
      window.__analyticsEvents = [];
      window.va = function(command, payload) {
        if (command === 'beforeSend') window.__analyticsFilter = payload;
        if (command === 'pageview') {
          const event = { type: 'pageview', url: new URL(payload.path, location.origin).href };
          const result = window.__analyticsFilter ? window.__analyticsFilter(event) : null;
          if (result) window.__analyticsEvents.push(result);
        }
      };
      (window.vaq || []).forEach(args => window.va(...args));
      window.vaq = [];
    `,
  }));
}
async function choose(page: Page, allowed: boolean) {
  await Promise.all([
    page.waitForEvent('load'),
    page.getByRole('button', { name: allowed ? 'Allow optional analytics' : 'Essential only', exact: true }).click(),
  ]);
  await expect(banner(page)).toHaveCount(0);
}
async function filterEvent(page: Page, url: string, type = 'pageview') {
  return page.evaluate(({ url, type }) => {
    const analytics = window as unknown as { __analyticsFilter: (event: { type: string; url: string }) => unknown };
    return analytics.__analyticsFilter({ type, url });
  }, { url, type });
}

test('essential-only is saved with a timestamp and survives reloads and new tabs without analytics', async ({ page, context }) => {
  let scriptRequests = 0;
  page.on('request', request => { if (request.url().includes('/_vercel/insights/')) scriptRequests++; });
  await page.goto(base);
  await expect(banner(page)).toBeVisible();
  await expect(analyticsScript(page)).toHaveCount(0);
  expect(await savedChoice(page)).toBeNull();
  const before = Date.now();
  await choose(page, false);
  const choice = await savedChoice(page);
  expect(choice).toMatchObject({ version: 1, allowed: false });
  expect(choice.savedAt).toBeGreaterThanOrEqual(before);
  expect(choice.savedAt).toBeLessThanOrEqual(Date.now());
  await page.reload();
  await expect(banner(page)).toHaveCount(0);
  await expect(analyticsScript(page)).toHaveCount(0);
  const second = await context.newPage();
  await second.goto(base + '/privacy');
  await expect(banner(second)).toHaveCount(0);
  expect(await savedChoice(second)).toEqual(choice);
  expect(scriptRequests).toBe(0);
});

test('analytics starts only after opt-in, persists and can be withdrawn', async ({ page }) => {
  await mockAnalytics(page);
  await page.goto(base + '/?email=private@example.com#secret');
  await expect(analyticsScript(page)).toHaveCount(0);
  await choose(page, true);
  await expect(analyticsScript(page)).toHaveCount(1);
  await expect.poll(() => page.evaluate(() => typeof (window as unknown as { __analyticsFilter?: unknown }).__analyticsFilter)).toBe('function');
  expect((await savedChoice(page)).allowed).toBe(true);
  expect(await filterEvent(page, base + '/?email=private@example.com#secret')).toEqual({ type: 'pageview', url: base + '/' });
  expect(await filterEvent(page, base + '/orders/private-id')).toBeNull();
  expect(await filterEvent(page, base + '/', 'event')).toBeNull();
  await page.reload();
  await expect(banner(page)).toHaveCount(0);
  await expect(analyticsScript(page)).toHaveCount(1);
  await page.getByRole('button', { name: 'Privacy choices', exact: true }).click();
  await expect(banner(page)).toBeVisible();
  await choose(page, false);
  await expect(analyticsScript(page)).toHaveCount(0);
  expect((await savedChoice(page)).allowed).toBe(false);
  await page.reload();
  await expect(analyticsScript(page)).toHaveCount(0);
});

test('withdrawal in another tab blocks events in a tab with analytics already loaded', async ({ page, context }) => {
  await mockAnalytics(page);
  await page.goto(base);
  await choose(page, true);
  await expect.poll(() => page.evaluate(() => typeof (window as unknown as { __analyticsFilter?: unknown }).__analyticsFilter)).toBe('function');
  const second = await context.newPage();
  await mockAnalytics(second);
  await second.goto(base + '/privacy');
  await second.getByRole('button', { name: 'Privacy choices', exact: true }).first().click();
  await choose(second, false);
  expect((await savedChoice(page)).allowed).toBe(false);
  expect(await filterEvent(page, base + '/')).toBeNull();
});

test('invalid or expired consent asks again and never loads analytics', async ({ page }) => {
  await page.goto(base);
  for (const value of ['{invalid', JSON.stringify({ version: 1, allowed: true, savedAt: Date.now() - ANALYTICS_CONSENT_MAX_AGE - 1000 }), JSON.stringify({ version: 2, allowed: true, savedAt: Date.now() })]) {
    await page.evaluate(({ key, value }) => localStorage.setItem(key, value), { key: ANALYTICS_CONSENT_KEY, value });
    await page.reload();
    await expect(banner(page)).toBeVisible();
    await expect(analyticsScript(page)).toHaveCount(0);
  }
});

test('storage failures keep analytics off and tell the visitor the choice was not saved', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => { throw new DOMException('Storage blocked', 'QuotaExceededError'); };
  });
  await page.goto(base);
  await page.getByRole('button', { name: 'Allow optional analytics', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Your privacy, your choice' }).getByRole('alert')).toContainText('Your browser could not save this choice');
  await expect(banner(page)).toBeVisible();
  await expect(analyticsScript(page)).toHaveCount(0);
  expect(await savedChoice(page)).toBeNull();
});

test('private pages never load analytics even with stored opt-in', async ({ page }) => {
  await page.addInitScript(({ key }) => localStorage.setItem(key, JSON.stringify({ version: 1, allowed: true, savedAt: Date.now() })), { key: ANALYTICS_CONSENT_KEY });
  await page.goto(base + '/login');
  await expect(analyticsScript(page)).toHaveCount(0);
  await expect(banner(page)).toHaveCount(0);
});

test('failed withdrawal does not leave an old opt-in stored for the next reload', async ({ page }) => {
  await mockAnalytics(page);
  await page.goto(base);
  await choose(page, true);
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('Storage full', 'QuotaExceededError'); }; });
  await page.getByRole('button', { name: 'Privacy choices', exact: true }).click();
  await page.getByRole('button', { name: 'Essential only', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Your privacy, your choice' }).getByRole('alert')).toContainText('Your browser could not save this choice');
  expect(await savedChoice(page)).toBeNull();
  await page.reload();
  await expect(banner(page)).toBeVisible();
  await expect(analyticsScript(page)).toHaveCount(0);
});


test('a browser that silently discards storage writes cannot enable analytics', async ({ page }) => {
  await page.addInitScript(() => { Storage.prototype.setItem = () => {}; });
  await page.goto(base);
  await page.getByRole('button', { name: 'Allow optional analytics', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Your privacy, your choice' }).getByRole('alert')).toContainText('Your browser could not save this choice');
  await expect(analyticsScript(page)).toHaveCount(0);
  expect(await savedChoice(page)).toBeNull();
});
