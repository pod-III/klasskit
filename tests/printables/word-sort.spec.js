const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Word Sort Worksheet (word-sort printable)', () => {
  test('Quick/Custom mode, Interactive Editor, Answer Key, Word Bank, and shared KlassKitSets with Word Sort game', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page, {
      storage: {
        kk_word_sort_sets_v1: [
          {
            id: 'shared_set_1',
            title: 'Shared Classroom Set',
            updatedAt: Date.now(),
            categories: ['Fruit', 'Animal'],
            words: [
              { text: 'apple', category: 'Fruit', placed: false, currentZone: null },
              { text: 'tiger', category: 'Animal', placed: false, currentZone: null }
            ],
            batchInput: 'Fruit: apple\nAnimal: tiger'
          }
        ],
        kk_word_sort_workspace_v1: {
          categories: ['Fruit', 'Animal'],
          words: [
            { text: 'apple', category: 'Fruit', placed: false, currentZone: null },
            { text: 'tiger', category: 'Animal', placed: false, currentZone: null }
          ],
          batchInput: 'Fruit: apple\nAnimal: tiger'
        }
      }
    });
    await page.setViewportSize({ width: 1366, height: 768 });

    await page.goto('/apps/printables/word-sort/index.html', { waitUntil: 'domcontentloaded' });

    // Quick Mode + Worksheet View is default
    await expect(page.locator('#ws-qc-pill')).toBeVisible();
    await expect(page.locator('#btn-qc-quick')).toHaveClass(/is-active/);
    await expect(page.locator('#ws-quick-panel')).toBeVisible();
    await expect(page.locator('#worksheet-view')).toBeVisible();
    await expect(page.locator('#ws-sheet-dock')).toBeVisible();
    await expect(page.locator('#ws-dock-clues')).toHaveCount(0);
    await expect(page.locator('#print-categories .ws-print-cat-box')).toHaveCount(2);
    await expect(page.locator('#print-categories .ws-print-cat-box').first().locator('.ws-print-blank')).toHaveCount(1);
    await expect(page.locator('#print-word-bank')).toContainText('apple');

    // Orientation toggle (Portrait -> Landscape -> Portrait)
    await expect(page.locator('#ws-dock-orientation-label')).toHaveText('Portrait');
    await page.click('#ws-dock-orientation');
    await expect(page.locator('#ws-dock-orientation-label')).toHaveText('Landscape');
    await expect(page.locator('#print-area')).toHaveClass(/is-landscape/);
    await page.click('#ws-dock-orientation');
    await expect(page.locator('#ws-dock-orientation-label')).toHaveText('Portrait');

    // Quick Dock collapse & re-open
    await page.click('#ws-quick-collapse-btn');
    await expect(page.locator('#ws-quick-panel')).toBeHidden();
    await expect(page.locator('#ws-dock-edit-quick')).toBeVisible();
    await page.click('#ws-dock-edit-quick');
    await expect(page.locator('#ws-quick-panel')).toBeVisible();

    // Toggle Teacher Answer Key on Worksheet
    await page.click('#ws-dock-key');
    await expect(page.locator('#print-mode-badge')).toBeVisible();
    await expect(page.locator('#print-categories .ws-print-blank.is-key').first()).toContainText('apple');
    await page.click('#ws-dock-key');
    await expect(page.locator('#print-mode-badge')).toBeHidden();

    // Quick Mode: paste plain text without markers -> auto-opens Interactive Editor (worksheet hidden!)
    await page.fill('#ws-quick-input', 'banana tiger mango');
    await page.click('#ws-quick-build-btn');
    await expect(page.locator('#interactive-editor-view')).toBeVisible();
    await expect(page.locator('#worksheet-view')).toBeHidden();
    await page.locator('#interactive-area .ws-ie-word', { hasText: 'banana' }).click();
    await expect(page.locator('#interactive-area .ws-ie-word.is-selected')).toContainText('banana');
    await expect(page.locator('#interactive-area .ws-ie-meta-input').first()).toBeVisible();
    await page.click('#stage-view-switch [data-stage-view="worksheet"]');
    await expect(page.locator('#worksheet-view')).toBeVisible();
    await expect(page.locator('#print-word-bank')).toContainText('banana');

    // Switch to Custom mode -> sidebar opens; verify Sheet Options & Sets Library
    await page.click('#btn-qc-custom');
    await expect(page.locator('#sidebar')).toBeVisible();
    await expect(page.locator('#sets-library-slot')).toContainText('1');

    // Direct link to Word Sort game works and sees the shared set
    await page.click('#ws-sheet-dock a[href*="games/word-sort"]');
    await page.waitForURL('**/apps/games/word-sort/index.html');
    await expect(page.locator('#btn-open-printable')).toBeVisible();
    await expect(page.locator('#sets-library-slot')).toContainText('1');

    errors.assertClean(expect);
  });
});
