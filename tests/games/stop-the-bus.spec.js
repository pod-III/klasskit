const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors, assertModernGameChrome } = require('../helpers/test-env');

test.describe('Stop the Bus (stop-the-bus)', () => {
  test('legacy load, dark mode, letter filter, Bulk Import + KlassKitSets, STOP THE BUS scorer, and flexible teams', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page, {
      storage: {
        kk_stopbus_v3: {
          categories: ['Legacy Animal', 'Legacy Country'],
          scores: [20, 10, 0, 0],
          teamNames: ['Alpha', 'Beta', 'Gamma', 'Delta'],
          usedLetters: ['A'],
        },
      },
    });
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/games/stop-the-bus/index.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#categories-grid')).toContainText('Legacy Animal');
    await expect(page.locator('#scoreboard-container')).toContainText('Alpha');

    await assertModernGameChrome(page, expect, {
      themeBtn: '#themeToggleBtn',
      themeKey: 'theme_stop-the-bus',
      restoreLight: false,
    });

    // Open Setup, adjust flexible teams (inside Setup), toggle Q on in letter filter, Bulk Import custom categories, save to KlassKitSets
    await page.click('#setupBtn');
    await expect(page.locator('#modal-setup')).toHaveClass(/open/);

    await page.click('#addTeamBtn');
    await expect(page.locator('#scoreboard-container > div')).toHaveCount(5);
    await page.click('#removeTeamBtn');
    await expect(page.locator('#scoreboard-container > div')).toHaveCount(4);

    await page.click('[data-alpha="Q"]');
    await expect(page.locator('#allowedCountLabel')).toHaveText('24');

    await page.click('#bulkImportBtn');
    await expect(page.locator('#stb-bulk-import')).toHaveClass(/open/);
    await page.fill('#stb-bulk-import-textarea', 'Wild Animal\nCountry\nSchool Subject');
    await page.click('#stb-bulk-import [data-role="confirm"]');
    await expect(page.locator('#stb-bulk-import')).not.toHaveClass(/open/);

    await page.locator('[data-kk-inline-action="save"]').click();
    await page.fill('#stop-the-bus-save-modal [data-role="name-input"]', 'Party Categories');
    await page.click('#stop-the-bus-save-modal [data-role="save-confirm"]');
    await expect(page.locator('[data-kk-inline-set-id]')).toContainText('Party Categories');

    await page.click('#saveSetupBtn');
    await expect(page.locator('#categories-grid')).toContainText('Wild Animal');
    await expect(page.locator('#categories-grid')).toContainText('School Subject');

    // Spin a letter, start timer, trigger STOP THE BUS! buzzer -> Round Scorer awards +10 to Team 1
    await page.click('#spin-btn');
    await expect.poll(async () => await page.locator('#letter-char').textContent()).not.toBe('?');
    await page.click('button:has-text("30s")');
    await page.click('#stopBusBtn');
    await expect(page.locator('#roundScorerModal')).toHaveClass(/open/);

    await page.locator('#roundScorerList button:has-text("+10 Unique")').first().click();
    await page.click('#roundScorerModal button:has-text("Done / Next Spin")');
    await expect(page.locator('#roundScorerModal')).not.toHaveClass(/open/);
    await expect(page.locator('#scoreboard-container > div').first()).toContainText('30');

    // Reload preserves KlassKitSets saved categories
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('#categories-grid')).toContainText('Wild Animal');

    errors.assertClean(expect);
  });
});
