import { test, expect, type Page } from '@playwright/test';

const LIVE_HOSTS = ['api.frankfurter.dev', 'api.worldbank.org'];
const EXPLORER_HOSTS = [...LIVE_HOSTS, 'world.openfoodfacts.org', 'www.wikidata.org', 'query.wikidata.org', 'supabase.co'];

function trackHosts(page: Page) {
  const hosts = new Set<string>();
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (u.hostname !== 'localhost' && u.protocol.startsWith('http')) hosts.add(u.hostname);
  });
  return hosts;
}

test('search → dossier → labelled waterfall → simulator stays illustrative', async ({ page }) => {
  await page.goto('./');
  await page.waitForSelector('astro-island:not([ssr])');
  const input = page.getByTestId('search-input');
  await input.fill('tee');
  await expect(page.locator('#site-q-list')).toBeVisible();
  await input.press('Enter');
  await expect(page).toHaveURL(/objects\/cotton-tshirt\//);
  const wf = page.locator('#wf-main-title');
  await expect(wf).toContainText('goes');
  const rows = page.locator('figure.wf li.row');
  await expect(rows.first()).toBeVisible();
  expect(await rows.count()).toBeGreaterThanOrEqual(9);
  // every stage carries a text label
  const labels = page.locator('figure.wf li.row .lbl');
  expect(await labels.count()).toBeGreaterThanOrEqual(9);
  await expect(page.locator('figure.wf .lbl-illustrative').first()).toBeVisible();

  const range = page.getByTestId('sim-range');
  await range.scrollIntoViewIfNeeded();
  const before = await range.textContent();
  const slider = page.getByTestId('sim-change-commodity');
  await slider.fill('60');
  await expect(range).not.toHaveText(before ?? '');
  await expect(range).toContainText('to');
  await expect(page.getByTestId('sim-label')).toHaveText(/Illustrative scenario/);
});

test('compare two objects on one scale', async ({ page }) => {
  await page.goto('compare/');
  await page.waitForSelector('astro-island:not([ssr])');
  await page.getByTestId('compare-a').selectOption('smartphone');
  await page.getByTestId('compare-b').selectOption('cup-of-coffee');
  const table = page.getByTestId('compare-table');
  await expect(table).toContainText('Smartphone');
  await expect(table).toContainText('Cup of coffee');
  await expect(page).toHaveURL(/a=smartphone&b=cup-of-coffee/);
});

test('unknown product lands on a product group with an industry-average breakdown', async ({ page, context }) => {
  // block third-party lookups so the test is deterministic; the static path must still work
  await context.route(/openfoodfacts|wikidata|supabase|frankfurter|worldbank/, (r) => r.abort());
  await page.goto('explore/?q=bluetooth%20speaker');
  await expect(page.locator('#grp')).not.toHaveValue('', { timeout: 20000 });
  await expect(page.locator('#wf-x-title')).toBeVisible({ timeout: 20000 });
  await expect(page.locator('section.result')).toContainText('Industry average');
  await expect(page.locator('figure.wf .layer-industry').first()).toBeVisible();
});

test('nonsense query offers the picker and a request link', async ({ page, context }) => {
  await context.route(/openfoodfacts|wikidata|supabase|frankfurter|worldbank/, (r) => r.abort());
  await page.goto('explore/?q=qzxv%20wplk');
  await expect(page.getByRole('link', { name: 'Request this product' })).toBeVisible({ timeout: 20000 });
});

test('live FX falls back to the dated snapshot when the API is down', async ({ page, context }) => {
  await context.route(/frankfurter|worldbank/, (r) => r.abort());
  await page.goto('objects/chocolate-bar/');
  await expect(page.locator('.livebar .stamp').first()).toContainText('Snapshot');
  await expect(page.locator('.livebar .stamp').first()).toContainText('as of');
});

test('no third-party requests beyond the allowed live-data APIs', async ({ page }) => {
  const hosts = trackHosts(page);
  for (const p of ['./', 'objects/chocolate-bar/', 'objects/cotton-tshirt/story/', 'compare/', 'drivers/', 'categories/', 'methodology/', 'sources/']) {
    await page.goto(p);
    await page.waitForLoadState('networkidle');
  }
  for (const h of hosts) expect(LIVE_HOSTS, `unexpected host ${h}`).toContain(h);
  const xh = trackHosts(page);
  await page.goto('explore/?q=chocolate');
  await page.waitForLoadState('networkidle');
  for (const h of xh) expect(EXPLORER_HOSTS.some((a) => h.endsWith(a)), `unexpected host ${h}`).toBe(true);
});

test('360px wide: no horizontal scroll on key pages', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 } });
  await ctx.route(/openfoodfacts|wikidata|supabase/, (r) => r.abort());
  const page = await ctx.newPage();
  for (const p of ['./', 'objects/chocolate-bar/', 'objects/smartphone/', 'objects/chocolate-bar/story/', 'compare/', 'drivers/', 'categories/', 'categories/water-tanks/', 'explore/?q=wooden%20chair', 'methodology/', 'sources/']) {
    await page.goto(p);
    await page.waitForTimeout(600);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `${p} overflows by ${overflow}px`).toBeLessThanOrEqual(0);
  }
  await ctx.close();
});

test('core pages render with JavaScript disabled', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('objects/chocolate-bar/');
  await expect(page.locator('figure.wf li.row').first()).toBeVisible();
  await expect(page.locator('figure.wf .lbl').first()).toBeVisible();
  await expect(page.locator('#figures table').first()).toBeVisible();
  await expect(page.getByTestId('sim-range')).toBeVisible();
  await page.goto('./');
  await expect(page.locator('form[role=search]')).toHaveAttribute('action', /explore\/$/);
  await page.goto('categories/water-tanks/');
  await expect(page.locator('figure.wf li.row').first()).toBeVisible();
  await page.goto('explore/?q=chair');
  await expect(page.getByRole('heading', { name: 'Or browse' })).toBeVisible();
  await ctx.close();
});

for (const q of ['borewell motor', 'sintex tank', 'dairy milk', 'tesla model 3', 'wooden chair', 'brick']) {
  test(`"${q}" lands on a full breakdown`, async ({ page, context }) => {
    await context.route(/openfoodfacts|wikidata|supabase/, (r) => r.abort());
    await page.goto(`explore/?q=${encodeURIComponent(q)}`);
    await expect(page.locator('#wf-x-title')).toBeVisible({ timeout: 20000 });
    expect(await page.locator('#wf-x-title').locator('xpath=ancestor::figure').locator('li.row').count()).toBeGreaterThanOrEqual(9);
    await expect(page.locator('#grp')).not.toHaveValue('');
  });
}
