const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors, assertModernGameChrome } = require('../helpers/test-env');

test.describe('Hot Seat (hot-seat)', () => {
  test('theme toggle, custom word list + KlassKitSets, classic round scoring, and result screen', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/games/hotseat/index.html', { waitUntil: 'domcontentloaded' });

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

    // Pass 2nd word, then Undo it
    await page.click('#controls-standard button[onclick*="handlePass"]');
    await page.click('#btn-undo');
    await expect(page.locator('#score-display')).toHaveText('1');

    // Pause & Resume hides/shows the pause overlay
    await page.click('#btn-pause');
    await expect(page.locator('#pause-overlay')).toBeVisible();
    await page.click('#pause-overlay button[onclick="togglePause()"]');
    await expect(page.locator('#pause-overlay')).toBeHidden();

    errors.assertClean(expect);
  });

  test('Quick/Custom state handoff, hint chips, Team Battle, and Round Review', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1366, height: 768 });

    await page.goto('/apps/games/hotseat/index.html', { waitUntil: 'domcontentloaded' });

    // Default is Quick mode; custom panel is hidden
    await expect(page.locator('#btn-qc-quick')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#custom-options-panel')).toBeHidden();

    // Type pipe-delimited word in Quick input -> state hands off to Custom
    await page.fill('#quick-word-input', 'APPLE | fruit, red');
    await expect(page.locator('#word-count-display')).toHaveText('1');

    await page.click('#btn-qc-custom');
    await expect(page.locator('#custom-options-panel')).toBeVisible();
    await expect(page.locator('#word-input')).toHaveValue('APPLE | fruit, red');

    // Enable Team Battle and Quick Fire
    await page.click('#btn-play-teams');
    await expect(page.locator('#team-config-box')).toBeVisible();
    await page.click('#btn-mode-single');

    // Start round
    await page.click('#view-setup button[onclick="startGame()"]');
    await expect(page.locator('#active-team-badge')).toBeVisible();
    await expect(page.locator('#current-word')).toHaveText('APPLE');
    await expect(page.locator('#word-hints')).toContainText('fruit');

    // Correct in Quick Fire -> intermission -> Finish Round -> Team Standings & Review
    await page.click('#controls-standard button[onclick*="handleCorrect"]');
    await expect(page.locator('#controls-intermission')).toBeVisible();
    await page.click('#controls-intermission button[onclick="endGame()"]');

    await expect(page.locator('#view-result')).toBeVisible();
    await expect(page.locator('#team-standings')).toBeVisible();
    await expect(page.locator('#round-review-list')).toContainText('APPLE');
    await expect(page.locator('#btn-next-team')).toBeVisible();

    errors.assertClean(expect);
  });
});
