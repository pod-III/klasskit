const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors, assertModernGameChrome } = require('../helpers/test-env');

test.describe('Undercover (Modernized)', () => {
  test('legacy load, theme sync, Bulk Import, KlassKitSets, Pass & Reveal, Debate, Teacher View, Elimination & Next Round', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page, {
      storage: {
        undercoverConfig: {
          playerNames: ['Legacy A', 'Legacy B', 'Legacy C'],
          spies: 1,
          mrWhite: 0,
          wordMode: 'random',
        },
      },
    });
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/apps/games/undercover/index.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#app')).toContainText('Legacy A');

    await assertModernGameChrome(page, expect, {
      themeBtn: '#themeToggleBtn',
      themeKey: 'theme_undercover',
      restoreLight: true,
    });

    // Open Roles modal & close
    await page.click('#rulesBtn');
    await expect(page.locator('#rulesModal')).toHaveClass(/flex/);
    await page.click('#rulesModal button:has-text("Got It!")');
    await expect(page.locator('#rulesModal')).toHaveClass(/hidden/);

    // Bulk Import 4 students (replace existing)
    await page.click('#bulkStudentsBtn');
    await expect(page.locator('#uc-bulk-students')).toHaveClass(/open/);
    await page.fill('#uc-bulk-students-textarea', 'Maya\nLeo\nSiti\nBudi');
    await page.check('#uc-bulk-students input[type="checkbox"]');
    await page.click('#uc-bulk-students [data-role="confirm"]');
    await expect(page.locator('#uc-bulk-students')).not.toHaveClass(/open/);
    await expect(page.locator('#app')).toContainText('Maya');
    await expect(page.locator('#app')).toContainText('Budi');
    await expect(page.locator('#app')).not.toContainText('Legacy A');

    // Select topic & save via KlassKitSets
    await page.getByRole('button', { name: 'Food & Drink' }).click();
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.fill('#undercover-save-modal [data-role="name-input"]', 'Grade 5 Food');
    await page.click('#undercover-save-modal [data-role="save-confirm"]');
    await expect(page.locator('[data-kk-bar="rename"]')).toContainText('Grade 5 Food');

    // Reload preserves KlassKitSets saved roster
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('#app')).toContainText('Maya');

    // Start game -> Pass & Reveal for all 4 players
    await page.click('#startGameBtn');
    for (let i = 0; i < 4; i++) {
      await expect(page.locator('#revealWordBtn')).toBeVisible();
      await page.click('#revealWordBtn');
      await expect(page.locator('#gotItBtn')).toBeVisible();
      await page.click('#gotItBtn');
    }

    // Debate screen
    await expect(page.locator('#app')).toContainText('The Debate');
    await expect(page.locator('#app')).toContainText('4 Alive');

    // Cycle ESL Clue Starter & start 30s timer
    const firstClue = await page.locator('#clueStarterText').textContent();
    await page.click('button:has-text("Next Prompt")');
    await expect(page.locator('#clueStarterText')).not.toHaveText(firstClue);

    await page.click('button:has-text("30s")');
    await expect(page.locator('#timerDisplay')).toHaveText('0:30');

    // Open Teacher View & Peek
    await page.click('#teacherViewBtn');
    await expect(page.locator('#teacherModal')).toHaveClass(/flex/);
    await page.click('#teacherPeekBtn');
    await expect(page.locator('#teacherShield')).toHaveClass(/is-unblurred/);
    await page.click('#teacherModal button[aria-label="Close Teacher View"]');
    await expect(page.locator('#teacherModal')).toHaveClass(/hidden/);

    // Eliminate players until Game Over
    for (let step = 0; step < 3; step++) {
      const gameoverVisible = await page.locator('#playNextRoundBtn').isVisible();
      if (gameoverVisible) break;
      await page.locator('button:has-text("Eliminate")').first().click();
      await expect(page.locator('#eliminationModal')).toHaveClass(/flex/);
      await page.click('#continueEliminationBtn');
    }

    await expect(page.locator('#playNextRoundBtn')).toBeVisible();
    await page.click('#playNextRoundBtn');
    await expect(page.locator('#roundHeaderBadge')).toContainText('Round 2');
    await expect(page.locator('#revealWordBtn')).toBeVisible();

    errors.assertClean(expect);
  });
});
