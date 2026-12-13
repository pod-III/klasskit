const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Detective Game (dg)', () => {
  test('loads case archive, opens a case workspace, toggles flashlight, and loads case editor', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/games/dg/index.html', { waitUntil: 'domcontentloaded' });

    await page.click('#themeToggleBtn');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('#themeToggleBtn');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    // Case archive loads at least 1 case
    await expect(page.locator('#caseList article button').first()).toBeVisible({ timeout: 10000 });
    await page.locator('#caseList article button').first().click();

    await expect(page.locator('#gameWorkspace')).toBeVisible();
    await page.click('#flashlightToggleBtn');

    // Case editor sub-page loads cleanly
    await page.goto('/apps/games/dg/editor/index.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).toBeVisible();

    errors.assertClean(expect);
  });
});
