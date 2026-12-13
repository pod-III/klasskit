const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Tense Diver (tenses-101)', () => {
  test('theme toggle, explores tense workspace, verb library, and word bank', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/tools/tenses-101/index.html', { waitUntil: 'domcontentloaded' });

    await page.click('#themeToggleBtn');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('#themeToggleBtn');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    await page.click('#modeLibraryBtn');
    await expect(page.locator('#libraryPanel')).toBeVisible();
    await expect(page.locator('#libraryVerbList > *').first()).toBeVisible();

    await page.click('#modeWordBankBtn');
    await expect(page.locator('#wordBankPanel')).toBeVisible();

    await page.click('#modeExploreWorkspaceBtn');
    await page.click('#nextTenseBtn');

    errors.assertClean(expect);
  });
});
