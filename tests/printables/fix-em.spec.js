const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Fix-Em Worksheet (fixem printable)', () => {
  test('Quick/Custom mode, Interactive Editor, Answer Key, Bulk Import, and shared KlassKitSets with Fix-Em game', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1366, height: 768 });

    await page.goto('/apps/printables/fixem/index.html', { waitUntil: 'domcontentloaded' });

    // Quick Mode + Worksheet View is default
    await expect(page.locator('#ws-qc-pill')).toBeVisible();
    await expect(page.locator('#btn-qc-quick')).toHaveClass(/active/);
    await expect(page.locator('#ws-quick-panel')).toBeVisible();
    await expect(page.locator('#worksheet-view')).toBeVisible();
    await expect(page.locator('#ws-sheet-dock')).toBeVisible();
    await expect(page.locator('#print-passages .fx-print-passage')).toHaveCount(3);

    // Quick Dock collapse & re-open
    await page.click('#ws-quick-collapse-btn');
    await expect(page.locator('#ws-quick-panel')).toBeHidden();
    await expect(page.locator('#ws-dock-edit-quick')).toBeVisible();
    await page.click('#ws-dock-edit-quick');
    await expect(page.locator('#ws-quick-panel')).toBeVisible();

    // Toggle Teacher Answer Key and Grammar Clues on Worksheet
    await page.click('#ws-dock-key');
    await expect(page.locator('#print-mode-badge')).toBeVisible();
    await expect(page.locator('#print-passages .fx-print-error-fix').first()).toBeVisible();
    await page.click('#ws-dock-key');
    await expect(page.locator('#print-mode-badge')).toBeHidden();

    await page.click('#ws-dock-clues');
    await expect(page.locator('#print-clues-box')).toBeVisible();

    // Quick Mode: paste plain text (no markers) -> auto-opens Interactive Editor (worksheet hidden!), click a word to mark error + add correction
    await page.fill('#ws-quick-input', 'Every morning she walk to school with her friends.');
    await page.click('#ws-quick-build-btn');
    await expect(page.locator('#interactive-editor-view')).toBeVisible();
    await expect(page.locator('#worksheet-view')).toBeHidden();

    await page.locator('#interactive-area .fx-ie-word', { hasText: 'walk' }).click();
    await expect(page.locator('#interactive-area .fx-ie-word.is-error')).toContainText('walk');
    const corrInput = page.locator('#interactive-area .fx-ie-token-wrap .fx-ie-clue-input').first();
    await expect(corrInput).toBeVisible();
    await corrInput.fill('walks');

    await page.click('#stage-view-switch [data-stage-view="worksheet"]');
    await expect(page.locator('#worksheet-view')).toBeVisible();
    await expect(page.locator('#print-passages')).toContainText('Every morning she walk to school');

    // Switch to Custom mode -> sidebar opens; test Bulk Import + KlassKitSets
    await page.click('#btn-qc-custom');
    await expect(page.locator('#sidebar')).toBeVisible();

    await page.click('#bulkImportBtn');
    await expect(page.locator('#fix-em-bulk-import')).toHaveClass(/open/);
    await page.fill(
      '#fix-em-bulk-import-textarea',
      '## Morning Walk\n@A1\nEvery day, I gets up early.\n- gets up = get up\n> Use base verb with I.'
    );
    await page.click('#fix-em-bulk-import [data-role="confirm"]');
    await expect(page.locator('#fix-em-bulk-import')).not.toHaveClass(/open/);

    await expect(page.locator('#print-passages .fx-print-passage')).toHaveCount(1);

    // Save set in KlassKitSets
    await page.locator('#sets-library-slot [data-kk-bar="save"], #sets-library-slot [data-kk-inline-action="save"]').first().click();
    await page.fill('#fix-em-save-modal [data-role="name-input"]', 'Shared Fix-Em Unit');
    await page.click('#fix-em-save-modal [data-role="save-confirm"]');
    await expect(page.locator('#sets-library-slot [data-kk-bar="rename"], [data-kk-inline-set-id]').first()).toContainText('Shared Fix-Em Unit');

    // Navigate to Fix-Em Game and verify the exact same saved set is active!
    await page.goto('/apps/games/fixem/index.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#landing-title')).toHaveText('SHARED FIX-EM UNIT');

    errors.assertClean(expect);
  });
});
