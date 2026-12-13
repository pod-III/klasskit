const { test, expect } = require('@playwright/test');
const { TINY_PNG_DATA_URL, setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Mystery Tiles (mystery-tiles)', () => {
  test('attach image via Visual Cards, preserve on empty URL save, and render in host & player view', async ({ context }) => {
    await setupTestEnv(context);
    const page = await context.newPage();
    const playerPage = await context.newPage();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await playerPage.emulateMedia({ reducedMotion: 'reduce' });
    const hostErrors = trackErrors(page);
    const playerErrors = trackErrors(playerPage);

    await page.goto('/apps/games/mystery-tiles/index.html', { waitUntil: 'domcontentloaded' });
    await playerPage.goto('/apps/games/mystery-tiles/index.html?player=1', { waitUntil: 'domcontentloaded' });

    await page.waitForSelector('#btn-mode-complex');
    await page.click('#btn-mode-complex');
    await page.waitForSelector('#tab-mode-cards');

    // Keep only 1 question so the board has 1 tile
    await page.fill('#input-questions-text', 'What is this? | Cat');

    // Switch to Visual Cards mode
    await page.click('#tab-mode-cards');
    await expect(page.locator('#pane-cards')).toBeVisible();

    // Click URL button on first question row -> unified #kk-media-url-modal
    await page.click('[data-card-img-url="0"]');
    await expect(page.locator('#kk-media-url-modal')).toBeVisible();
    await page.fill('#kk-url-modal-input', TINY_PNG_DATA_URL);
    await page.click('#kk-url-modal-confirm');

    // Thumbnail preview should appear
    const preview = page.locator('[data-card-img-preview="0"]');
    await expect(preview).toBeVisible();
    await expect(preview).toHaveAttribute('src', TINY_PNG_DATA_URL);

    // Reopen URL modal on data: image and click Save with empty input -> should NOT delete uploaded image
    await page.click('[data-card-img-url="0"]');
    await expect(page.locator('#kk-media-url-modal')).toBeVisible();
    await expect(page.locator('#kk-url-modal-input')).toHaveValue('');
    await page.click('#kk-url-modal-confirm');
    await expect(preview).toHaveAttribute('src', TINY_PNG_DATA_URL);

    // Start game with 0 traps & 0 gifts so every tile is a question
    await page.fill('#input-traps', '0');
    await page.fill('#input-gifts', '0');
    await page.click('#btn-start-game');

    await expect(page.locator('#view-game')).toBeVisible();
    await page.locator('#tiles-grid button').first().click();

    await expect(page.locator('#modal-tile')).toBeVisible();
    const modalImg = page.locator('#modal-tile-q-img');
    await expect(modalImg).toBeVisible();
    await expect(modalImg).toHaveAttribute('src', TINY_PNG_DATA_URL);

    // Player window should also display the question image
    await expect(playerPage.locator('#modal-tile')).toBeVisible({ timeout: 10000 });
    await expect(playerPage.locator('#modal-tile-q-img')).toBeVisible();
    await expect(playerPage.locator('#modal-tile-q-img')).toHaveAttribute('src', TINY_PNG_DATA_URL);

    hostErrors.assertClean(expect);
    playerErrors.assertClean(expect);
  });
});
