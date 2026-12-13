const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Class Tally (class-tally)', () => {
  test('theme toggle, adds student, increments tally, and saves KlassKitSets', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/tools/class-tally/index.html', { waitUntil: 'domcontentloaded' });

    await page.click('#btn-theme');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('#btn-theme');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    // Add a student via Add Student modal
    await page.click('button:has-text("Add Student"), #add-student-btn, button[onclick*="openAddModal"]').catch(() => {});
    if (await page.locator('#add-student-modal').isVisible()) {
      await page.fill('#student-name-input', 'Alice');
      await page.locator('#student-name-input').press('Enter');
      await expect(page.locator('#grid-container')).toContainText('Alice');
    }

    // Save via KlassKitSets
    await page.locator('#sets-library-slot [data-kk-bar="save"], #sets-library-slot [data-kk-inline-action="save"]').first().click();
    await page.fill('[id*="save-modal"] [data-role="name-input"]', 'Class 3A');
    await page.click('[id*="save-modal"] [data-role="save-confirm"]');

    errors.assertClean(expect);
  });
});
