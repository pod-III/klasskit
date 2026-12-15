const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Fix-Em (fix-em)', () => {
  test('theme toggle, start lesson, word check, Bulk Import, and KlassKitSets', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/games/fixem/index.html', { waitUntil: 'domcontentloaded' });

    await page.click('button[onclick*="toggleTheme"]');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('button[onclick*="toggleTheme"]');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    // Switch to Custom Mode -> Bulk Import -> Save with KlassKitSets
    await page.click('#qc-btn-custom');
    await expect(page.locator('#custom-mode')).toBeVisible();
    await page.click('button[onclick="openImportModal()"]');
    await expect(page.locator('.kk-bulk-overlay.open, [id*="bulk-import"].open')).toBeVisible();
    await page.locator('.kk-bulk-overlay.open textarea, [id*="bulk-import"].open textarea').fill(
      '## Daily Routine\n@A1\nEvery day, I gets up at 7:00 AM.\n- gets up = get up\n> Use the base verb.'
    );
    await page.locator('.kk-bulk-overlay.open [data-role="confirm"], [id*="bulk-import"].open [data-role="confirm"]').click();

    await page.locator('#sets-library-slot [data-kk-bar="save"], #sets-library-slot [data-kk-inline-action="save"]').first().click();
    await page.fill('[id*="save-modal"] [data-role="name-input"]', 'Past Tense Fix');
    await page.click('[id*="save-modal"] [data-role="save-confirm"]');

    // Switch back to Quick Mode & start game
    await page.click('#qc-btn-quick');
    await expect(page.locator('#start-btn')).toBeEnabled();
    await page.click('#start-btn');
    await expect(page.locator('#game-screen')).toBeVisible();
    await expect(page.locator('#passage-text')).not.toHaveText('');

    errors.assertClean(expect);
  });
});
