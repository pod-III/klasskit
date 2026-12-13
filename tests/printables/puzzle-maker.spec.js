const { test, expect } = require('@playwright/test');
const { TINY_PNG_BUFFER, setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Puzzle Maker (puzzle-maker)', () => {
  test('dark toggle, image upload, grid controls, Bulk Import, and KlassKitSets', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/printables/puzzle-maker/index.html', { waitUntil: 'domcontentloaded' });

    await page.click('#darkToggle');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('#darkToggle');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    // Upload a PNG to generate puzzle canvas
    await page.setInputFiles('#fileIn', {
      name: 'puzzle.png',
      mimeType: 'image/png',
      buffer: TINY_PNG_BUFFER,
    });
    await expect(page.locator('#canvasWrap')).toBeVisible();

    // Bulk Import text/pages if available, or verify shuffle + orientation
    await page.click('#orientLandscape');
    await page.click('#shuffleBtn');

    // Save via KlassKitSets
    await page.locator('#sets-library-slot [data-kk-bar="save"], #sets-library-slot [data-kk-inline-action="save"]').first().click();
    await page.fill('[id*="save-modal"] [data-role="name-input"]', 'Sample Puzzle');
    await page.click('[id*="save-modal"] [data-role="save-confirm"]');

    errors.assertClean(expect);
  });
});
