const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Slides (presentation-maker)', () => {
  test('theme toggle, Bulk Import slides, view switch, and KlassKitSets', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/tools/presentation-maker/index.html', { waitUntil: 'domcontentloaded' });

    await page.click('#btn-theme');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('#btn-theme');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    await page.click('#btn-bulk-import');
    await expect(page.locator('.kk-bulk-overlay.open, [id*="bulk-import"].open')).toBeVisible();
    await page.locator('.kk-bulk-overlay.open textarea, [id*="bulk-import"].open textarea').fill('Slide One\nSlide Two');
    await page.locator('.kk-bulk-overlay.open [data-role="confirm"], [id*="bulk-import"].open [data-role="confirm"]').click();

    await page.click('#view-grid');
    await expect(page.locator('#slides-grid-container')).toBeVisible();
    await page.click('#view-list');

    await page.locator('#sets-library-slot [data-kk-bar="save"], #sets-library-slot [data-kk-inline-action="save"]').first().click();
    await page.fill('[id*="save-modal"] [data-role="name-input"]', 'Lesson Deck');
    await page.click('[id*="save-modal"] [data-role="save-confirm"]');

    errors.assertClean(expect);
  });
});
