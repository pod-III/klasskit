const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors, assertModernGameChrome } = require('../helpers/test-env');

test.describe('Secret Code', () => {
  test('theme sync, starter mission, interactive decoding, hint, reveal, bulk import, and KlassKitSets', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/games/secret-code/index.html', { waitUntil: 'domcontentloaded' });

    await assertModernGameChrome(page, expect, {
      themeBtn: '#themeToggleBtn',
      themeKey: 'theme_secret-code',
      restoreLight: true,
    });

    // Master Decoder Key is visible by default, and Hide Key toggles it
    await expect(page.locator('#decoderContent')).not.toHaveClass(/is-hidden-key/);
    await page.click('#toggleDecoderBtn');
    await expect(page.locator('#decoderContent')).toHaveClass(/is-hidden-key/);
    await page.click('#toggleDecoderBtn');
    await expect(page.locator('#decoderContent')).not.toHaveClass(/is-hidden-key/);

    // Load "Classroom Basics" starter mission from empty state
    await page.click('#empty-starter-pills button:has-text("Classroom Basics")');
    await expect(page.locator('#roundIndicator')).toHaveText('1 / 3');
    // "HELLO WORLD" has 10 letter slots
    await expect(page.locator('#puzzleContainer .decode-input')).toHaveCount(10);

    // Hint fills in the first letter ('H')
    await page.click('#hintBtn');
    await expect(page.locator('#puzzleContainer .decode-input').first()).toHaveValue('H');
    await expect(page.locator('#puzzleContainer .decode-input').first()).toHaveClass(/is-correct/);

    // Reveal & Next Mission
    await page.click('#revealBtn');
    await expect(page.locator('#answerContainer')).toBeVisible();
    await expect(page.locator('#revealedText')).toHaveText('HELLO WORLD');

    await page.click('#nextWordBtn');
    await expect(page.locator('#roundIndicator')).toHaveText('2 / 3');

    // Open Setup Drawer, test Bulk Import & KlassKitSets save
    await page.click('#setupToggleBtn');
    await expect(page.locator('#controls')).not.toHaveClass(/is-collapsed/);

    await page.click('#controls button:has-text("Bulk Import")');
    await expect(page.locator('#secret-code-bulk-import')).toHaveClass(/open/);
    await page.fill('#secret-code-bulk-import-textarea', 'APPLE\nBANANA');
    await page.click('#secret-code-bulk-import [data-role="confirm"]');
    await expect(page.locator('#secret-code-bulk-import')).not.toHaveClass(/open/);

    await expect(page.locator('#roundIndicator')).toHaveText('1 / 2');
    await expect(page.locator('#puzzleContainer .decode-input')).toHaveCount(5);

    // Save set in KlassKitSets
    await page.click('#setupToggleBtn');
    await page.locator('[data-kk-bar="save"]').click();
    await page.fill('#secret-code-save-modal [data-role="name-input"]', 'Fruit Cipher');
    await page.click('#secret-code-save-modal [data-role="save-confirm"]');
    await expect(page.locator('[data-kk-bar="rename"]')).toContainText('Fruit Cipher');

    errors.assertClean(expect);
  });
});
