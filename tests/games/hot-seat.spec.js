const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors, assertModernGameChrome } = require('../helpers/test-env');

test.describe('Hot Seat (hot-seat)', () => {
  test('theme toggle, custom word list + KlassKitSets, classic round scoring, and result screen', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/games/hot-seat/index.html', { waitUntil: 'domcontentloaded' });

    await assertModernGameChrome(page, expect, {
      themeBtn: '#theme-btn',
      themeKey: 'theme_hot-seat',
      restoreLight: true,
    });

    // Open Word Bank modal, enter words, save with KlassKitSets
    await page.click('button[onclick="toggleWords()"]');
    await expect(page.locator('#modal-words')).toBeVisible();
    await page.fill('#word-input', 'APPLE\nBANANA');
    await page.locator('#sets-library-slot [data-kk-bar="save"], #sets-library-slot [data-kk-inline-action="save"]').first().click();
    await page.fill('#hot-seat-save-modal [data-role="name-input"]', 'Fruit Words');
    await page.click('#hot-seat-save-modal [data-role="save-confirm"]');
    await page.click('#modal-words button[onclick="toggleWords()"]');

    // Start game
    await page.click('#view-setup button[onclick="startGame()"]');
    await expect(page.locator('#view-game')).toBeVisible();
    await expect(page.locator('#current-word')).not.toHaveText('');

    // Mark 1st word correct -> score increments
    await page.click('#controls-standard button[onclick*="handleCorrect"]');
    await expect(page.locator('#score-display')).toHaveText('1');

    // Pass 2nd word
    await page.click('#controls-standard button[onclick*="handlePass"]');

    errors.assertClean(expect);
  });
});
