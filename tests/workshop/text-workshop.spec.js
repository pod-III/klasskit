const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Text Workshop (text-workshop)', () => {
  test('theme toggle, sample text, formatter/cleaner/case/analyzer tabs, and sub-pages load cleanly', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/workshop/text-workshop/index.html', { waitUntil: 'domcontentloaded' });

    await page.click('#themeToggle');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('#themeToggle');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    await page.click('#sampleBtn');
    await expect(page.locator('#statWords')).not.toHaveText('0');

    await page.click('#tab-cleaner');
    await expect(page.locator('#panel-cleaner')).toBeVisible();
    await page.click('#tab-case');
    await page.click('#tab-analyzer');
    await page.click('#tab-formatter');

    for (const sub of ['analyzer', 'case', 'formatter']) {
      await page.goto(`/apps/workshop/text-workshop/pages/${sub}.html`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('body')).toBeVisible();
    }

    errors.assertClean(expect);
  });

  test('cross-app handoff with Instant List and KlassKitSets persistence', async ({ page, context }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/workshop/text-workshop/index.html', { waitUntil: 'domcontentloaded' });

    await page.fill('#inputText', 'Apple\nBanana\nCherry');
    await page.locator('#inputText').dispatchEvent('input');
    await page.click('#panel-formatter button:has-text("Apply Separators")');
    await expect(page.locator('#sendInstantListBtn')).toBeEnabled();

    const [instantPage] = await Promise.all([
      context.waitForEvent('page'),
      page.click('#sendInstantListBtn'),
    ]);
    await instantPage.waitForLoadState('domcontentloaded');
    await expect(instantPage).toHaveURL(/apps\/tools\/instant-list\/index\.html\?import=handoff/);
    await expect(instantPage.locator('#panel-custom')).toBeVisible();
    await expect(instantPage.locator('#custom-input')).toHaveValue(/Apple/);
    await expect(instantPage.locator('#list-container .list-item')).toHaveCount(3);

    // Save custom list via KlassKitSets in Instant List
    await instantPage.locator('#sets-library-slot [data-kk-bar="save"], #sets-library-slot [data-kk-inline-action="save"]').first().click();
    await instantPage.fill('[id*="save-modal"] [data-role="name-input"]', 'Workshop Fruit Set');
    await instantPage.click('[id*="save-modal"] [data-role="save-confirm"]');

    await expect.poll(async () => {
      return await instantPage.evaluate(() => {
        const raw = localStorage.getItem('klasskit_instant_list_sets_v1');
        return raw && raw.includes('Workshop Fruit Set');
      });
    }).toBeTruthy();

    // Reload Instant List and verify persistence in KlassKitSets library
    await instantPage.reload({ waitUntil: 'domcontentloaded' });
    await instantPage.locator('[data-mode-tab="custom"]').click();
    await instantPage.locator('#sets-library-slot [data-kk-bar="open-library"], #sets-library-slot [data-kk-inline-action="manage"]').first().click();
    await expect(instantPage.locator('.kk-sets-drawer-overlay').getByText('Workshop Fruit Set')).toBeVisible();

    // Import saved set back into Text Workshop
    await page.bringToFront();
    await page.fill('#inputText', '');
    await page.locator('#inputText').dispatchEvent('input');
    await page.click('#importInstantListBtn');
    const fruitOption = page.locator('#kk-import-instant-list-modal button:has-text("Workshop Fruit Set"):has-text("Saved Set")');
    await expect(fruitOption).toBeVisible();
    await fruitOption.click();
    await expect(page.locator('#inputText')).toHaveValue(/Apple/);

    errors.assertClean(expect);
  });
});
