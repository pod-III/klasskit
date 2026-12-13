const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('This or That (this-or-that)', () => {
  test('theme toggle, start deck, slide navigation, Bulk Import, and KlassKitSets', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/games/this-or-that/index.html', { waitUntil: 'domcontentloaded' });

    await page.click('#themeBtn');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('#themeBtn');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    // Open Setup -> Bulk Import -> Save with KlassKitSets -> Play
    await page.click('button[onclick="openSetupModal()"]');
    await expect(page.locator('#setupModal')).toBeVisible();
    await page.click('button[onclick="openBulkImportModal()"]');
    await expect(page.locator('.kk-bulk-overlay.open, [id*="bulk-import"].open')).toBeVisible();
    await page.locator('.kk-bulk-overlay.open textarea, [id*="bulk-import"].open textarea').fill('Cats | Dogs\nSummer | Winter');
    await page.locator('.kk-bulk-overlay.open [data-role="confirm"], [id*="bulk-import"].open [data-role="confirm"]').click();

    await page.locator('#sets-library-slot [data-kk-bar="save"], #sets-library-slot [data-kk-inline-action="save"]').first().click();
    await page.fill('[id*="save-modal"] [data-role="name-input"]', 'Favorites Deck');
    await page.click('[id*="save-modal"] [data-role="save-confirm"]');

    await page.click('#setupModal button[onclick*="saveAndPlay"], #setupModal button:has-text("Play")');
    await expect(page.locator('#gameScreen')).toBeVisible();
    await expect(page.locator('#questionText')).not.toHaveText('');

    // Navigate to next slide
    const counterBefore = await page.locator('#slideCounter').textContent();
    await page.click('#nextSlideBtn');
    await expect(page.locator('#slideCounter')).not.toHaveText(counterBefore || '');

    errors.assertClean(expect);
  });
});
