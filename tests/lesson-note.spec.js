const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('./helpers/test-env');

test.describe('Lesson Note Smoke Tests (Sandbox Mode)', () => {
  test('loads cleanly with zero console errors and renders the main editor', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);

    const response = await page.goto('/apps/tools/lesson-note/index.html', { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);

    await expect(page.locator('#topBar')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#sidebar')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#editorMain')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#noteTitle')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#note-toolbar .ql-toolbar')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#editor-container .ql-editor')).toBeVisible({ timeout: 15000 });

    await expect(page.locator('#notesCountBadge')).toHaveText('1', { timeout: 15000 });

    await page.locator('#noteTitle').fill('Smoke Test Lesson');
    await page.locator('#editor-container .ql-editor').click();
    await page.keyboard.type('Hello KlassKit');

    await expect(page.locator('#noteTitle')).toHaveValue('Smoke Test Lesson');
    await expect(page.locator('#editor-container .ql-editor')).toContainText('Hello KlassKit');

    errors.assertClean(expect, { console: true });
  });
});
