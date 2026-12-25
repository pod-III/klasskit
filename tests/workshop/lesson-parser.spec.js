const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Lesson Extractor (lesson-parser)', () => {
  test('loads paste mode, switches tabs, and saves KlassKitSets', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1366, height: 768 });

    await page.goto('/apps/workshop/lesson-parser/index.html', { waitUntil: 'domcontentloaded' });

    // Defaults to Quick mode with no horizontal overflow and hides Custom metadata/search chrome
    await expect(page.locator('#lp-qc-pill')).toBeVisible();
    await expect(page.locator('#btn-mode-quick')).toHaveClass(/is-active/);
    await expect(page.locator('#unit-metadata')).toBeHidden();
    await expect(page.locator('#module-search-wrap')).toBeHidden();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow).toBeFalsy();

    // Switch input to paste mode in Quick, then hand off to Custom preserving state
    await page.click('#input-mode-paste');
    await expect(page.locator('#input-pane-paste')).toBeVisible();

    await page.click('#btn-mode-custom');
    await expect(page.locator('#unit-metadata')).toBeVisible();
    await expect(page.locator('#module-search-wrap')).toBeVisible();
    await expect(page.locator('#input-pane-paste')).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('kk_lesson-parser_mode'))).toBe('custom');

    // Overview disables module search input; Modules re-enables it
    await page.click('#tab-overview');
    await expect(page.locator('#module-search-input')).toBeDisabled();
    await page.click('#tab-paste');
    await expect(page.locator('#module-search-input')).toBeEnabled();

    await page.locator('#sets-library-slot [data-kk-bar="save"], #sets-library-slot [data-kk-inline-action="save"]').first().click();
    await page.fill('[id*="save-modal"] [data-role="name-input"]', 'Parsed Lesson');
    await page.click('[id*="save-modal"] [data-role="save-confirm"]');

    errors.assertClean(expect);
  });
});
