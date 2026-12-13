const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors, assertModernGameChrome } = require('../helpers/test-env');

test.describe('Fill in The Blank (fill-it)', () => {
  test('theme sync, Bulk Import alternative answers, Tap-to-Fill, Teams Mode, and legacy/sets persistence', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page, {
      storage: {
        englishGameQuestions: [
          { sentence: 'I _ home yesterday.', answer: 'went', clue: 'past of go' },
        ],
      },
    });
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/games/fill-it/index.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#sentenceContainer .answer-input')).toHaveCount(1);

    await assertModernGameChrome(page, expect, {
      themeBtn: '#themeToggleBtn',
      themeKey: 'theme_fill-it',
      restoreLight: true,
    });

    // Open editor, enable Teams Mode, Bulk Import with [went/walked|past tense], Tap-to-Fill & save
    await page.click('#manageBtn');
    await expect(page.locator('#manageModal')).toHaveClass(/open/);
    await page.click('#teamModeToggleBtn');
    await expect(page.locator('#teamScoreboardBar')).toBeVisible();
    await expect(page.locator('#teamCardsList .team-card')).toHaveCount(2);

    await page.click('#bulkImportBtn');
    await expect(page.locator('#fill-it-bulk-import')).toHaveClass(/open/);

    await page.fill(
      '#fill-it-bulk-import-textarea',
      '## Field Trip\nYesterday we [went/walked|past tense] to the park.\n---\n## Lunch\nThey [ate|past of eat] apples and [drank|past of drink] milk.'
    );
    await page.click('#fill-it-bulk-import [data-role="confirm"]');
    await expect(page.locator('#fill-it-bulk-import')).not.toHaveClass(/open/);

    // Save set in KlassKitSets before leaving editor
    await page.locator('[data-kk-inline-action="save"]').click();
    await page.fill('#fill-it-save-modal [data-role="name-input"]', 'Grammar Unit 1');
    await page.click('#fill-it-save-modal [data-role="save-confirm"]');
    await expect(page.locator('[data-kk-inline-set-id]')).toContainText('Grammar Unit 1');

    await page.click('#manageModal button:has-text("Save Changes")');
    await expect(page.locator('#manageModal')).not.toHaveClass(/open/);
    await expect(page.locator('#passageTitleBadge')).toHaveText('Field Trip');

    // Solve Passage #1 using alternative accepted answer "walked" -> awards +10 to score and Team 1
    await page.locator('#sentenceContainer .answer-input').first().fill('walked');
    await page.locator('#sentenceContainer .answer-input').first().press('Enter');
    await expect(page.locator('#roundCompleteModal')).toHaveClass(/open/);
    await expect(page.locator('#scoreDisplay')).toHaveText('10');
    await expect(page.locator('#teamCardsList .team-card').first()).toContainText('10');

    // Advance to Passage #2, switch to Tap-to-Fill inside Manage modal, and solve via Word Bank chips
    await page.click('#roundCompleteActionBtn');
    await expect(page.locator('#passageTitleBadge')).toHaveText('Lunch');
    await page.click('#manageBtn');
    await expect(page.locator('#manageModal')).toHaveClass(/open/);
    await page.click('#btnModeTap');
    await page.click('#manageModal button[aria-label="Close question editor"]');
    await expect(page.locator('#wordBankBar')).toBeVisible();

    await page.locator('#wordBankChips .word-bank-chip', { hasText: 'ate' }).click();
    await page.locator('#wordBankChips .word-bank-chip', { hasText: 'drank' }).click();
    await expect(page.locator('#roundCompleteModal')).toHaveClass(/open/);
    await expect(page.locator('#scoreDisplay')).toHaveText('20');

    // Reload verifies KlassKitSets saved deck persists
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('#passageTitleBadge')).toHaveText('Field Trip');

    errors.assertClean(expect);
  });
});
