const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Text Studio (text-workshop)', () => {
  test('Quick mode defaults, 1366x768 fit, theme toggle/picker, and Quick -> Custom state handoff', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1366, height: 768 });

    await page.goto('/apps/workshop/text-workshop/index.html', { waitUntil: 'domcontentloaded' });

    // Defaults to Quick mode with no horizontal overflow
    await expect(page.locator('#quick-panel')).toBeVisible();
    await expect(page.locator('#custom-panel')).toBeHidden();
    await expect(page.locator('#tw-qc-pill')).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow).toBeFalsy();

    // Dark mode toggle & 10-theme picker
    await page.click('#themeToggle');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.click('#themeToggle');
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    const themeTrigger = page.locator('[data-kk-theme-picker] button').first();
    await expect(themeTrigger).toBeVisible();
    await themeTrigger.click();
    const cobaltOpt = page.locator('[data-theme-id="cobalt-lime"], button:has-text("Cobalt")').first();
    if (await cobaltOpt.count()) {
      await cobaltOpt.click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'cobalt-lime');
    }

    // Quick mode sample & run action
    await page.click('#sampleBtn');
    await expect(page.locator('#quickStatWords')).not.toHaveText('0 Words');
    await page.selectOption('#quickTaskSelect', 'clean');
    await page.selectOption('#quickActionSelect', 'smartClean');
    await page.click('#quickRunBtn');
    await expect(page.locator('#quickOutput')).not.toHaveValue('');

    // Quick -> Custom handoff preserves entered text
    await page.fill('#quickInput', 'Quick Handoff Alpha\nQuick Handoff Beta');
    await page.locator('#quickInput').dispatchEvent('input');
    await page.click('#btn-mode-custom');
    await expect(page.locator('#custom-panel')).toBeVisible();
    await expect(page.locator('#quick-panel')).toBeHidden();
    const modeSaved = await page.evaluate(() => localStorage.getItem('kk_text-workshop_mode'));
    expect(modeSaved).toBe('custom');

    // Switch through all 7 Custom workspaces & sub-tabs
    await page.click('#tab-ocr');
    await expect(page.locator('#pane-ocr')).toBeVisible();
    await page.click('#tab-analyzer');
    await expect(page.locator('#pane-analyze')).toBeVisible();
    await page.click('#tab-diff');
    await expect(page.locator('#pane-diff')).toBeVisible();

    await page.click('#tab-clean');
    await expect(page.locator('#pane-clean')).toBeVisible();
    await expect(page.locator('#inputText')).toHaveValue(/Quick Handoff Alpha/);
    await page.click('#tab-cleaner');
    await expect(page.locator('#panel-cleaner')).toBeVisible();
    await page.click('#tab-case');
    await expect(page.locator('#panel-case')).toBeVisible();
    await page.click('#tab-formatter');
    await expect(page.locator('#panel-formatter')).toBeVisible();

    await page.click('#tab-elt');
    await expect(page.locator('#pane-elt')).toBeVisible();
    await page.click('#tab-speech');
    await expect(page.locator('#pane-speech')).toBeVisible();
    await page.click('#tab-utils');
    await expect(page.locator('#pane-utils')).toBeVisible();
    for (const ut of ['sets', 'md', 'encode', 'vault', 'charts']) {
      await page.click(`[data-utab="${ut}"]`);
      await expect(page.locator(`#util-${ut}`)).toBeVisible();
    }

    errors.assertClean(expect);
  });

  test('legacy pages/*.html redirects open directly in Custom mode on matching tabs', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1366, height: 768 });

    await page.goto('/apps/workshop/text-workshop/pages/analyzer.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#pane-analyze')).toBeVisible();

    await page.goto('/apps/workshop/text-workshop/pages/case.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#panel-case')).toBeVisible();

    await page.goto('/apps/workshop/text-workshop/pages/formatter.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#panel-formatter')).toBeVisible();

    errors.assertClean(expect);
  });

  test('cross-app handoff with Instant List and KlassKitSets persistence', async ({ page, context }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/workshop/text-workshop/index.html#formatter', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#panel-formatter')).toBeVisible();

    await page.fill('#inputText', 'Apple\nBanana\nCherry');
    await page.locator('#inputText').dispatchEvent('input');
    await page.click('#panel-formatter button:has-text("Apply Separators")');
    await expect(page.locator('#sendInstantListBtn')).toBeEnabled();

    const [instantPage] = await Promise.all([
      context.waitForEvent('page'),
      page.click('#sendInstantListBtn'),
    ]);
    await instantPage.waitForLoadState('domcontentloaded');
    await expect(instantPage).toHaveURL(/apps\/tools\/wordlist\/index\.html\?import=handoff/);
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

    // Import saved set back into Text Studio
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
