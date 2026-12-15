const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Hangman (hangman)', () => {
  test('word setup, letter guesses, win round, KlassKitSets persistence, and Student View sync', async ({ context }) => {
    await setupTestEnv(context);
    const page = await context.newPage();
    const playerPage = await context.newPage();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await playerPage.emulateMedia({ reducedMotion: 'reduce' });
    const hostErrors = trackErrors(page);
    const playerErrors = trackErrors(playerPage);

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/apps/games/hangman/index.html', { waitUntil: 'domcontentloaded' });
    await playerPage.goto('/apps/games/hangman/index.html?player=1', { waitUntil: 'domcontentloaded' });

    await page.click('#themeBtn');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('#themeBtn');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    await page.fill('#word-list-input', 'CAT, DOG');
    await page.click('#qc-btn-custom');
    await page.locator('#sets-library-slot [data-kk-bar="save"], #sets-library-slot [data-kk-inline-action="save"]').first().click();
    await page.fill('#hangman-save-modal [data-role="name-input"]', 'Animals Set');
    await page.click('#hangman-save-modal [data-role="save-confirm"]');

    await page.click('#teacher-console button:has-text("Start")');
    await expect(page.locator('#game-section')).toBeVisible();
    await expect(playerPage.locator('#word-display')).toBeVisible({ timeout: 10000 });

    // Solve CAT
    for (const ch of ['C', 'A', 'T']) {
      await page.locator(`#keyboard button:has-text("${ch}")`).first().click();
    }
    await expect(page.locator('#next-round-btn')).toBeVisible();
    await expect(playerPage.locator('#word-display')).toContainText('C');

    // Advance to DOG
    await page.click('#next-round-btn');
    await expect(page.locator('#next-round-btn')).toBeHidden();

    hostErrors.assertClean(expect);
    playerErrors.assertClean(expect);
  });
});
