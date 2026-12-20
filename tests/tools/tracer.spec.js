const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Tracer Whiteboard (tracer)', () => {
  test('switches letter/word/shape modes, renders canvas, and saves KlassKitSets', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/games/tracer-whiteboard/index.html', { waitUntil: 'domcontentloaded' });

    await expect(page.locator('#konva-stage')).toBeVisible();
    await expect(page.locator('#konva-stage canvas').first()).toBeVisible();

    // Switch to Word mode & enter words
    await page.click('button.mode-btn[data-mode="word"]');
    await expect(page.locator('#word-options')).toBeVisible();
    await page.fill('#word-csv-input', 'CAT, DOG');

    // Switch to Shape mode
    await page.click('button.mode-btn[data-mode="shape"]');
    await expect(page.locator('#shape-options')).toBeVisible();

    // Save via KlassKitSets
    await page.locator('#sets-library-slot [data-kk-bar="save"], #sets-library-slot [data-kk-inline-action="save"]').first().click();
    await page.fill('[id*="save-modal"] [data-role="name-input"]', 'Tracing Set');
    await page.click('[id*="save-modal"] [data-role="save-confirm"]');

    errors.assertClean(expect);
  });
});
