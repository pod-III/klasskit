const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Poster Studio (poster-studio)', () => {
  test('theme toggle, Simple/Pro mode switch, poster title edit, and KlassKitSets', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/tools/poster-studio/index.html', { waitUntil: 'domcontentloaded' });

    await page.click('#theme-toggle');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('#theme-toggle');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    await expect(page.locator('#poster-area')).toBeVisible();
    await page.click('#btn-uimode-pro');
    await expect(page.locator('#pro-studio-bar')).toBeVisible();

    await page.fill('#global_title', 'Class Rules');
    await expect(page.locator('#poster-area')).toContainText('Class Rules');

    // Save via KlassKitSets
    await page.locator('#sets-library-slot [data-kk-bar="save"], #sets-library-slot [data-kk-inline-action="save"]').first().click();
    await page.fill('[id*="save-modal"] [data-role="name-input"]', 'Rules Poster');
    await page.click('[id*="save-modal"] [data-role="save-confirm"]');

    errors.assertClean(expect);
  });
});
