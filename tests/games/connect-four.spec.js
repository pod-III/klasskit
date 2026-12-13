const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Four in a Row (connect-four)', () => {
  test('setup teams, disc drops, undo, win detection, and board reset', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/games/connect-four/index.html', { waitUntil: 'domcontentloaded' });

    // Setup modal starts open on first load; enter team names and start
    await expect(page.locator('#setup-modal')).toBeVisible();
    await page.fill('#input-p1', 'Red Fox');
    await page.fill('#input-p2', 'Blue Jay');
    await page.click('#setup-modal button:has-text("START")');
    await expect(page.locator('#setup-modal')).toBeHidden();

    await expect(page.locator('#p1-name-display')).toHaveText('Red Fox');
    await expect(page.locator('#p2-name-display')).toHaveText('Blue Jay');

    // Drop alternating discs: P1 in col 0 (4 times) vs P2 in col 1 (3 times) -> P1 wins!
    const col0 = page.locator('#game-grid > div').nth(0);
    const col1 = page.locator('#game-grid > div').nth(1);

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

    await expect(page.locator('#winner-modal')).toBeVisible();
    await expect(page.locator('#winner-name')).toContainText(/Red Fox/i);
    await expect(page.locator('#p1-score')).toHaveText('1');

    await page.click('#winner-modal button:has-text("PLAY AGAIN")');
    await expect(page.locator('#winner-modal')).toBeHidden();

    errors.assertClean(expect);
  });
});
