const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors, assertModernGameChrome } = require('../helpers/test-env');

test.describe('Guess the Emoji (emoji-game)', () => {
  test('welcome boot, answer reveal, Bulk Import, and KlassKitSets persistence', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/games/guessemoji/index.html', { waitUntil: 'domcontentloaded' });

    // Welcome screen -> Start Game
    if (await page.locator('#welcome-view').isVisible()) {
      await page.click('button[onclick="GameLogic.startGame()"]');
    }
    await expect(page.locator('#game-card')).toBeVisible();

    await assertModernGameChrome(page, expect, {
      themeBtn: '#theme-toggle',
      themeKey: 'theme_emoji-game',
      restoreLight: true,
    });

    // Reveal answer on starter card
    await page.click('#btn-reveal');
    await expect(page.locator('#answer-text')).not.toHaveText('');

    // Open Editor -> Bulk Import -> Save with KlassKitSets -> Apply & Play
    await page.locator('#game-view button[onclick="UI.showEditor()"]').click();
    await expect(page.locator('#editor-modal')).not.toHaveClass(/hidden/);

    await page.click('#editor-modal button[title="Bulk import questions"]');
    await expect(page.locator('#emoji-bulk-import-overlay')).toHaveClass(/open/);
    await page.fill('#emoji-bulk-import-overlay-textarea', 'FRUIT | Red Apple | 🍎\nANIMAL | Happy Dog | 🐶');
    await page.check('#emoji-bulk-import-overlay input[type="checkbox"]');
    await page.click('#emoji-bulk-import-overlay [data-role="confirm"]');
    await expect(page.locator('#emoji-bulk-import-overlay')).not.toHaveClass(/open/);

    await page.locator('#sets-library-slot [data-kk-bar="save"], #sets-library-slot [data-kk-inline-action="save"]').first().click();
    await page.fill('#emoji-game-save-modal [data-role="name-input"]', 'Emoji Pack 1');
    await page.click('#emoji-game-save-modal [data-role="save-confirm"]');

    await page.click('button[onclick="UI.closeEditor()"]');
    await expect(page.locator('#emoji-display')).toContainText('🍎');

    await page.click('#btn-reveal');
    await expect(page.locator('#answer-text')).toContainText('Red Apple');

    // Reload preserves saved deck
    await page.reload({ waitUntil: 'domcontentloaded' });
    if (await page.locator('#welcome-view').isVisible()) {
      await page.click('button[onclick="GameLogic.startGame()"]');
    }
    await expect(page.locator('#emoji-display')).toContainText('🍎');

    errors.assertClean(expect);
  });
});
