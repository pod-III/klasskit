import { test, expect } from '@playwright/test';

const TINY_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

async function stubExternalCdns(target) {
  await target.addInitScript(() => {
    localStorage.setItem('kk_mode', 'sandbox');
  });
  await target.route(/^https:\/\/(cdn\.jsdelivr\.net|unpkg\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)\//, (route) => {
    const url = route.request().url();
    if (url.includes('supabase-js')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/javascript',
        body: 'window.supabase = { createClient: () => ({ auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } }) };'
      });
    }
    if (url.includes('lucide')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/javascript',
        body: 'window.lucide = { createIcons: () => {} };'
      });
    }
    return route.fulfill({ status: 200, contentType: 'application/javascript', body: '' });
  });
}

test.describe('Quiz Games Image Feature Handling', () => {
  test('Mystery Tiles: attach image via Visual Cards and render in gameplay modal', async ({ page }) => {
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await stubExternalCdns(page.context());

    await page.goto('/apps/games/mystery-tiles/index.html', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#btn-mode-complex');
    await page.click('#btn-mode-complex');
    await page.waitForSelector('#tab-mode-cards');

    // Keep only 1 question so the board has 1 tile
    await page.fill('#input-questions-text', 'What is this? | Cat');

    // Switch to Visual Cards mode
    await page.click('#tab-mode-cards');
    await expect(page.locator('#pane-cards')).toBeVisible();

    // Click URL button on first question row
    await page.click('[data-card-img-url="0"]');
    await expect(page.locator('#modal-system')).toBeVisible();
    await page.fill('#sys-modal-input', TINY_PNG_DATA_URL);
    await page.click('#sys-modal-actions button:has-text("Save Image")');

    // Thumbnail preview should appear
    const preview = page.locator('[data-card-img-preview="0"]');
    await expect(preview).toBeVisible();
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

    expect(errors).toEqual([]);
  });

  test('Quiz Block: attach image in tile editor and render in play & student view', async ({ context }) => {
    const hostPage = await context.newPage();
    const studentPage = await context.newPage();
    const errors = [];
    hostPage.on('pageerror', (err) => errors.push(err.message));
    studentPage.on('pageerror', (err) => errors.push(err.message));
    await stubExternalCdns(context);
    await hostPage.setViewportSize({ width: 1280, height: 850 });

    await hostPage.goto('/apps/games/quiz-block/index.html', { waitUntil: 'domcontentloaded' });
    await studentPage.goto('/apps/games/quiz-block/index.html?player=1', { waitUntil: 'domcontentloaded' });

    await expect(hostPage.locator('#presets-list button').first()).toBeVisible({ timeout: 15000 });
    await hostPage.locator('#presets-list button').first().click();
    await hostPage.waitForSelector('#game-board button');

    // Enter Design Mode and edit first tile
    await hostPage.click('#btn-edit-toggle');
    await hostPage.locator('#game-board button').first().click();
    await expect(hostPage.locator('#modal-edit')).toBeVisible();

    await hostPage.fill('#edit-img-url', TINY_PNG_DATA_URL);
    await expect(hostPage.locator('#edit-img-preview')).toHaveAttribute('src', TINY_PNG_DATA_URL);
    await hostPage.click('#modal-edit button:text-is("Save")');

    // Exit Design Mode and open the tile in Play Mode
    await hostPage.click('#btn-edit-toggle');
    await hostPage.locator('#game-board button').first().click();

    await expect(hostPage.locator('#modal-play')).toBeVisible();
    await expect(hostPage.locator('#play-image')).toBeVisible();
    await expect(hostPage.locator('#play-image')).toHaveAttribute('src', TINY_PNG_DATA_URL);

    // Student view should also receive and display the image
    await expect(studentPage.locator('#modal-play')).toBeVisible();
    await expect(studentPage.locator('#play-image')).toBeVisible();
    await expect(studentPage.locator('#play-image')).toHaveAttribute('src', TINY_PNG_DATA_URL);

    expect(errors).toEqual([]);
  });

  test('Quiz Maker: attach image to question and render in gameplay & player view', async ({ context }) => {
    const hostPage = await context.newPage();
    const playerPage = await context.newPage();
    const errors = [];
    hostPage.on('pageerror', (err) => errors.push(err.message));
    playerPage.on('pageerror', (err) => errors.push(err.message));
    await stubExternalCdns(context);
    await hostPage.setViewportSize({ width: 1280, height: 850 });

    await hostPage.goto('/apps/games/quiz/index.html', { waitUntil: 'domcontentloaded' });
    await playerPage.goto('/apps/games/quiz/index.html?player=1', { waitUntil: 'domcontentloaded' });

    await hostPage.waitForSelector('#setup-toggle');
    await hostPage.click('#setup-toggle');
    await hostPage.waitForSelector('#questions-editor');
    await hostPage.click('#questions-editor button:has-text("Image URL")');
    await expect(hostPage.locator('#universalInputModal')).toBeVisible();
    await hostPage.fill('#inputModalField', TINY_PNG_DATA_URL);
    await hostPage.click('#inputModalConfirm');

    await expect(hostPage.locator('[data-q-img-preview="0"]')).toBeVisible();

    // Ensure at least one MC option is filled so the question is valid
    await hostPage.locator('#questions-editor input[type="text"]').first().fill('Sample Answer');

    // Exit setup and start quiz
    await hostPage.click('#setup-toggle');
    await hostPage.click('#start-btn');
    await expect(hostPage.locator('#quiz-screen')).toBeVisible();
    await expect(hostPage.locator('#question-image')).toBeVisible();
    await expect(hostPage.locator('#question-image')).toHaveAttribute('src', TINY_PNG_DATA_URL);

    // Player view should also display the image
    await expect(playerPage.locator('#quiz-screen')).toBeVisible();
    await expect(playerPage.locator('#question-image')).toBeVisible();
    await expect(playerPage.locator('#question-image')).toHaveAttribute('src', TINY_PNG_DATA_URL);

    expect(errors).toEqual([]);
  });
});
