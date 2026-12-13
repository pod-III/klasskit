const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors, assertModernGameChrome } = require('../helpers/test-env');

test.describe('Word Rush (word-rush)', () => {
  test('theme sync, Bulk Import playlist + KlassKitSets, Team Turns + A-Z keyboard + Student View, Undo, Pause, and Next Category', async ({ context }) => {
    await setupTestEnv(context);
    const page = await context.newPage();
    const playerPage = await context.newPage();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await playerPage.emulateMedia({ reducedMotion: 'reduce' });
    const hostErrors = trackErrors(page);
    const playerErrors = trackErrors(playerPage);

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/apps/games/word-rush/index.html', { waitUntil: 'domcontentloaded' });
    await playerPage.goto('/apps/games/word-rush/index.html?player=1', { waitUntil: 'domcontentloaded' });

    await assertModernGameChrome(page, expect, {
      themeBtn: '#themeToggleBtn',
      themeKey: 'theme_word-rush',
      restoreLight: true,
    });

    // Bulk Import 2-category playlist
    await page.click('#bulkImportBtn');
    await expect(page.locator('#wr-bulk-import')).toHaveClass(/open/);
    await page.fill('#wr-bulk-import-textarea', 'Animals\nFruits');
    await page.click('#wr-bulk-import [data-role="confirm"]');
    await expect(page.locator('#playlistCountBadge')).toHaveText('2 rounds');

    // Enable Team Turn Tracker + Last Team Standing
    await page.check('#teamModeToggle');
    await expect(page.locator('#teamConfigRow')).toBeVisible();
    await page.check('#eliminationModeToggle');

    // Save deck via KlassKitSets compact bar
    await page.click('[data-kk-bar="save"]');
    await page.fill('#word-rush-save-modal [data-role="name-input"]', 'Warmup Playlist');
    await page.click('#word-rush-save-modal [data-role="save-confirm"]');

    // Start game
    await page.click('#startGameBtn');
    await expect(page.locator('#game-screen')).toBeVisible();
    await expect(page.locator('#displayCategory')).toHaveText('Animals');
    await expect(page.locator('#teamTurnCard')).toBeVisible();
    await expect(playerPage.locator('#displayCategory')).toHaveText('Animals', { timeout: 10000 });

    // Claim letter 'A' via keyboard press KeyA -> disables tile, updates Team 1 score & switches turn to Team 2
    await page.keyboard.press('KeyA');
    await expect(page.locator('#letterGrid button[data-letter="A"]')).toBeDisabled();
    await expect(page.locator('#teamTurnList .team-turn-pill').first()).toContainText('1');
    await expect(page.locator('#teamTurnList .team-turn-pill').nth(1)).toHaveClass(/is-active-turn/);
    await expect(playerPage.locator('#letterGrid button').first()).toBeDisabled();

    // Undo restores 'A' and reverts Team 1 score & active turn
    await page.click('#undoBtn');
    await expect(page.locator('#letterGrid button[data-letter="A"]')).toBeEnabled();
    await expect(page.locator('#teamTurnList .team-turn-pill').first()).toContainText('0');
    await expect(page.locator('#teamTurnList .team-turn-pill').first()).toHaveClass(/is-active-turn/);

    // Space pauses timer
    await page.keyboard.press('Space');
    await expect(page.locator('#pauseBtnLabel')).toHaveText('Resume');
    await page.keyboard.press('Space');
    await expect(page.locator('#pauseBtnLabel')).toHaveText('Pause');

    // Next category switches to Fruits
    await page.click('#nextCatBtn');
    await expect(page.locator('#displayCategory')).toHaveText('Fruits');

    // Reload preserves saved playlist
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('#categoryPlaylistInput')).toHaveValue(/Animals\nFruits/);

    hostErrors.assertClean(expect);
    playerErrors.assertClean(expect);
  });
});
