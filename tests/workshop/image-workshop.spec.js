const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Image Workshop (image-workshop)', () => {
  test('theme toggle, sample image load, tool tabs, and sub-pages load cleanly', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/workshop/image-workshop/index.html', { waitUntil: 'domcontentloaded' });

    await page.click('#themeToggle');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('#themeToggle');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    await page.click('#sampleImgBtn');
    await expect(page.locator('#queueCountBadge')).not.toHaveText('0');

    await page.click('#tab-remove-bg');
    await page.click('#tab-splitter');
    await page.click('#tab-converter');
    await page.click('#tab-editor');

    for (const sub of ['converter', 'editor', 'remove-bg', 'splitter']) {
      await page.goto(`/apps/workshop/image-workshop/pages/${sub}.html`, { waitUntil: 'load' });
      await expect(page).toHaveURL(new RegExp(`index\\.html#${sub}$`));
      await expect(page.locator(`#tab-${sub}`)).toBeVisible();
    }

    errors.assertClean(expect);
  });

  test('connects directly to MediaManager for saving, browsing, and importing images', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/workshop/image-workshop/index.html', { waitUntil: 'domcontentloaded' });

    await page.click('#sampleImgBtn');
    await expect(page.locator('#queueCountBadge')).toHaveText('1 Image');

    await page.click('#saveQueueLibraryBtn');
    await page.click('#saveEditorLibraryBtn');

    await page.click('#mediaLibraryBtn');
    const modal = page.locator('#media-manager-modal');
    await expect(modal).toBeVisible();
    await expect(modal.locator('.media-card').first()).toBeVisible();
    await modal.locator('[data-action="closeMediaManager"]').first().click();
    await expect(modal).toBeHidden();

    await page.click('#clearQueueBtn');
    await expect(page.locator('#queueCountBadge')).toHaveText('0 Images');

    await page.click('#libraryImportBtn');
    await expect(modal).toBeVisible();
    const firstCard = modal.locator('.media-card').first();
    await expect(firstCard).toBeVisible();
    await firstCard.click();
    const confirmPickBtn = modal.locator('#media-manager-pick-confirm-btn');
    await expect(confirmPickBtn).toBeEnabled();
    await confirmPickBtn.click();

    await expect(modal).toBeHidden();
    await expect(page.locator('#queueCountBadge')).toHaveText('1 Image');

    errors.assertClean(expect);
  });
});
