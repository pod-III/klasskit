const { test, expect } = require('@playwright/test');
const { TINY_PNG_DATA_URL, setupTestEnv, trackErrors, assertModernGameChrome } = require('../helpers/test-env');

test.describe('Spell It (spell-the-word)', () => {
  test('solves tiles, Challenge (+Distractors), Bulk Import hints, Clue Image + Listen-Only + Student View, and Retry Missed', async ({ context }) => {
    await setupTestEnv(context);
    const page = await context.newPage();
    const playerPage = await context.newPage();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await playerPage.emulateMedia({ reducedMotion: 'reduce' });
    const hostErrors = trackErrors(page);
    const playerErrors = trackErrors(playerPage);

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/apps/games/spellit/index.html', { waitUntil: 'domcontentloaded' });
    await playerPage.goto('/apps/games/spellit/index.html?player=1', { waitUntil: 'domcontentloaded' });

    await assertModernGameChrome(page, expect, {
      themeBtn: '#themeToggleBtn',
      themeKey: 'theme_spell-the-word',
      restoreLight: true,
    });

    // Bulk Import with hints
    await page.click('#settingsBtn');
    await expect(page.locator('#settingsModal')).toHaveClass(/open/);
    await page.click('#bulkImportBtn');
    await expect(page.locator('#spell-bulk-import')).toHaveClass(/open/);
    await page.fill('#spell-bulk-import-textarea', 'TIGER | Big striped cat\nCAT | Small pet');
    await page.click('#spell-bulk-import [data-role="confirm"]');
    await expect(page.locator('#settingsModal')).not.toHaveClass(/open/);

    // Hint banner shows TIGER's clue
    await expect(page.locator('#clueBanner')).toBeVisible();
    await expect(page.locator('#clueHintText')).toHaveText('Big striped cat');

    // Attach Clue Image for TIGER via KlassKitMediaInput URL modal
    await page.click('#settingsBtn');
    await page.click('#spellImgToggle');
    await expect(page.locator('#spellImgPanel')).toBeVisible();
    await page.click('[data-spell-img-url="TIGER"]');
    await expect(page.locator('#kk-media-url-modal')).toBeVisible();
    await page.fill('#kk-url-modal-input', TINY_PNG_DATA_URL);
    await page.click('#kk-url-modal-confirm');
    await expect(page.locator('[data-spell-img-preview="TIGER"]')).toHaveAttribute('src', TINY_PNG_DATA_URL);
    await page.click('#settingsModal button:has-text("Play This List Now")');

    // Clue image renders on Host AND syncs to Student View
    await expect(page.locator('#clueImage')).toBeVisible();
    await expect(page.locator('#clueImage')).toHaveAttribute('src', TINY_PNG_DATA_URL);
    await expect(playerPage.locator('#clueImage')).toBeVisible({ timeout: 10000 });
    await expect(playerPage.locator('#clueImage')).toHaveAttribute('src', TINY_PNG_DATA_URL);

    // Toggle Listen Only + Challenge Mode inside Settings modal -> verify on stage & Student View
    await page.click('#settingsBtn');
    await expect(page.locator('#settingsModal')).toHaveClass(/open/);
    await page.click('#clueModeToggleBtn');
    await expect(page.locator('#clueBanner')).toBeHidden();
    await expect(playerPage.locator('#clueBanner')).toBeHidden();
    await page.click('#clueModeToggleBtn');
    await page.click('#difficultyToggleBtn');
    await page.click('#settingsModal button:has-text("Play This List Now")');
    await expect(page.locator('#clueBanner')).toBeVisible();
    await expect(page.locator('#lettersContainer .letter-tile')).toHaveCount(7);

    // Use Hint on first letter of TIGER so TIGER counts as assisted/missed
    await page.click('#hintBtn');
    for (const ch of ['I', 'G', 'E', 'R']) {
      await page.locator('#lettersContainer .letter-tile', { hasText: new RegExp(`^${ch}$`) }).first().click();
    }
    await expect(page.locator('#feedbackModal')).toHaveClass(/open/);
    await page.click('#feedbackActionBtn');

    // Now on CAT cleanly solve without hint
    await expect(page.locator('#clueHintText')).toHaveText('Small pet');
    for (const ch of ['C', 'A', 'T']) {
      await page.locator('#lettersContainer .letter-tile', { hasText: new RegExp(`^${ch}$`) }).first().click();
    }
    await expect(page.locator('#feedbackModal')).toHaveClass(/open/);
    await expect(page.locator('#retryMissedBtn')).toBeVisible();

    // Retry Missed Words replays only TIGER (Word 1 of 1)
    await page.click('#retryMissedBtn');
    await expect(page.locator('#progressBadge')).toHaveText('Word 1 of 1');
    await expect(page.locator('#clueHintText')).toHaveText('Big striped cat');

    // Reload and verify custom word list, hint, and clue image persist (do not fall back to default)
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('#progressBadge')).toHaveText('Word 1 of 2');
    await expect(page.locator('#clueHintText')).toHaveText('Big striped cat');
    await expect(page.locator('#clueImage')).toHaveAttribute('src', TINY_PNG_DATA_URL);

    hostErrors.assertClean(expect);
    playerErrors.assertClean(expect);
  });
});
