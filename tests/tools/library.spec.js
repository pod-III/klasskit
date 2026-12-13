const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Teacher Library (library)', () => {
  test('theme toggle, book grid search, reader modal, and editor sub-page', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/tools/library/index.html', { waitUntil: 'domcontentloaded' });

    await page.click('#themeToggleBtn');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('#themeToggleBtn');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    await expect(page.locator('#bookGrid button').first()).toBeVisible({ timeout: 10000 });
    await page.locator('#bookGrid button').first().click();
    await expect(page.locator('#readerModal')).toBeVisible();

    await page.goto('/apps/tools/library/editor.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).toBeVisible();

    errors.assertClean(expect);
  });
});
