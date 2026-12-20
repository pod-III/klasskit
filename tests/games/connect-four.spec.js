const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Four in a Row (connect-four)', () => {
  test('setup teams, disc drops, undo, win detection, and board reset', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/games/connect-four/index.html', { waitUntil: 'domcontentloaded' });

    // Settings modal starts closed so the board dominates the stage; open Settings to rename teams
    await expect(page.locator('#setup-modal')).toBeHidden();
    await page.click('#setup-btn');
    await expect(page.locator('#setup-modal')).toBeVisible();
    await page.fill('#input-p1', 'Red Fox');
    await page.fill('#input-p2', 'Blue Jay');
    await page.click('#apply-settings-btn');
    await expect(page.locator('#setup-modal')).toBeHidden();

    await expect(page.locator('#p1-name-display')).toHaveText('Red Fox');
    await expect(page.locator('#p2-name-display')).toHaveText('Blue Jay');

    // Drop alternating discs: P1 in col 0 (4 times) vs P2 in col 1 (3 times) -> P1 wins!
    const col0 = page.locator('#col-bar button[data-col="0"]');
    const col1 = page.locator('#col-bar button[data-col="1"]');

    await col0.click();
    await expect(page.locator('#status-text')).toContainText(/Blue Jay/i);

    // Test Undo restores turn back to Red Fox
    await page.click('#undo-btn');
    await expect(page.locator('#status-text')).toContainText(/Red Fox/i);

    // Play out vertical 4-in-a-row for Red Fox in col 0
    await col0.click(); // P1
    await col1.click(); // P2
    await col0.click(); // P1
    await col1.click(); // P2
    await col0.click(); // P1
    await col1.click(); // P2
    await col0.click(); // P1 wins!

    await expect(page.locator('#result-modal')).toBeVisible();
    await expect(page.locator('#result-title')).toContainText(/Red Fox/i);
    await expect(page.locator('#p1-score')).toHaveText('1');

    await page.click('#play-again-btn');
    await expect(page.locator('#result-modal')).toBeHidden();

    errors.assertClean(expect);
  });
});
