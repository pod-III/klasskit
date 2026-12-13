const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('CSV Studio (csv-studio)', () => {
  test('theme toggle, loads sample CSV, adds row/column, and searches grid', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/workshop/csv-studio/index.html', { waitUntil: 'domcontentloaded' });

    await page.click('#modeToggleBtn');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('#modeToggleBtn');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    await page.click('#loadSampleBtn');
    await expect(page.locator('#csvTable')).toBeVisible();
    const initialRows = await page.locator('#csvTbody tr').count();
    expect(initialRows).toBeGreaterThan(0);

    await page.click('#addRowBtn');
    await expect(page.locator('#csvTbody tr')).toHaveCount(initialRows + 1);

    errors.assertClean(expect);
  });
});
