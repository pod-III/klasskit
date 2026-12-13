const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Lesson Extractor (lesson-parser)', () => {
  test('loads paste mode, switches tabs, and saves KlassKitSets', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/workshop/lesson-parser/index.html', { waitUntil: 'domcontentloaded' });

    await page.click('#input-mode-paste');
    await expect(page.locator('#input-pane-paste')).toBeVisible();

    await page.click('#tab-overview');
    await page.click('#tab-paste');

    await page.locator('#sets-library-slot [data-kk-bar="save"], #sets-library-slot [data-kk-inline-action="save"]').first().click();
    await page.fill('[id*="save-modal"] [data-role="name-input"]', 'Parsed Lesson');
    await page.click('[id*="save-modal"] [data-role="save-confirm"]');

    errors.assertClean(expect);
  });
});
