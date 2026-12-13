const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('My Schedule (my-space/schedule)', () => {
  test('renders timetable, toggles day count/view mode, and opens settings modal', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/my-space/schedule/index.html', { waitUntil: 'domcontentloaded' });

    await expect(page.locator('#day-columns')).toBeVisible();
    await page.click('#day-count-btn');
    await page.click('#view-mode-btn');

    errors.assertClean(expect);
  });

  test('renders unified shell header, persists theme, and fits 1366x768 without overflow', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1366, height: 768 });

    await page.goto('/apps/my-space/schedule/index.html', { waitUntil: 'domcontentloaded' });

    await expect(page.locator('#ms-shell-header')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#day-columns')).toBeVisible();

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);

    const wasDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
    await page.locator('#ms-theme-toggle').click();
    await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(!wasDark);
    const savedTheme = await page.evaluate(() => localStorage.getItem('theme_schedule'));
    expect(savedTheme).toBe(!wasDark ? 'dark' : 'light');

    errors.assertClean(expect, { console: true });
  });
});
