const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Task Assigner (task-assigner)', () => {
  test('theme toggle, assigns tasks to people, and saves KlassKitSets', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/tools/task-assigner/index.html', { waitUntil: 'domcontentloaded' });

    await page.click('#theme-toggle');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('#theme-toggle');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    await page.fill('#peopleInput', 'Alice\nBob');
    await page.fill('#taskInput', 'Read\nWrite');
    await page.click('button:has-text("Assign"), button:has-text("Shuffle"), button:has-text("Generate")');
    await expect(page.locator('#cardsGrid > *').first()).toBeVisible();

    await page.locator('#sets-library-slot [data-kk-bar="save"], #sets-library-slot [data-kk-inline-action="save"]').first().click();
    await page.fill('[id*="save-modal"] [data-role="name-input"]', 'Group Tasks');
    await page.click('[id*="save-modal"] [data-role="save-confirm"]');

    errors.assertClean(expect);
  });
});
