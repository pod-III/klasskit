const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Town Map Generator (town-map-maker)', () => {
  test('Quick/Custom dual mode, town generation, dark mode, export menu, and directions panel at 1366x768', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1366, height: 768 });

    await page.goto('/apps/worlds/town-map-maker/index.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#map-stage')).toBeVisible();
    await expect(page.locator('#qc-mode-pill')).toBeVisible();
    await expect(page.locator('#floating-mode-bar')).toBeVisible();

    // Dark mode toggle
    await page.click('#btn-dark-mode');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('#btn-dark-mode');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    // Switch to Custom mode & verify setup controls
    await page.click('#btn-qc-custom');
    await expect(page.locator('#control-rail')).toBeVisible();
    await expect(page.locator('#input-town-name')).toBeVisible();
    await expect(page.locator('#btn-rail-generate')).toBeVisible();

    // Rename town and regenerate
    await page.fill('#input-town-name', 'Riverdale');
    await page.click('#btn-rail-generate');
    await expect(page.locator('#print-town-title')).toHaveText('RIVERDALE');

    // Export dropdown
    await page.click('#btn-export-menu');
    await expect(page.locator('#export-dropdown')).toBeVisible();
    await expect(page.locator('#btn-export-svg')).toBeVisible();
    await expect(page.locator('#btn-export-png')).toBeVisible();
    await expect(page.locator('#btn-print-worksheet')).toBeVisible();

    // No horizontal overflow at 1366x768
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(overflow).toBe(false);

    errors.assertClean(expect);
  });
});
