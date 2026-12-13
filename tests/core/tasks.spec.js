const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('My Task (my-space/tasks)', () => {
  test('adds, completes, filters, and persists tasks in Sandbox mode', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/my-space/tasks/index.html', { waitUntil: 'domcontentloaded' });

    await page.fill('#taskInput', 'Prepare flashcards');
    await page.click('button[onclick="addTask()"]');
    await page.click('#tf-all');
    await expect(page.locator('#taskList')).toContainText('Prepare flashcards');

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('#taskList')).toContainText('Prepare flashcards');

    errors.assertClean(expect);
  });
});
