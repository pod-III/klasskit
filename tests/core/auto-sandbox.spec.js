import { test, expect } from '@playwright/test';
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Public App Auto-Sandbox & Auth Guard Classification', () => {
  test('team-picker loads in Auto-Sandbox Mode from a clean browser context without redirecting', async ({ browser }) => {
    const context = await browser.newContext({ storageState: undefined });
    const page = await context.newPage();
    const errors = trackErrors(page);
    await setupTestEnv(page, { sandbox: false });

    const response = await page.goto('/apps/tools/teampicker/index.html', { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);
    await expect(page).toHaveURL(/\/apps\/tools\/teampicker\/index\.html/);

    // Auto-Sandbox initialized
    await expect.poll(() => page.evaluate(() => localStorage.getItem('kk_mode'))).toBe('sandbox');

    // UI is rendered and interactive: Quick Mode is default, enter names, toggle grouping mode
    await expect(page.locator('#main-area')).toBeVisible();
    await expect(page.locator('#btn-appmode-quick')).toHaveClass(/is-active/);
    await expect(page.locator('#quick-panel')).toBeVisible();
    await page.fill('#quick-input', 'Alice\nBob\nCharlie\nDaisy');
    await page.click('#quick-btn-mode-members');
    await expect(page.locator('#quick-count-label')).toContainText(/Per Team|Members/i);

    // Switch to Custom Mode
    await page.click('#btn-appmode-custom');
    await expect(page.locator('#controls')).toBeVisible();

    // Standalone navigation bar with KlassKit Hub link & Sandbox sign-in link preserving returnTo
    const standaloneBar = page.locator('#kk-standalone-bar');
    await expect(standaloneBar).toBeVisible();
    await expect(standaloneBar.locator('a[href="/hub.html"]')).toContainText('KlassKit');
    const signInHref = await standaloneBar.locator('[data-kk-standalone-auth]').getAttribute('href');
    expect(signInHref).toContain('/login.html?returnTo=');
    expect(decodeURIComponent(signInHref)).toContain('/apps/tools/teampicker/');

    errors.assertClean(expect, { console: true });
    await context.close();
  });

  test('word-search loads in Auto-Sandbox Mode from a clean browser context and generates a puzzle', async ({ browser }) => {
    const context = await browser.newContext({ storageState: undefined });
    const page = await context.newPage();
    const errors = trackErrors(page);
    await setupTestEnv(page, { sandbox: false });

    const response = await page.goto('/apps/printables/wordsearch/index.html', { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);
    await expect(page).toHaveURL(/\/apps\/printables\/wordsearch\/index\.html/);

    await expect.poll(() => page.evaluate(() => localStorage.getItem('kk_mode'))).toBe('sandbox');

    // UI is rendered and interactive (defaults to Quick mode; switch to Custom for sidebar + KlassKitSets)
    await expect(page.locator('#ws-qc-pill')).toBeVisible();
    await expect(page.locator('#btn-qc-quick')).toHaveClass(/active/);
    await expect(page.locator('#ws-quick-panel')).toBeVisible();
    await page.click('#btn-qc-custom');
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

    errors.assertClean(expect, { console: true });
    await context.close();
  });

  test('private route /apps/my-space/ still enforces auth guard in a clean browser context', async ({ browser }) => {
    const context = await browser.newContext({ storageState: undefined });
    const page = await context.newPage();
    await setupTestEnv(page, { sandbox: false });

    await page.goto('/apps/my-space/index.html', { waitUntil: 'domcontentloaded' });
    await page.waitForURL(/\/login\.html/, { timeout: 10000 });
    expect(decodeURIComponent(page.url())).toContain('returnTo=/apps/my-space/index.html');

    await context.close();
  });

  test('private route /admin/ still enforces auth guard in a clean browser context', async ({ browser }) => {
    const context = await browser.newContext({ storageState: undefined });
    const page = await context.newPage();
    await setupTestEnv(page, { sandbox: false });

    await page.goto('/admin/index.html', { waitUntil: 'domcontentloaded' });
    await page.waitForURL(/\/login\.html/, { timeout: 10000 });
    expect(decodeURIComponent(page.url())).toContain('returnTo=/admin/index.html');

    await context.close();
  });

  test('index.html keeps logged-out visitors on landing page and redirects returning Supabase users to hub.html', async ({ browser }) => {
    // 1. Logged-out visitor stays on index.html
    const guestCtx = await browser.newContext({ storageState: undefined });
    const guestPage = await guestCtx.newPage();
    await setupTestEnv(guestPage, { sandbox: false });
    await guestPage.goto('/index.html', { waitUntil: 'networkidle' });
    await expect(guestPage).toHaveURL(/\/(index\.html)?$/);
    await guestCtx.close();

    // 2. Returning user with active Supabase session redirects to hub.html
    const authCtx = await browser.newContext({ storageState: undefined });
    const authPage = await authCtx.newPage();
    await setupTestEnv(authPage, {
      sandbox: false,
      supabaseSession: { user: { id: 'teacher-1', email: 'teacher@klasskit.fun' } },
      storage: { 'sb-mkarfktuvtllaxpunwtb-auth-token': { access_token: 'mock-token' } },
    });
    await authPage.goto('/index.html', { waitUntil: 'domcontentloaded' });
    await authPage.waitForURL(/\/hub\.html/, { timeout: 10000 });
    await authCtx.close();
  });
});
