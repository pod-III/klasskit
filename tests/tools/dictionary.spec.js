const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Smart Dictionary (dictionary)', () => {
  test('theme toggle, API word lookup with mock, and save word to bank', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page, {
      customRoute: async (route, url) => {
        if (url.includes('dictionaryapi.dev')) {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify([
              {
                word: 'apple',
                phonetic: '/ˈæp.əl/',
                meanings: [
                  {
                    partOfSpeech: 'noun',
                    definitions: [{ definition: 'A round fruit with red or green skin.', example: 'She ate an apple.' }],
                    synonyms: ['pome'],
                  },
                ],
              },
            ]),
          });
          return true;
        }
        return false;
      },
    });
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/tools/smart-dictionary/index.html', { waitUntil: 'domcontentloaded' });

    await page.click('#themeToggle');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('#themeToggle');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    await page.fill('#apiSearchInput', 'apple');
    await page.locator('#apiSearchInput').press('Enter');

    await expect(page.locator('#apiResult')).toBeVisible();
    await expect(page.locator('#resWord')).toContainText(/apple/i);
    await expect(page.locator('#resDefinition')).toContainText('round fruit');

    await page.click('#saveWordBtn');
    await expect(page.locator('#wordCount')).not.toHaveText('0');

    errors.assertClean(expect);
  });
});
