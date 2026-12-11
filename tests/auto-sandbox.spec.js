import { test, expect } from '@playwright/test';

async function stubExternalCDNs(page, { session = null } = {}) {
  await page.route(/^https:\/\//, (route) => {
    const url = route.request().url();
    if (url.includes('supabase-js')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/javascript',
        body: `window.supabase = { createClient: () => ({ auth: { getSession: async () => ({ data: { session: ${JSON.stringify(session)} } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } }) };`
      });
    }
    if (url.includes('lucide')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/javascript',
        body: 'window.lucide = { createIcons: () => {} };'
      });
    }
    if (url.includes('tone') || url.includes('Tone')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/javascript',
        body: 'window.Tone = { Synth: class { constructor() { this.volume = { value: 0 }; } toDestination() { return this; } triggerAttackRelease() {} }, PolySynth: class { constructor() { this.volume = { value: 0 }; } toDestination() { return this; } triggerAttackRelease() {} }, MembraneSynth: class { constructor() { this.volume = { value: 0 }; } toDestination() { return this; } triggerAttackRelease() {} }, start: async () => {} };'
      });
    }
    if (url.includes('canvas-confetti')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/javascript',
        body: 'window.confetti = () => {};'
      });
    }
    return route.fulfill({ status: 200, contentType: 'text/css', body: '' });
  });
}

test.describe('Public App Auto-Sandbox & Auth Guard Classification', () => {
  test('team-picker loads in Auto-Sandbox Mode from a clean browser context without redirecting', async ({ browser }) => {
    const context = await browser.newContext({ storageState: undefined });
    const page = await context.newPage();
    const pageErrors = [];
    const consoleErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await stubExternalCDNs(page);

    const response = await page.goto('/apps/tools/team-picker/index.html', { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);
    await expect(page).toHaveURL(/\/apps\/tools\/team-picker\/index\.html/);

    // Auto-Sandbox initialized
    await expect.poll(() => page.evaluate(() => localStorage.getItem('kk_mode'))).toBe('sandbox');

    // UI is rendered and interactive: switch to Simple Mode, enter names, toggle grouping mode
    await expect(page.locator('#main-area')).toBeVisible();
    await page.click('#btn-appmode-simple');
    await expect(page.locator('#simple-panel')).toBeVisible();
    await page.fill('#simple-input', 'Alice\nBob\nCharlie\nDaisy');
    await page.click('#simple-btn-mode-members');
    await expect(page.locator('#simple-count-label')).toContainText(/Per Team|Members/i);

    // Switch back to Complex Mode
    await page.click('#btn-appmode-complex');
    await expect(page.locator('#controls')).toBeVisible();

    // Standalone navigation bar with KlassKit Hub link & Sandbox sign-in link preserving returnTo
    const standaloneBar = page.locator('#kk-standalone-bar');
    await expect(standaloneBar).toBeVisible();
    await expect(standaloneBar.locator('a[href="/hub.html"]')).toContainText('KlassKit');
    const signInHref = await standaloneBar.locator('[data-kk-standalone-auth]').getAttribute('href');
    expect(signInHref).toContain('/login.html?returnTo=');
    expect(decodeURIComponent(signInHref)).toContain('/apps/tools/team-picker/');

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
    await context.close();
  });

  test('word-search loads in Auto-Sandbox Mode from a clean browser context and generates a puzzle', async ({ browser }) => {
    const context = await browser.newContext({ storageState: undefined });
    const page = await context.newPage();
    const pageErrors = [];
    const consoleErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await stubExternalCDNs(page);

    const response = await page.goto('/apps/printables/word-search/index.html', { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);
    await expect(page).toHaveURL(/\/apps\/printables\/word-search\/index\.html/);

    await expect.poll(() => page.evaluate(() => localStorage.getItem('kk_mode'))).toBe('sandbox');

    // UI is rendered and interactive
    await expect(page.locator('#controls')).toBeVisible();
    await page.fill('#word-input', 'APPLE\nBANANA\nCHERRY');
    await page.click('#generate-btn');
    await page.click('#view-switch [data-view="game"]');
    await expect(page.locator('#word-grid .grid-cell').first()).toBeVisible();

    // Standalone navigation bar visible
    const standaloneBar = page.locator('#kk-standalone-bar');
    await expect(standaloneBar).toBeVisible();
    await expect(standaloneBar.locator('[data-kk-standalone-auth]')).toBeVisible();

    // Soft-gated cloud sync pill in KlassKitSets triggers sign-in prompt
    const syncPill = page.locator('[data-kk-sets-sync]');
    await expect(syncPill).toBeVisible();
    await syncPill.click();
    await expect(page.locator('#kk-cloud-auth-prompt')).toBeVisible();
    await page.click('#kk-cloud-auth-prompt [data-kk-prompt="cancel"]');
    await expect(page.locator('#kk-cloud-auth-prompt')).toHaveCount(0);

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
    await context.close();
  });

  test('private route /apps/my-space/ still enforces auth guard in a clean browser context', async ({ browser }) => {
    const context = await browser.newContext({ storageState: undefined });
    const page = await context.newPage();
    await stubExternalCDNs(page);

    await page.goto('/apps/my-space/index.html', { waitUntil: 'domcontentloaded' });
    await page.waitForURL(/\/login\.html/, { timeout: 10000 });
    expect(decodeURIComponent(page.url())).toContain('returnTo=/apps/my-space/index.html');

    await context.close();
  });

  test('private route /admin/ still enforces auth guard in a clean browser context', async ({ browser }) => {
    const context = await browser.newContext({ storageState: undefined });
    const page = await context.newPage();
    await stubExternalCDNs(page);

    await page.goto('/admin/index.html', { waitUntil: 'domcontentloaded' });
    await page.waitForURL(/\/login\.html/, { timeout: 10000 });
    expect(decodeURIComponent(page.url())).toContain('returnTo=/admin/index.html');

    await context.close();
  });

  test('index.html keeps logged-out visitors on landing page and redirects returning Supabase users to hub.html', async ({ browser }) => {
    // 1. Logged-out visitor stays on index.html
    const guestCtx = await browser.newContext({ storageState: undefined });
    const guestPage = await guestCtx.newPage();
    await stubExternalCDNs(guestPage);
    await guestPage.goto('/index.html', { waitUntil: 'domcontentloaded' });
    await guestPage.waitForTimeout(300);
    await expect(guestPage).toHaveURL(/\/(index\.html)?$/);
    await guestCtx.close();

    // 2. Returning user with active Supabase session redirects to hub.html
    const authCtx = await browser.newContext({ storageState: undefined });
    const authPage = await authCtx.newPage();
    await stubExternalCDNs(authPage, {
      session: { user: { id: 'teacher-1', email: 'teacher@klasskit.fun' } }
    });
    await authPage.addInitScript(() => {
      localStorage.setItem('sb-mkarfktuvtllaxpunwtb-auth-token', JSON.stringify({ access_token: 'mock-token' }));
    });
    await authPage.goto('/index.html', { waitUntil: 'domcontentloaded' });
    await authPage.waitForURL(/\/hub\.html/, { timeout: 10000 });
    await authCtx.close();
  });
});
