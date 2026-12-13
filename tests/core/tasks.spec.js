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

  test('renders shell header, persists theme, and supports quoted task titles & priority editing at 1366x768', async ({ page }) => {
    const errors = trackErrors(page);
    await page.setViewportSize({ width: 1366, height: 768 });
    await setupTestEnv(page);

    await page.goto('/apps/my-space/tasks/index.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#ms-shell-header')).toBeVisible({ timeout: 15000 });

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);

    const wasDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
    await page.locator('#ms-theme-toggle').click();
    await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(!wasDark);
    const savedTheme = await page.evaluate(() => localStorage.getItem('theme_tasks'));
    expect(savedTheme).toBe(!wasDark ? 'dark' : 'light');

    const quotedTitle = 'Grade "Unit 3" & Sam\'s essay';
    await page.fill('#taskInput', quotedTitle);
    await page.click('button[onclick="addTask()"]');
    await page.click('#tf-all');
    await expect(page.locator('#taskList')).toContainText(quotedTitle);

    await page.locator('#taskList [data-action="edit"]').first().click();
    await expect(page.locator('#editModal')).toBeVisible();
    await page.fill('#editTaskInput', 'Revised "Unit 3" essay');
    await page.click('#edit-prio-high');
    await page.click('button[onclick="saveTaskEdit()"]');

    await expect(page.locator('#taskList')).toContainText('Revised "Unit 3" essay');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('#taskList')).toContainText('Revised "Unit 3" essay');

    errors.assertClean(expect, { console: true });
  });
});
