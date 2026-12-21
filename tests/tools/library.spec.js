const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Teacher Library (library)', () => {
  test('theme toggle, filters, bookmarks, reader controls, quick find, and editor guard', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1366, height: 768 });

    await page.goto('/apps/tools/library/index.html', { waitUntil: 'domcontentloaded' });

    // Theme toggle
    await page.click('#themeToggleBtn');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('#themeToggleBtn');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    // Book cards loaded
    await expect(page.locator('#bookGrid .open-reader-btn').first()).toBeVisible({ timeout: 10000 });
    await expect(page.locator('#bookGrid article')).toHaveCount(16);

    // Bookmark + Saved filter
    await page.locator('#bookGrid button[data-action="bookmark"]').first().click();
    await page.locator('#categoryFilters button[data-category="__saved"]').click();
    await expect(page.locator('#bookGrid article')).toHaveCount(1);

    // Category filter & All Books
    await page.locator('#categoryFilters button[data-category="Literature"]').click();
    await expect(page.locator('#bookGrid article')).toHaveCount(3);
    await page.locator('#categoryFilters button[data-category="All"]').click();
    await expect(page.locator('#bookGrid article')).toHaveCount(16);

    // List view toggle
    await page.click('#viewListBtn');
    await expect(page.locator('#bookGrid article').first()).toHaveClass(/is-list/);
    await page.click('#viewGridBtn');

    // Open Reader, mark chapter read, advance chapter, toggle Focus & Serif comfort
    await page.locator('#bookGrid .open-reader-btn').first().click();
    await expect(page.locator('#readerModal')).toBeVisible();
    await expect(page.locator('#paneChapterNumber')).toContainText('Chapter 1');

    await page.click('#markChapterReadBtn');
    await expect(page.locator('#markChapterReadBtn')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#tocReadSummary')).toContainText('1/');

    await page.click('#btnNext');
    await expect(page.locator('#paneChapterNumber')).toContainText('Chapter 2');

    await page.click('#readerSettingsBtn');
    await page.locator('[data-pref-font="serif"]').click();
    await expect(page.locator('#paneContent')).toHaveClass(/is-serif/);
    await page.click('#readerSettingsBtn');

    await page.click('#readerFocusBtn');
    await expect(page.locator('#readerShell')).toHaveClass(/is-focus/);
    await page.click('#readerFocusBtn');

    await page.keyboard.press('Escape');
    await expect(page.locator('#readerModal')).toBeHidden();
    await expect(page.locator('#continueBanner')).toBeVisible();

    // Quick Find Ctrl+K palette jumps straight to a chapter
    await page.keyboard.press('Control+k');
    await expect(page.locator('#searchPaletteModal')).toBeVisible();
    await page.fill('#paletteSearchInput', 'Elizabeth Bennet');
    await expect(page.locator('#paletteResults .lib-palette-item').first()).toContainText('Pride and Prejudice');
    await page.locator('#paletteResults .lib-palette-item').first().click();
    await expect(page.locator('#readerModal')).toBeVisible();
    await expect(page.locator('#readerTitle')).toContainText('Pride and Prejudice');

    // Sandbox user is redirected away from admin-only editor
    await page.goto('/apps/tools/library/editor.html', { waitUntil: 'domcontentloaded' });
    await page.waitForURL('**/hub.html');
    await expect(page.locator('body')).toBeVisible();

    errors.assertClean(expect);
  });

  test('library studio editor loads for admin with live preview, reorder, duplicate, and reader preview', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1366, height: 768 });

    // Stub Supabase admin guard and Quill CDN for offline test execution
    await page.route('**/supabase.js', (route) => route.fulfill({
      status: 200,
      contentType: 'application/javascript',
      body: `
        window.requireAdmin = async () => ({
          user: { id: 'admin-test', email: 'admin@example.test' },
          profile: { role: 'admin', display_name: 'Admin' }
        });
      `,
    }));

    await page.route('**quill.js**', (route) => route.fulfill({
      status: 200,
      contentType: 'application/javascript',
      body: `
        window.Quill = class MockQuill {
          constructor(selector) {
            this.el = document.querySelector(selector);
            this.root = document.createElement('div');
            this.root.className = 'ql-editor';
            this.root.contentEditable = 'true';
            this._handlers = [];
            this.root.addEventListener('input', () => {
              this._handlers.forEach((h) => h());
            });
            if (this.el) this.el.appendChild(this.root);
          }
          on(evt, fn) { if (evt === 'text-change') this._handlers.push(fn); }
          off(evt, fn) { if (evt === 'text-change') this._handlers = this._handlers.filter((h) => h !== fn); }
          getText() { return this.root.textContent || ''; }
          focus() { this.root.focus(); }
        };
      `,
    }));

    await page.goto('/apps/tools/library/editor.html', { waitUntil: 'domcontentloaded' });

    await expect(page.locator('#bookForm')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('#sessionList > div')).toHaveCount(16);

    // Live card preview updates
    await page.fill('#title', 'Demo Guide');
    await expect(page.locator('#liveCardPreview')).toContainText('Demo Guide');

    // Add second chapter and reorder up
    await page.locator('.chapter-row .chap-title').first().fill('First Topic');
    await page.click('#addChapterBtn');
    await expect(page.locator('.chapter-row')).toHaveCount(2);
    await page.locator('.chapter-row .chap-title').nth(1).fill('Second Topic');
    await page.locator('.chapter-row').nth(1).locator('[data-chap-action="up"]').click();
    await expect(page.locator('.chapter-row .chap-title').first()).toHaveValue('Second Topic');

    // Sidebar filter & duplicate
    await page.fill('#sidebarSearchInput', 'Treasure');
    await expect(page.locator('#sessionList > div')).toHaveCount(1);
    await page.fill('#sidebarSearchInput', '');
    await page.locator('#sessionList button[data-action="duplicate"]').first().click();
    await expect(page.locator('#sessionList > div')).toHaveCount(17);

    // In-editor Reader Preview modal
    await page.click('#previewBookBtn');
    await expect(page.locator('#previewModal')).toBeVisible();
    await expect(page.locator('#previewBookTitle')).toContainText('Demo Guide');
    await page.click('#closePreviewBtn');
    await expect(page.locator('#previewModal')).toBeHidden();

    errors.assertClean(expect);
  });
});
