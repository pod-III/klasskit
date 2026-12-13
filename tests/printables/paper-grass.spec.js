const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Paper Grass (paper-grass)', () => {
  test('loads presets, switches scramble/caesar modes, Bulk Import, and KlassKitSets', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/printables/paper-grass/index.html', { waitUntil: 'domcontentloaded' });
    await page.click('#btn-qc-custom'); // default is Quick; Custom reveals the sidebar

    await expect(page.locator('#sentencesInput')).toBeVisible();
    await page.click('#mode-caesar');
    await expect(page.locator('#caesarOptionsBox')).toBeVisible();
    await page.click('#mode-scramble');

    // Bulk Import sentences
    await page.click('button:has-text("Bulk Import")');
    await expect(page.locator('#pg-bulk-import-overlay')).toHaveClass(/open/);
    await page.fill('#pg-bulk-import-overlay-textarea', 'The cat sat on the mat.\nThe dog ran in the park.');
    await page.click('#pg-bulk-import-overlay [data-role="confirm"]');
    await expect(page.locator('#pg-bulk-import-overlay')).not.toHaveClass(/open/);

    await expect(page.locator('#sentenceCountPill')).toContainText('2');

    // Save via KlassKitSets
    await page.locator('#sets-library-slot [data-kk-bar="save"], #sets-library-slot [data-kk-inline-action="save"]').first().click();
    await page.fill('[id*="save-modal"] [data-role="name-input"]', 'Grass Set 1');
    await page.click('[id*="save-modal"] [data-role="save-confirm"]');

    errors.assertClean(expect);
  });
});
