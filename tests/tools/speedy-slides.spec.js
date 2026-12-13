const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Speedy Slides (presentation-maker/simple)', () => {
  test('adds slides via word-input, toggles advanced panel, saves KlassKitSets, and presents', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/tools/presentation-maker/simple/index.html', { waitUntil: 'domcontentloaded' });

    await page.fill('#word-input', 'Apple\nBanana\nCherry');
    await expect(page.locator('#item-count')).toContainText('3');

    await page.click('#toggle-advanced-btn');
    await expect(page.locator('#advanced-settings-panel')).toBeVisible();

    await page.locator('#sets-library-slot [data-kk-bar="save"], #sets-library-slot [data-kk-inline-action="save"]').first().click();
    await page.fill('[id*="save-modal"] [data-role="name-input"]', 'Speedy Fruits');
    await page.click('[id*="save-modal"] [data-role="save-confirm"]');

    await page.click('button:has-text("Present"), button:has-text("Start")');
    await expect(page.locator('#presentation-mode')).toBeVisible();

    errors.assertClean(expect);
  });
});
