const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('My Admin (my-space/admin-tracker)', () => {
  test('renders summary rings, view switches, and timeframe filters in Sandbox mode', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/my-space/admin-tracker/index.html', { waitUntil: 'domcontentloaded' });

    await expect(page.locator('#summary-bar')).toBeVisible();
    await page.click('#view-table');
    await page.click('#view-cards');
    await page.click('#filter-week');

    errors.assertClean(expect);
  });

  test('renders unified shell header, toggles unit mode, persists theme, and fits 1366x768 without overflow', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1366, height: 768 });

    await page.goto('/apps/my-space/admin-tracker/index.html', { waitUntil: 'domcontentloaded' });

    await expect(page.locator('#ms-shell-header')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#mode-units')).toBeVisible();
    await page.click('#mode-units');

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);

    const wasDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
    await page.locator('#ms-theme-toggle').click();
    await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(!wasDark);
    const savedTheme = await page.evaluate(() => localStorage.getItem('theme_admin-tracker'));
    expect(savedTheme).toBe(!wasDark ? 'dark' : 'light');

    errors.assertClean(expect, { console: true });
  });
});
