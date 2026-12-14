const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Bingo Maker (bingo)', () => {
  test('Bulk Import, KlassKitSets, Print view, and Live Caller flow', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/printables/bingomaker/index.html', { waitUntil: 'domcontentloaded' });
    await page.click('#btn-qc-custom'); // default is Quick; Custom reveals the sidebar

    // Bulk Import 9 words for 3x3 bingo
    await page.click('#btnBulkImport');
    await expect(page.locator('#bingo-bulk-import-overlay')).toHaveClass(/open/);
    await page.fill(
      '#bingo-bulk-import-overlay-textarea',
      'Apple\nBanana\nCherry\nDate\nElderberry\nFig\nGrape\nHoneydew\nKiwi'
    );
    await page.click('#bingo-bulk-import-overlay [data-role="confirm"]');
    await expect(page.locator('#bingo-bulk-import-overlay')).not.toHaveClass(/open/);

    // Save via KlassKitSets
    await page.locator('#sets-library-slot [data-kk-bar="save"], #sets-library-slot [data-kk-inline-action="save"]').first().click();
    await page.fill('[id*="save-modal"] [data-role="name-input"]', 'Fruit Bingo');
    await page.click('[id*="save-modal"] [data-role="save-confirm"]');

    // Switch to Print tab
    await page.click('#tab-print');
    await expect(page.locator('#view-print')).toBeVisible();
    await expect(page.locator('#printGrid > *').first()).toBeVisible();

    // Switch to Live Caller tab and call next item
    await page.click('#tab-caller');
    await expect(page.locator('#view-caller')).toBeVisible();
    await page.click('#btnCallNext');
    await expect(page.locator('#currentCall')).not.toHaveText('');

    errors.assertClean(expect);
  });
});
