const { test, expect } = require('@playwright/test');
const { TINY_PNG_DATA_URL, setupTestEnv, trackErrors, assertModernGameChrome } = require('../helpers/test-env');

test.describe('Flashcards (word-flashcard)', () => {
  test('Timed Drill, 3D Flip Deck + Bulk Import + Practice Missed, Quick Peek, Card Image + Student View, and KlassKitSets', async ({ context }) => {
    await setupTestEnv(context);
    const page = await context.newPage();
    const playerPage = await context.newPage();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await playerPage.emulateMedia({ reducedMotion: 'reduce' });
    const hostErrors = trackErrors(page);
    const playerErrors = trackErrors(playerPage);

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/apps/games/word-flashcard/index.html', { waitUntil: 'domcontentloaded' });
    await playerPage.goto('/apps/games/word-flashcard/index.html?player=1', { waitUntil: 'domcontentloaded' });

    await assertModernGameChrome(page, expect, {
      themeBtn: '#theme-toggle-btn',
      themeKey: 'theme_word-flashcard',
      restoreLight: true,
    });

    // 1. Timed Drill: prep=0, pause (Space), skip (ArrowRight) -> Results
    await page.fill('#word-list-input', 'APPLE, BANANA');
    await page.fill('#prep-time-input', '0');
    await page.fill('#round-duration-input', '25');
    await page.click('#start-game-btn');

    await expect(page.locator('#game-screen')).toBeVisible();
    await expect(page.locator('#game-word')).toHaveText('APPLE');

    await page.keyboard.press('Space');
    await expect(page.locator('#pause-overlay')).not.toHaveClass(/opacity-0/);
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#game-word')).toHaveText('BANANA');
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#results-screen')).toBeVisible();

    // Return to Setup
    await page.click('#restart-game-btn');
    await expect(page.locator('#teacher-console')).toBeVisible();

    // 2. Bulk Import Front | Back + Attach Card Image + Save with KlassKitSets
    await page.click('#bulkImportBtn');
    await expect(page.locator('#wf-bulk-import')).toHaveClass(/open/);
    await page.fill('#wf-bulk-import-textarea', 'SOLAR | Related to the sun\nORBIT | Path around a star');
    await page.click('#wf-bulk-import [data-role="confirm"]');

    await page.click('#wfImgToggle');
    await page.click('[data-wf-img-url="0"]');
    await expect(page.locator('#kk-media-url-modal')).toBeVisible();
    await page.fill('#kk-url-modal-input', TINY_PNG_DATA_URL);
    await page.click('#kk-url-modal-confirm');
    await expect(page.locator('[data-wf-img-preview="0"]')).toHaveAttribute('src', TINY_PNG_DATA_URL);

    // Save deck via KlassKitSets compact bar
    await page.click('[data-kk-bar="save"]');
    await page.fill('#word-flashcard-save-modal [data-role="name-input"]', 'Space Deck');
    await page.click('#word-flashcard-save-modal [data-role="save-confirm"]');

    // 3. 3D Flip Deck + Student View sync + Practice Missed Only
    await page.click('#modeBtnFlip');
    await page.click('#start-game-btn');

    await expect(page.locator('#game-word')).toHaveText('SOLAR');
    await expect(page.locator('#cardFrontImg')).toHaveAttribute('src', TINY_PNG_DATA_URL);
    await expect(playerPage.locator('#cardFrontImg')).toHaveAttribute('src', TINY_PNG_DATA_URL, { timeout: 10000 });

    await page.keyboard.press('Space');
    await expect(page.locator('#flashcard3d')).toHaveClass(/is-flipped/);
    await expect(page.locator('#cardBackText')).toHaveText('Related to the sun');
    await expect(playerPage.locator('#flashcard3d')).toHaveClass(/is-flipped/);

    // Mark Card 1 "Got It", Card 2 "Review Again" -> Results -> Practice Missed Only
    await page.click('#gotItBtn');
    await expect(page.locator('#game-word')).toHaveText('ORBIT');
    await page.click('#reviewAgainBtn');
    await expect(page.locator('#results-screen')).toBeVisible();
    await expect(page.locator('#practiceMissedBtn')).toBeVisible();

    await page.click('#practiceMissedBtn');
    await expect(page.locator('#word-counter-badge')).toHaveText('1 / 1');
    await expect(page.locator('#game-word')).toHaveText('ORBIT');

    // 4. Quick Peek mode flashes then covers with #peekCurtain, then reveals on Space
    await page.click('#setupNavBtn');
    await page.click('#modeBtnPeek');
    await page.selectOption('#peek-duration-select', '500');
    await page.click('#start-game-btn');

    await expect(page.locator('#peekCurtain')).toBeHidden();
    await expect(page.locator('#peekCurtain')).toBeVisible({ timeout: 2500 });
    await page.keyboard.press('Space');
    await expect(page.locator('#peekCurtain')).toBeHidden();

    // 5. Reload verifies KlassKitSets saved deck + Front | Back + image persist
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('#word-list-input')).toHaveValue(/SOLAR \| Related to the sun/);
    await page.click('#wfImgToggle');
    await expect(page.locator('[data-wf-img-preview="0"]')).toHaveAttribute('src', TINY_PNG_DATA_URL);

    hostErrors.assertClean(expect);
    playerErrors.assertClean(expect);
  });
});
