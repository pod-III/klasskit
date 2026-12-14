const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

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

  test('supports table right-click editing, .md editor mode, pinning notes, and minimizing/reordering folders', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);

    await page.goto('/apps/tools/lesson-note/index.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#editor-container .ql-editor')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#notesCountBadge')).toHaveText('1', { timeout: 15000 });

    // 1. Table: clicking a cell does NOT show #table-toolbar; right-clicking opens #tableContextMenu
    await page.evaluate(() => {
      const editor = document.querySelector('#editor-container .ql-editor');
      editor.innerHTML = '<table><tbody><tr><td>A1</td><td>B1</td></tr><tr><td>A2</td><td>B2</td></tr></tbody></table>';
      window.__lastTableAction = null;
      const tableMod = window.app.quill.getModule('table');
      tableMod.insertRowBelow = () => { window.__lastTableAction = 'insertRowBelow'; };
    });
    const firstCell = page.locator('#editor-container .ql-editor td').first();
    await expect(firstCell).toBeVisible();
    await firstCell.click();
    await expect(page.locator('#table-toolbar')).toBeHidden();

    await firstCell.click({ button: 'right' });
    await expect(page.locator('#tableContextMenu')).toBeVisible();
    await page.locator('#tableContextMenu [data-t-act="insertRowBelow"]').click();
    await expect(page.locator('#tableContextMenu')).toBeHidden();
    const tableActionCalled = await page.evaluate(() => window.__lastTableAction);
    expect(tableActionCalled).toBe('insertRowBelow');

    // 2. Markdown (.md) editor mode + live preview + round-trip to Rich Text (including tables, indented bullets & image links)
    await page.locator('#modeMdBtn').click();
    await expect(page.locator('#mdEditorTextarea')).toBeVisible();
    await page.locator('#mdEditorTextarea').fill('# Lesson Plan\n\n#### Sub-heading\n\nUse `my_var_name` and ==highlight== with ***bold italic***.\n\n> [!NOTE]\n> Classroom reminder\n\n```js\nconst a = 1;\n```\n\n- [x] Warm up\n- [ ] Speaking\n  - Sub-item\n\n![Diagram](https://example.com/diagram.png "Class Diagram")\n\n| Col A | Col B |\n| :--- | ---: |\n| 1 | 2 |');
    await page.locator('#mdPreviewToggleBtn').click();
    await expect(page.locator('#mdPreviewPane h1')).toContainText('Lesson Plan');
    await expect(page.locator('#mdPreviewPane h4')).toContainText('Sub-heading');
    await expect(page.locator('#mdPreviewPane code').first()).toContainText('my_var_name');
    await expect(page.locator('#mdPreviewPane mark')).toContainText('highlight');
    await expect(page.locator('#mdPreviewPane blockquote.md-callout-note')).toContainText('Classroom reminder');
    await expect(page.locator('#mdPreviewPane pre[data-language="js"]')).toContainText('const a = 1;');
    await expect(page.locator('#mdPreviewPane li[data-list="checked"]')).toContainText('Warm up');
    await expect(page.locator('#mdPreviewPane li.ql-indent-1')).toContainText('Sub-item');
    await expect(page.locator('#mdPreviewPane img')).toHaveAttribute('src', 'https://example.com/diagram.png');
    await expect(page.locator('#mdPreviewPane table tr')).toHaveCount(2);

    await page.locator('#modeRichBtn').click();
    await expect(page.locator('#editor-container .ql-editor h1')).toContainText('Lesson Plan');
    await expect(page.locator('#editor-container .ql-editor li.ql-indent-1')).toContainText('Sub-item');
    await expect(page.locator('#editor-container .ql-editor img')).toHaveAttribute('src', 'https://example.com/diagram.png');
    await expect(page.locator('#editor-container .ql-editor table tr')).toHaveCount(2);

    // 3. Pinning a note
    await page.locator('#noteTitle').fill('Pinned Lesson');
    await page.locator('#pinNoteBtn').click();
    await expect(page.locator('#notesList')).toContainText('Pinned');
    await expect(page.locator('#pinNoteBtn')).toHaveAttribute('aria-pressed', 'true');

    // 4. Minimize folders & move folders below notes
    await page.evaluate(async () => {
      window.app.folders.push({ id: 'folder_test_1', name: 'Grammar Unit', color: '#1ea7fd', collapsed: false });
      await window.app.saveFolders();
      window.app.renderNotesList();
    });
    await expect(page.locator('.folders-section-header')).toBeVisible();
    await expect(page.locator('#notesList')).toContainText('Grammar Unit');

    // Minimize folders section
    await page.locator('.folders-section-header').click();
    await expect(page.locator('#notesList')).not.toContainText('Grammar Unit');

    // Toggle folders position below notes
    await page.locator('.folders-pos-btn').click();
    const listText = (await page.locator('#notesList').innerText()).toLowerCase();
    expect(listText.indexOf('notes')).toBeGreaterThanOrEqual(0);
    expect(listText.indexOf('folders')).toBeGreaterThanOrEqual(0);
    expect(listText.indexOf('notes')).toBeLessThan(listText.indexOf('folders'));

    // 5. Wide / Landscape typing mode
    await expect(page.locator('#editorPaper')).not.toHaveClass(/is-wide/);
    await page.locator('#wideModeBtn').click();
    await expect(page.locator('#editorPaper')).toHaveClass(/is-wide/);
    await expect(page.locator('#wideModeBtn')).toHaveAttribute('aria-pressed', 'true');

    errors.assertClean(expect, { console: true });
  });

  test('supports right-click context menus in sidebar and File & Folder Manager', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);

    await page.goto('/apps/tools/lesson-note/index.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#editor-container .ql-editor')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#notesCountBadge')).toHaveText('1', { timeout: 15000 });

    await page.locator('#noteTitle').fill('Context Menu Note');
    await page.evaluate(async () => {
      window.app.folders.push({ id: 'folder_ctx_1', name: 'Ctx Folder', color: '#1ea7fd', collapsed: false });
      await window.app.saveFolders();
      window.app.renderNotesList();
    });

    // 1. Sidebar right-click on note -> Pin Note
    const sidebarNote = page.locator('#notesList .note-item').first();
    await sidebarNote.click({ button: 'right' });
    await expect(page.locator('.note-ctx-menu')).toBeVisible();
    await page.locator('.note-ctx-menu button', { hasText: 'Pin Note' }).click();
    await expect(page.locator('.note-ctx-menu')).toBeHidden();
    await expect(page.locator('#pinNoteBtn')).toHaveAttribute('aria-pressed', 'true');

    // 2. Sidebar right-click on folder
    const sidebarFolder = page.locator('#notesList .folder-header[data-folder-id="folder_ctx_1"]');
    await sidebarFolder.click({ button: 'right' });
    await expect(page.locator('.note-ctx-menu')).toBeVisible();
    await expect(page.locator('.note-ctx-menu button', { hasText: 'Manage in Files' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.note-ctx-menu')).toBeHidden();

    // 3. File & Folder Manager: right-click file card to unpin & pin
    await page.locator('#openFileManagerBtn').click();
    await expect(page.locator('#fileManagerModal')).toHaveClass(/open/);

    const fmFileCard = page.locator('#fmFileList .fm-file-card').first();
    await expect(fmFileCard).toBeVisible();
    await fmFileCard.click({ button: 'right' });
    await expect(page.locator('.note-ctx-menu')).toBeVisible();
    await page.locator('.note-ctx-menu button', { hasText: 'Unpin Note' }).click();
    await expect(page.locator('#pinNoteBtn')).toHaveAttribute('aria-pressed', 'false');

    await fmFileCard.click({ button: 'right' });
    await expect(page.locator('.note-ctx-menu')).toBeVisible();
    await page.locator('.note-ctx-menu button', { hasText: 'Pin Note' }).click();
    await expect(page.locator('#pinNoteBtn')).toHaveAttribute('aria-pressed', 'true');

    // 4. File & Folder Manager: right-click folder card -> Open Folder
    const fmFolderCard = page.locator('#fmFileList .fm-folder-card[data-fm-folder-card-id="folder_ctx_1"]');
    await expect(fmFolderCard).toBeVisible();
    await fmFolderCard.click({ button: 'right' });
    await expect(page.locator('.note-ctx-menu')).toBeVisible();
    await page.locator('.note-ctx-menu button', { hasText: 'Open Folder' }).click();
    await expect(page.locator('#fmBreadcrumb')).toContainText('Ctx Folder');

    errors.assertClean(expect, { console: true });
  });
});
