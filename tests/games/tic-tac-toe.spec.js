const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors, assertModernGameChrome } = require('../helpers/test-env');

test.describe('Tic-Tac-Toe (tic-tac-toe)', () => {
  test('theme toggle, 3x3/5x5 grid sizes, X/O moves, win detection, and board reset', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/games/tictactoe/index.html', { waitUntil: 'domcontentloaded' });

    await assertModernGameChrome(page, expect, {
      themeBtn: '#theme-btn',
      themeKey: 'theme_tic-tac-toe',
      restoreLight: true,
    });

    // Switch grid sizes 5x5 -> 3x3 inside the slide-over Settings drawer
    await page.click('#setup-btn');
    await page.click('#btn-size-5');
    await expect(page.locator('#win-desc')).toContainText('4');
    await page.click('#btn-size-3');
    await expect(page.locator('#win-desc')).toContainText('3');
    await page.click('#controls button[aria-label="Close Settings"]');
    await expect(page.locator('#game-grid > *')).toHaveCount(9);

    // Play out top-row win for X: (0,0), (1,0), (0,1), (1,1), (0,2)
    const cells = page.locator('#game-grid > *');
    await cells.nth(0).click(); // X
    await cells.nth(3).click(); // O
    await cells.nth(1).click(); // X
    await cells.nth(4).click(); // O
    await cells.nth(2).click(); // X wins!

    await expect(page.locator('#score-x-top')).toHaveText('1');
    await expect(page.locator('#round-result-bar')).toBeVisible();
    await page.click('#floating-action-btn');
    await expect(cells.nth(0)).not.toHaveClass(/is-taken/);
    await expect(cells.nth(0)).toHaveText('1');

    errors.assertClean(expect);
  });
});
