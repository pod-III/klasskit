const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Scrambler (word-scrambler)', () => {
  test('theme toggle, word/sentence modes, scramble output, and answer key toggle', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/tools/word-scrambler/index.html', { waitUntil: 'domcontentloaded' });

    await page.click('#themeToggleBtn');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('#themeToggleBtn');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    await page.fill('#textInput', 'ELEPHANT\nGIRAFFE');
    await page.click('#scrambleBtn');
    await expect(page.locator('#scrambledOutput')).not.toHaveText('');

    await page.click('#answerKeyBtn');
    await expect(page.locator('#answerKeyBox')).toBeVisible();
    await expect(page.locator('#answerKeyText')).toContainText('ELEPHANT');

    // Switch to Sentence mode
    await page.click('#modeSentenceBtn');
    await expect(page.locator('#sentenceOptionsBar')).toBeVisible();

    errors.assertClean(expect);
  });
});
