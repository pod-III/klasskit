const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Worksheet Maker Smoke Tests (Sandbox Mode)', () => {
  test('loads cleanly, renders builder, adds a question, and switches to A4 preview', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);

    const presetsPromise = page.waitForResponse(
      (res) => res.url().includes('/apps/printables/worksheet-maker/presets.json') && res.status() === 200,
      { timeout: 15000 }
    );
    const response = await page.goto('/apps/printables/worksheet-maker/index.html', { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);
    await presetsPromise;

    await expect(page.locator('#ws-sidebar')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#previewArea')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#previewArea input[data-action="update-ws-title"]')).toBeVisible({ timeout: 15000 });

    await page.locator('#previewArea button[data-action="add-question"][data-type="mcq"]').first().click();
    await expect(page.locator('#ws-summary-pill')).toContainText('1 Qs');

    await page.locator('#previewArea button[data-action="set-view-mode"][data-mode="preview"]').click();
    await expect(page.locator('#print-sheet-container')).toBeVisible();
    await expect(page.locator('#a4-pages-stack .a4-sheet').first()).toBeVisible();

    errors.assertClean(expect, { console: true });
  });
});
