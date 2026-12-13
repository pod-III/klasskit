const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors, assertModernGameChrome } = require('../helpers/test-env');

test.describe('Who Is It? (guess-who)', () => {
  test('theme sync, identity pick, card flipping, undo, inspect zoom, prompts, and reload persistence', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/games/guess-who/index.html', { waitUntil: 'domcontentloaded' });

    // Pick modal opens on fresh session; pick Alex
    await expect(page.locator('#pick-modal')).toBeVisible();
    await page.click('#pick-grid button:has-text("Alex")');
    await expect(page.locator('#pick-modal')).toBeHidden();
    await expect(page.locator('#my-character-display')).toContainText('Alex');

    await assertModernGameChrome(page, expect, {
      themeBtn: '#themeToggleBtn',
      themeKey: 'theme_guess-who',
      restoreLight: true,
    });

    // Toggle secret card visibility (Hide / Peek)
    await page.click('#toggleSecretBtn');
    await expect(page.locator('#my-character-display')).toHaveClass(/secret-hidden/);
    await page.click('#toggleSecretBtn');
    await expect(page.locator('#my-character-display')).not.toHaveClass(/secret-hidden/);

    // Flip 2 cards down and verify remaining count updates 24 -> 22
    await expect(page.locator('#remaining-count')).toHaveText('24');
    await page.locator('#card-grid .char-card').nth(1).click(); // Sarah
    await page.locator('#card-grid .char-card').nth(2).click(); // Jordan
    await expect(page.locator('#remaining-count')).toHaveText('22');

    // Undo flips Jordan back up -> 23
    await page.click('#undoBtn');
    await expect(page.locator('#remaining-count')).toHaveText('23');

    // Inspect zoom modal on Chris (index 4)
    await page.locator('#card-grid .char-card').nth(4).locator('.char-zoom-btn').click({ force: true });
    await expect(page.locator('#inspect-modal')).toBeVisible();
    await expect(page.locator('#inspect-name')).toHaveText('Chris');
    await page.click('#inspect-flip-btn');
    await expect(page.locator('#inspect-modal')).toBeHidden();
    await expect(page.locator('#remaining-count')).toHaveText('22');

    // Open ESL Prompts modal and trigger a question
    await page.click('#promptsToggleBtn');
    await expect(page.locator('#prompts-modal')).toBeVisible();
    await page.locator('#prompts-list button').first().click();
    await expect(page.locator('#question-count')).toHaveText('1');
    await page.click('#prompts-modal button[aria-label="Close prompts"]');

    // Reload verifies secret card & eliminated count persist in Sandbox Mode
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('#pick-modal')).toBeHidden();
    await expect(page.locator('#my-character-display')).toContainText('Alex');
    await expect(page.locator('#remaining-count')).toHaveText('22');
    await expect(page.locator('#question-count')).toHaveText('1');

    errors.assertClean(expect);
  });
});
