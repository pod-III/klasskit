const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Flashcard Displayer (fc-play)', () => {
  test('adds cards, toggles spread/grid & hide/show all, saves KlassKitSets, and syncs Student View', async ({ context }) => {
    await setupTestEnv(context, { storage: { 'kk_fc-play_mode': 'custom' } });
    const page = await context.newPage();
    const playerPage = await context.newPage();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await playerPage.emulateMedia({ reducedMotion: 'reduce' });
    const hostErrors = trackErrors(page);
    const playerErrors = trackErrors(playerPage);

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/apps/games/fc-play/index.html', { waitUntil: 'domcontentloaded' });
    await playerPage.goto('/apps/games/fc-play/index.html?player=1', { waitUntil: 'domcontentloaded' });

    // Add cards via batch input or word input
    await page.fill('#word-input', 'APPLE');
    await page.locator('#word-input').press('Enter');
    await expect(page.locator('#card-count')).not.toHaveText('0');

    // Toggle layout & visibility
    await page.click('#btn-grid');
    await page.click('#btn-hide-all');
    await page.click('#btn-show-all');

    // Save via KlassKitSets
    await page.locator('#sets-library-slot [data-kk-bar="save"], #sets-library-slot [data-kk-inline-action="save"]').first().click();
    await page.fill('[id*="save-modal"] [data-role="name-input"]', 'Desk Cards');
    await page.click('[id*="save-modal"] [data-role="save-confirm"]');

    // Student View receives cards in grid mode
    await expect(playerPage.locator('#grid-board')).toBeVisible({ timeout: 10000 });
    await expect(playerPage.locator('#grid-board')).toContainText('APPLE');

    hostErrors.assertClean(expect);
    playerErrors.assertClean(expect);
  });
});
