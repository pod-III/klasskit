const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Fill in The Blank (fillit printable)', () => {
  test('Quick/Custom mode, Answer Key, Word Bank, Bulk Import, and shared KlassKitSets with Fill It game', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page, {
      storage: {
        englishGameQuestions: [
          { sentence: 'I _ home yesterday.', answer: 'went', clue: 'past of go' },
        ],
      },
    });
    await page.setViewportSize({ width: 1366, height: 768 });

    await page.goto('/apps/printables/fillit/index.html', { waitUntil: 'domcontentloaded' });

    // Quick Mode + Worksheet View is default
    await expect(page.locator('#ws-qc-pill')).toBeVisible();
    await expect(page.locator('#btn-qc-quick')).toHaveClass(/active/);
    await expect(page.locator('#ws-quick-panel')).toBeVisible();
    await expect(page.locator('#worksheet-view')).toBeVisible();
    await expect(page.locator('#ws-sheet-dock')).toBeVisible();
    await expect(page.locator('#print-passages .fi-print-blank')).toHaveCount(1);

    // Quick Dock collapse & re-open
    await page.click('#ws-quick-collapse-btn');
    await expect(page.locator('#ws-quick-panel')).toBeHidden();
    await expect(page.locator('#ws-dock-edit-quick')).toBeVisible();
    await page.click('#ws-dock-edit-quick');
    await expect(page.locator('#ws-quick-panel')).toBeVisible();

    // Toggle Teacher Answer Key and Word Bank on Worksheet
    await page.click('#ws-dock-key');
    await expect(page.locator('#print-mode-badge')).toBeVisible();
    await expect(page.locator('#print-passages .fi-print-blank.is-key')).toContainText('went');
    await page.click('#ws-dock-key');
    await expect(page.locator('#print-mode-badge')).toBeHidden();

    await page.click('#ws-dock-wordbank');
    await expect(page.locator('#print-word-bank')).toBeVisible();
    await expect(page.locator('#print-word-bank')).toContainText('went');

    // Quick Mode: paste plain text (no brackets) -> auto-opens Direct Interactive Editor (worksheet hidden!), click a word to make it a blank + add clue under word!
    await page.fill('#ws-quick-input', 'The clever fox jumped over the lazy dog.');
    await page.click('#ws-quick-build-btn');
    await expect(page.locator('#interactive-editor-view')).toBeVisible();
    await expect(page.locator('#worksheet-view')).toBeHidden();
    await page.locator('#interactive-area .fi-ie-word', { hasText: 'clever' }).click();
    await expect(page.locator('#interactive-area .fi-ie-word.is-blank')).toContainText('clever');
    await expect(page.locator('#interactive-area .fi-ie-token-wrap .fi-ie-clue-input').first()).toBeVisible();
    await page.click('#stage-view-switch [data-stage-view="worksheet"]');
    await expect(page.locator('#worksheet-view')).toBeVisible();
    await expect(page.locator('#print-word-bank')).toContainText('clever');

    // Switch to Custom mode -> sidebar opens; test Bulk Import + KlassKitSets
    await page.click('#btn-qc-custom');
    await expect(page.locator('#sidebar')).toBeVisible();

    await page.click('#bulkImportBtn');
    await expect(page.locator('#fill-it-bulk-import')).toHaveClass(/open/);
    await page.fill(
      '#fill-it-bulk-import-textarea',
      '## Field Trip\nYesterday we [went/walked|past tense] to the park.\n---\n## Lunch\nThey [ate|past of eat] apples and [drank|past of drink] milk.'
    );
    await page.click('#fill-it-bulk-import [data-role="confirm"]');
    await expect(page.locator('#fill-it-bulk-import')).not.toHaveClass(/open/);

    await expect(page.locator('#print-passages .fi-print-passage')).toHaveCount(2);
    await expect(page.locator('#print-passages .fi-print-blank')).toHaveCount(3);

    // Save set in KlassKitSets
    await page.locator('[data-kk-inline-action="save"]').click();
    await page.fill('#fill-it-save-modal [data-role="name-input"]', 'Shared Grammar Unit');
    await page.click('#fill-it-save-modal [data-role="save-confirm"]');
    await expect(page.locator('[data-kk-inline-set-id]')).toContainText('Shared Grammar Unit');

    // Navigate to Fill It Game and verify the exact same saved set is active!
    await page.goto('/apps/games/fillit/index.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#passageTitleBadge')).toHaveText('Field Trip');

    errors.assertClean(expect);
  });
});
