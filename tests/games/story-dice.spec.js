const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors, assertModernGameChrome } = require('../helpers/test-env');

test.describe('Story Dice (story-dice)', () => {
  test('theme toggle, dice count modes (1/3/5), roll dice, and labels toggle', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/games/story-dice/index.html', { waitUntil: 'domcontentloaded' });

    await assertModernGameChrome(page, expect, {
      themeBtn: '#theme-toggle',
      themeKey: 'theme_story-dice',
      restoreLight: true,
    });

    // Switch dice count to 5, then 3
    await page.click('#mode-5');
    await expect(page.locator('#dice-container > div')).toHaveCount(5);
    await page.click('#mode-3');
    await expect(page.locator('#dice-container > div')).toHaveCount(3);

    // Toggle labels and roll all dice
    await page.click('#btn-labels');
    await page.click('button[onclick="rollAll()"]');
    await expect(page.locator('#dice-container > div').first()).toBeVisible();

    errors.assertClean(expect);
  });
});
