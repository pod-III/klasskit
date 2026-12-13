const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Scoreboard (scorecounter)', () => {
  test('theme toggle, step size & display modes, and team score increment', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/tools/scorecounter/index.html', { waitUntil: 'domcontentloaded' });

    await page.click('#themeBtn');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('#themeBtn');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    await expect(page.locator('#scoreGrid > *').first()).toBeVisible();
    await page.click('button[onclick="toggleSettings()"]');
    await expect(page.locator('#settingsPanel')).toBeVisible();
    await page.click('#step-5');
    await page.locator('#scoreGrid button[onclick*=", 1)"]').first().click();
    await expect(page.locator('#scoreGrid > *').first()).toContainText('5');

    // Switch to stars mode
    await page.click('#mode-stars');

    errors.assertClean(expect);
  });
});
