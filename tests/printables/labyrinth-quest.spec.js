const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Labyrinth Quest (labyrinth-quest)', () => {
  test('theme toggle, Bulk Import prompts, generate labyrinth SVG, answer toggle, and KlassKitSets', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/printables/labyrinth-quest/index.html', { waitUntil: 'domcontentloaded' });
    await page.click('#btn-qc-custom'); // default is Quick; Custom reveals the sidebar

    await page.click('#theme-btn');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('#theme-btn');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    await page.click('#bulk-import-btn');
    await expect(page.locator('.kk-bulk-overlay.open, [id*="bulk-import"].open')).toBeVisible();
    await page.locator('.kk-bulk-overlay.open textarea, [id*="bulk-import"].open textarea').fill('Prompt 1\nPrompt 2\nPrompt 3\nPrompt 4');
    await page.locator('.kk-bulk-overlay.open [data-role="confirm"], [id*="bulk-import"].open [data-role="confirm"]').click();

    await page.click('#generate-btn');
    await page.click('#view-switch [data-view="game"]');
    await expect(page.locator('#svg-wrapper svg')).toBeVisible();
    await page.click('#answer-toggle-btn');

    await page.locator('#sets-library-slot [data-kk-bar="save"], #sets-library-slot [data-kk-inline-action="save"]').first().click();
    await page.fill('[id*="save-modal"] [data-role="name-input"]', 'Quest Pack 1');
    await page.click('[id*="save-modal"] [data-role="save-confirm"]');

    await page.click('#print-btn');

    errors.assertClean(expect);
  });
});
