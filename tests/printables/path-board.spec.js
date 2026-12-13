const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Path Board (path-board)', () => {
  test('theme toggle, Bulk Import prompts, generate board SVG, KlassKitSets, and print mode', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/printables/path-board/index.html', { waitUntil: 'domcontentloaded' });
    await page.click('#btn-qc-custom'); // default is Quick; Custom reveals the sidebar

    await page.click('#theme-btn');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('#theme-btn');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    // Bulk Import prompts
    await page.click('#bulk-import-btn');
    await expect(page.locator('#pathboard-bulk-import-overlay')).toHaveClass(/open/);
    await page.fill('#pathboard-bulk-import-overlay-textarea', 'Red\nBlue\nGreen\nYellow\nOrange\nPurple');
    await page.click('#pathboard-bulk-import-overlay [data-role="confirm"]');
    await expect(page.locator('#pathboard-bulk-import-overlay')).not.toHaveClass(/open/);

    // Generate board & switch to Game view to inspect SVG
    await page.click('#generate-btn');
    await page.click('#view-switch [data-view="game"]');
    await expect(page.locator('#svg-wrapper svg')).toBeVisible();

    // Save via KlassKitSets
    await page.locator('#sets-library-slot [data-kk-bar="save"], #sets-library-slot [data-kk-inline-action="save"]').first().click();
    await page.fill('[id*="save-modal"] [data-role="name-input"]', 'Colors Path');
    await page.click('[id*="save-modal"] [data-role="save-confirm"]');

    // Print check
    await page.click('#print-btn');

    errors.assertClean(expect);
  });
});
