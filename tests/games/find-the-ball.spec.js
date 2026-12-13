const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors, assertModernGameChrome } = require('../helpers/test-env');

test.describe('Wave 4: Magic Cups (find-the-ball)', () => {
  test('10 cups & 6 bgs preserved, dark mode, Turbo shuffle, Bulk Import Prompts + KlassKitSets, keyboard 1-8, Teams & Student View sync', async ({ context }) => {
    await setupTestEnv(context);
    const page = await context.newPage();
    const playerPage = await context.newPage();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await playerPage.emulateMedia({ reducedMotion: 'reduce' });
    const hostErrors = trackErrors(page);
    const playerErrors = trackErrors(playerPage);

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/apps/games/find-the-ball/index.html', { waitUntil: 'domcontentloaded' });
    await playerPage.goto('/apps/games/find-the-ball/index.html?player=1', { waitUntil: 'domcontentloaded' });

    await assertModernGameChrome(page, expect, {
      themeBtn: '#theme-btn',
      themeKey: 'theme_find-the-ball',
      restoreLight: false,
    });

    // Setup drawer starts collapsed for clean full-bleed stage; open via Setup button
    await expect(page.locator('#controls')).toHaveClass(/is-collapsed/);
    await page.click('#toggle-panel-btn');
    await expect(page.locator('#controls')).not.toHaveClass(/is-collapsed/);

    // Preserve all 10 cup WebP pickers & 6 background WebP pickers
    await expect(page.locator('#cup-design-selector button')).toHaveCount(10);
    await expect(page.locator('#bg-selector button')).toHaveCount(6);
    await expect(playerPage.locator('#player-toolbar')).toBeVisible();

    // Prompts Tab: enable Prompt-Under-Cup + Bulk Import + KlassKitSets save
    await page.click('[data-drawer-tab="prompts"]');
    await page.check('#prompt-mode-toggle');

    await page.click('#bulk-import-btn');
    await expect(page.locator('#ftb-bulk-import')).toHaveClass(/open/);
    await page.fill('#ftb-bulk-import-textarea', 'Name 3 wild animals.\nSay a past tense sentence.\nSpell the word ELEPHANT.');
    await page.click('#ftb-bulk-import [data-role="confirm"]');
    await expect(page.locator('#ftb-bulk-import')).not.toHaveClass(/open/);

    await page.locator('[data-kk-inline-action="save"]').click();
    await page.fill('#find-the-ball-save-modal [data-role="name-input"]', 'Animal Challenges');
    await page.click('#find-the-ball-save-modal [data-role="save-confirm"]');
    await expect(page.locator('[data-kk-inline-set-id]')).toContainText('Animal Challenges');

    // Back to Stage tab: select Turbo preset & 2 Teams, then close drawer
    await page.click('[data-drawer-tab="stage"]');
    await page.click('[data-shuffle-preset="turbo"]');
    await page.selectOption('#team-mode-select', '2');
    await expect(page.locator('#team-scoreboard .ftb-team-chip')).toHaveCount(2);
    await page.click('#toggle-panel-btn');
    await expect(page.locator('#controls')).toHaveClass(/is-collapsed/);

    // Start round & wait for shuffle completion
    await page.click('#start-btn');
    await expect.poll(
      async () => await page.evaluate(() => window.__FTB_TEST_STATE__.isPlaying && !window.__FTB_TEST_STATE__.isShuffling),
      { timeout: 10000 }
    ).toBe(true);

    // Determine visual 1-based slot index (1..3) of the winning ball cup and press digit key
    const winningDigitKey = await page.evaluate(() => {
      const st = window.__FTB_TEST_STATE__;
      const targetId = st.ballPositions[0];
      const cups = Array.from(document.querySelectorAll('.cup-container'))
        .map((el) => ({
          id: parseInt(el.dataset.cupId || '0', 10),
          x: el.getBoundingClientRect().left,
        }))
        .sort((a, b) => a.x - b.x);
      const posIdx = cups.findIndex((c) => c.id === targetId);
      return String(posIdx + 1);
    });

    await page.keyboard.press(winningDigitKey);

    await expect(page.locator('#status-text')).toHaveText('ALL FOUND!');
    await expect(page.locator('#prompt-banner')).toBeVisible();
    await expect(page.locator('#prompt-banner-text')).toContainText('Name 3 wild animals.');
    await expect(page.locator('#team-scoreboard .ftb-team-chip').first()).toContainText('1');

    // Verify Student View (?player=1) mirrors prompt banner and round status
    await expect(playerPage.locator('#student-round-display')).toHaveText('ALL FOUND!');
    await expect(playerPage.locator('#student-prompt-banner')).toBeVisible();
    await expect(playerPage.locator('#student-prompt-text')).toContainText('Name 3 wild animals.');

    // Reload host page verifies persisted KlassKitSets prompt deck & team count
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.click('#toggle-panel-btn');
    await page.click('[data-drawer-tab="prompts"]');
    await expect(page.locator('#prompts-input')).toHaveValue(/Name 3 wild animals/);

    hostErrors.assertClean(expect);
    playerErrors.assertClean(expect);
  });
});
