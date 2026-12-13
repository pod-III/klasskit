const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors, assertModernGameChrome } = require('../helpers/test-env');

test.describe('Role & Speak (role-and-speak)', () => {
  test('no Font Awesome CDN, legacy restore, Virtual Dice Roll, Speaking Timer, clean Exit, 3-Dice Bulk Import + KlassKitSets', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page, {
      storage: {
        kk_role_speak_state: {
          rounds: [
            {
              yellow: ['No Point', 'Quietly', 'Happily', 'Quickly', 'Always', 'Free Point'],
              green: ['No Point', 'Sing', 'Dance', 'Jump', 'Laugh', 'Free Point'],
            },
          ],
          currentRoundIdx: 0,
          scores: { 1: 3, 2: 5 },
        },
      },
    });
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/games/role-and-speak/index.html', { waitUntil: 'domcontentloaded' });

    await assertModernGameChrome(page, expect, {
      themeBtn: '#themeBtn',
      themeKey: 'theme_role-and-speak',
      restoreLight: true,
    });

    // Zero Font Awesome links
    await expect(page.locator('link[href*="font-awesome"]')).toHaveCount(0);

    // Start session and verify legacy scores & data
    await page.click('#startSessionBtn');
    await expect(page.locator('#gameScreen')).toBeVisible();
    await expect(page.locator('#yellowList')).toContainText('Quietly');
    await expect(page.locator('#teamsContainer')).toContainText('3');
    await expect(page.locator('#teamsContainer')).toContainText('5');

    // Roll virtual dice -> updates combo prompt banner and highlights rolled rows
    await page.click('#rollDiceBtn');
    await expect(page.locator('#yellowList .die-row-card.is-rolled')).toHaveCount(1, { timeout: 3000 });
    await expect(page.locator('#greenList .die-row-card.is-rolled')).toHaveCount(1);
    await expect(page.locator('#comboPromptBanner')).toContainText('+');

    // Speaking timer starts cleanly
    await page.click('#speakingTimerBox button:has-text("15s")');
    await expect(page.locator('#speakTimerDisplay')).toHaveText('00:15');
    await page.click('#speakTimerToggleBtn');

    // Clean Exit returns to start screen without full reload
    await page.evaluate(() => { window.__sameDoc = true; });
    await page.click('#exitBtn');
    await expect(page.locator('#startScreen')).toBeVisible();
    expect(await page.evaluate(() => window.__sameDoc)).toBe(true);

    // Open Round Manager -> Bulk Import a 3-Dice round -> save in KlassKitSets -> play 3 dice
    await page.click('#headerEditBtn');
    await expect(page.locator('#setupModal')).toHaveClass(/open/);
    await page.click('#bulkImportBtn');
    await expect(page.locator('#rs-bulk-import')).toHaveClass(/open/);

    await page.fill(
      '#rs-bulk-import-textarea',
      '## Story Builder\nRobot | lost key | on Mars\nChef | found map | at school\nCat | baked cake | in park\nPilot | flew high | over sea\nWizard | cast spell | in tower\nFree | Free | Anywhere'
    );
    await page.click('#rs-bulk-import [data-role="confirm"]');
    await expect(page.locator('#col3EditorCard')).toBeVisible();

    await page.locator('[data-kk-inline-action="save"]').click();
    await page.fill('#role-speak-save-modal [data-role="name-input"]', 'Story 3-Dice');
    await page.click('#role-speak-save-modal [data-role="save-confirm"]');
    await expect(page.locator('[data-kk-inline-set-id]')).toContainText('Story 3-Dice');

    await page.click('#saveRoundsBtn');
    await page.click('#startSessionBtn');
    await expect(page.locator('#col3Board')).toBeVisible();
    await expect(page.locator('#blueList')).toContainText('on Mars');

    await page.click('#rollDiceBtn');
    await expect(page.locator('#blueList .die-row-card.is-rolled')).toHaveCount(1, { timeout: 3000 });

    // Reload preserves 3-dice saved set
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.click('#startSessionBtn');
    await expect(page.locator('#col3Board')).toBeVisible();

    errors.assertClean(expect);
  });
});
