const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Freeze Dance (freeze-dance)', () => {
  test('theme toggle, built-in beat start, instant freeze override, and stop game', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/games/freeze-dance/index.html', { waitUntil: 'domcontentloaded' });

    await page.click('#themeToggleBtn');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('#themeToggleBtn');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    // Built-in beat is ready by default
    await expect(page.locator('#btnStart')).toBeEnabled();
    await page.fill('#studentInput', 'Alice\nBob');

    // Start Freeze Dance -> immersive stage & controls appear
    await page.click('#btnStart');
    await expect(page.locator('#panelGame')).toHaveClass(/is-immersive/);
    await expect(page.locator('#immersiveControls')).not.toHaveClass(/is-hidden/);

    // Instant Freeze toggle via button
    await page.click('#btnManualToggle');
    await expect(page.locator('#manualToggleLabel')).toContainText(/Resume|Unfreeze/i);

    // Stop Game returns to setup with Resume label
    await page.click('#btnStopFloat');
    await expect(page.locator('#panelGame')).not.toHaveClass(/is-immersive/);
    await expect(page.locator('#btnStartLabel')).toHaveText('Resume Freeze Dance');

    errors.assertClean(expect);
  });
});
