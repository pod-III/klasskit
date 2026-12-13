const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Reveal Pic (reveal-picture-game) Modernization', () => {
  test('card-match mode selection, setup modal, maximized stage, 6 modes, state persistence & Student View sync', async ({ context }) => {
    await setupTestEnv(context);
    const page = await context.newPage();
    const playerPage = await context.newPage();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await playerPage.emulateMedia({ reducedMotion: 'reduce' });
    const hostErrors = trackErrors(page);
    const playerErrors = trackErrors(playerPage);

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/apps/games/reveal-picture-game/index.html', { waitUntil: 'domcontentloaded' });
    await playerPage.goto('/apps/games/reveal-picture-game/index.html?player=1', { waitUntil: 'domcontentloaded' });

    // 1. Boots into Mode Selection Screen (Card Match pattern) with all 6 mode cards
    await expect(page.locator('#mode-selection')).toBeVisible();
    await expect(page.locator('[data-mode-card]')).toHaveCount(6);
    await expect(page.locator('#modes-btn')).toHaveClass(/is-hidden/);

    // 2. Click Tile Reveal card -> enters maximized #game-board
    await page.click('[data-mode-card="tiles"]');
    await expect(page.locator('#mode-selection')).toHaveClass(/is-hidden/);
    await expect(page.locator('#game-board')).toBeVisible();
    await expect(page.locator('#modes-btn')).not.toHaveClass(/is-hidden/);

    const stageBox = await page.locator('#picture-stage').boundingBox();
    expect(stageBox.width).toBeGreaterThan(1100);
    expect(stageBox.height).toBeGreaterThan(580);

    // 3. Starter pack loads automatically (1 / 6) & syncs to Student View
    await expect(page.locator('#round-display')).toHaveText('1 / 6');
    await expect(page.locator('#tile-grid .tile')).toHaveCount(16);
    await expect(playerPage.locator('#student-round-display')).toHaveText('1 / 6');
    await expect(playerPage.locator('#tile-grid .tile')).toHaveCount(16);

    // 4. Click a tile and verify remaining count updates
    await page.locator('#tile-grid .tile').first().click();
    await expect(page.locator('#hud-value')).toHaveText('15');
    await expect(playerPage.locator('#tile-grid .tile.revealed')).toHaveCount(1);

    // 5. Return to Modes screen & switch across all 6 modes cleanly
    for (const mode of ['zoom', 'blur', 'pixel', 'spotlight', 'silhouette', 'tiles']) {
      await page.click('#modes-btn');
      await expect(page.locator('#mode-selection')).toBeVisible();
      await page.click(`[data-mode-card="${mode}"]`);
      await expect(page.locator('#game-board')).toBeVisible();
      if (mode === 'tiles') {
        await expect(page.locator('#tile-grid')).toBeVisible();
      } else {
        await expect(page.locator('#tile-grid')).not.toBeVisible();
        await expect(playerPage.locator('#tile-grid')).not.toBeVisible();
      }
    }

    // 6. Open & close Setup Modal
    await page.click('#setup-btn');
    await expect(page.locator('#setup-modal')).toHaveClass(/is-open/);
    await page.click('[data-setup-tab="images"]');
    await expect(page.locator('#tab-images')).toBeVisible();
    await page.click('#setup-modal button:has-text("Play Now")');
    await expect(page.locator('#setup-modal')).not.toHaveClass(/is-open/);

    // 7. Reveal full picture -> Answer banner shows 'Lion' on both Host & Student View
    await page.click('#reveal-all-btn');
    await expect(page.locator('#answer-banner')).toBeVisible();
    await expect(page.locator('#answer-banner-text')).toHaveText('Lion');
    await expect(playerPage.locator('#answer-banner')).toBeVisible();
    await expect(playerPage.locator('#answer-banner-text')).toHaveText('Lion');

    // 8. Team scoreboard +1 & Page state persistence across reload
    const team1Score = page.locator('#team-scoreboard > div').first().locator('span');
    await expect(team1Score).toHaveText('0');
    await page.locator('#team-scoreboard > div').first().locator('button:has-text("+")').click();
    await expect(team1Score).toHaveText('1');

    await page.click('#modes-btn');
    await page.click('[data-mode-card="pixel"]');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('[data-mode-card="pixel"]')).toHaveClass(/is-current/);
    await page.click('[data-mode-card="pixel"]');
    await expect(page.locator('#team-scoreboard > div').first().locator('span')).toHaveText('1');

    // 9. Legacy URL redirect jumps straight into #game-board in zoom mode
    await page.goto('/apps/games/reveal-picture-game/pages/zoom.html', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/mode=zoom/);
    await expect(page.locator('#game-board')).toBeVisible();
    await expect(page.locator('#header-mode-pill')).toHaveText('Zoom Out');

    hostErrors.assertClean(expect);
    playerErrors.assertClean(expect);
  });
});
