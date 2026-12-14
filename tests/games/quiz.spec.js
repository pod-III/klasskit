const { test, expect } = require('@playwright/test');
const { TINY_PNG_DATA_URL, setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Quiz Maker (quiz)', () => {
  test('attach image via URL modal, preserve across question type switch, and render in host & player view', async ({ context }) => {
    await setupTestEnv(context);
    const hostPage = await context.newPage();
    const playerPage = await context.newPage();
    await hostPage.emulateMedia({ reducedMotion: 'reduce' });
    await playerPage.emulateMedia({ reducedMotion: 'reduce' });
    const hostErrors = trackErrors(hostPage);
    const playerErrors = trackErrors(playerPage);

    await hostPage.setViewportSize({ width: 1280, height: 850 });
    await hostPage.goto('/apps/games/quiz/index.html', { waitUntil: 'domcontentloaded' });
    await playerPage.goto('/apps/games/quiz/index.html?player=1', { waitUntil: 'domcontentloaded' });

    await hostPage.waitForSelector('#setup-toggle');
    await hostPage.click('#setup-toggle');
    await hostPage.waitForSelector('#questions-editor');
    await hostPage.click('#questions-editor button:has-text("Image Link")');
    await expect(hostPage.locator('#kk-media-url-modal')).toBeVisible();
    await hostPage.fill('#kk-url-modal-input', TINY_PNG_DATA_URL);
    await hostPage.click('#kk-url-modal-confirm');

    await expect(hostPage.locator('[data-q-img-preview="0"]')).toBeVisible();

    // Switch question type from mc to tf -> image must be preserved
    await hostPage.locator('#questions-editor select.type-select').first().selectOption('tf');
    await expect(hostPage.locator('[data-q-img-preview="0"]')).toBeVisible();
    await expect(hostPage.locator('[data-q-img-preview="0"]')).toHaveAttribute('src', TINY_PNG_DATA_URL);

    // Exit setup and start quiz (image-only T/F question is valid!)
    await hostPage.click('#setup-toggle');
    await hostPage.click('#start-btn');
    await expect(hostPage.locator('#quiz-screen')).toBeVisible();
    await expect(hostPage.locator('#question-image')).toBeVisible();
    await expect(hostPage.locator('#question-image')).toHaveAttribute('src', TINY_PNG_DATA_URL);

    // Player view should also display the image
    await expect(playerPage.locator('#quiz-screen')).toBeVisible();
    await expect(playerPage.locator('#question-image')).toBeVisible();
    await expect(playerPage.locator('#question-image')).toHaveAttribute('src', TINY_PNG_DATA_URL);

    hostErrors.assertClean(expect);
    playerErrors.assertClean(expect);
  });
});
