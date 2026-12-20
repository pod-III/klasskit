const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Grammar Diver (tenses-101)', () => {
  test('theme toggle, explores tense workspace, grammar dictionary, verb library, and word bank', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1366, height: 768 });

    await page.goto('/apps/tools/tenses-101/index.html', { waitUntil: 'domcontentloaded' });

    // Light / Dark theme toggle
    await page.click('#themeToggleBtn');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('#themeToggleBtn');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    // No horizontal overflow at 1366x768 on landing tense stage
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(overflow).toBe(false);

    // Verb Library & type filter pills
    await page.click('#modeLibraryBtn');
    await expect(page.locator('#libraryPanel')).toBeVisible();
    await expect(page.locator('#libraryVerbList > *').first()).toBeVisible();
    await page.click('#libraryTypeFilters button[data-verb-filter="stative"]');
    const stativeCount = await page.locator('#libraryVerbList tr').count();
    expect(stativeCount).toBeGreaterThan(5);
    await page.click('#libraryTypeFilters button[data-verb-filter="all"]');

    // Word Bank
    await page.click('#modeWordBankBtn');
    await expect(page.locator('#wordBankPanel')).toBeVisible();

    // Back to Dictionary & Next entry
    await page.click('#modeExploreWorkspaceBtn');
    await page.click('#nextTenseBtn');
    await expect(page.locator('#tenseTitle')).toContainText(/Present Continuous/i);

    // Open a non-tense Grammar topic via sidebar accordion
    await page.click('button[data-group-toggle="prepositions"]');
    await page.click('#nav-prep-time-in-on-at');
    await expect(page.locator('#grammarStage')).toBeVisible();
    await expect(page.locator('#grammarTitle')).toContainText(/Prepositions of Time/i);

    // Answer the grammar topic quick check quiz
    await page.locator('#grammarQuizContainer button[data-topic-quiz-opt="0"]').first().click();
    await expect(page.locator('#grammarQuizScoreLabel')).toContainText(/Score: 1 \/ 1/);

    // Open All Categories overview
    await page.click('#allCategoriesBtn');
    await expect(page.locator('#overviewStage')).toBeVisible();
    await expect(page.locator('#overviewStage .gd-cat-card')).toHaveCount(12);

    // Global Search Palette via Ctrl+K
    await page.keyboard.press('Control+k');
    await expect(page.locator('#searchPaletteModal')).toHaveClass(/open/);
    await page.fill('#searchPaletteInput', 'in on at');
    await expect(page.locator('#searchPaletteResults button[data-result-idx]').first()).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.locator('#searchPaletteModal')).not.toHaveClass(/open/);
    await expect(page.locator('#grammarStage')).toBeVisible();

    // Search a verb and jump directly to Verb Library
    await page.keyboard.press('/');
    await expect(page.locator('#searchPaletteModal')).toHaveClass(/open/);
    await page.fill('#searchPaletteInput', 'teach');
    await page.click('#searchPaletteScopes button[data-search-scope="verb"]');
    await expect(page.locator('#searchPaletteResults button[data-result-idx]').first()).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.locator('#libraryPanel')).toBeVisible();
    await expect(page.locator('#libraryVerbList')).toContainText('taught');

    // Escape closes modal cleanly
    await page.keyboard.press('Control+k');
    await expect(page.locator('#searchPaletteModal')).toHaveClass(/open/);
    await page.keyboard.press('Escape');
    await expect(page.locator('#searchPaletteModal')).not.toHaveClass(/open/);

    errors.assertClean(expect);
  });
});
