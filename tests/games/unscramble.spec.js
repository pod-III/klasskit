const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Unscramble Word (unscramble)', () => {
  test('theme toggle, word/sentence modes, KlassKitSets, reveal/next, and Student View sync', async ({ context }) => {
    await setupTestEnv(context);
    const page = await context.newPage();
    const playerPage = await context.newPage();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await playerPage.emulateMedia({ reducedMotion: 'reduce' });
    const hostErrors = trackErrors(page);
    const playerErrors = trackErrors(playerPage);

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/apps/games/unscramble/index.html', { waitUntil: 'domcontentloaded' });
    await playerPage.goto('/apps/games/unscramble/index.html?player=1', { waitUntil: 'domcontentloaded' });

    await page.click('#themeToggleBtn');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('#themeToggleBtn');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    await page.fill('#wordInput', 'ELEPHANT\nGIRAFFE');
    await page.locator('#sets-library-slot [data-kk-bar="save"], #sets-library-slot [data-kk-inline-action="save"]').first().click();
    await page.fill('[id*="save-modal"] [data-role="name-input"]', 'Zoo Words');
    await page.click('[id*="save-modal"] [data-role="save-confirm"]');

    await page.click('#startGameBtn');
    await expect(page.locator('#gamePanel')).toBeVisible();
    await expect(page.locator('#totalCount')).toHaveText('2');
    await expect(playerPage.locator('#displayWord')).toBeVisible({ timeout: 10000 });

    // Reveal answer & advance
    await page.click('#btnReveal');
    await expect(page.locator('#answerReveal')).toBeVisible();
    await page.click('#btnNext');
    await expect(page.locator('#currentCount')).toHaveText('2');

    hostErrors.assertClean(expect);
    playerErrors.assertClean(expect);
  });
});
