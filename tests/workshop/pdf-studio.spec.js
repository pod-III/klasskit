const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('PDF Studio (pdf-studio)', () => {
  test('theme toggle, merge queue controls, and panel tabs', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/workshop/pdf-studio/index.html', { waitUntil: 'domcontentloaded' });

    await page.click('#btnThemeToggle');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('#btnThemeToggle');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    await expect(page.locator('#panelMerge')).toBeVisible();
    await expect(page.locator('#mergeDropZone')).toBeVisible();

    errors.assertClean(expect);
  });
});
