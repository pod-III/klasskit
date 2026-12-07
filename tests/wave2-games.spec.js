import { test, expect } from '@playwright/test';

async function stubExternalEnvironment(target, { seedFn = null, seedArg = null } = {}) {
  await target.addInitScript(({ seedFnStr, seedArg }) => {
    localStorage.setItem('kk_mode', 'sandbox');
    if (seedFnStr) {
      const fn = eval('(' + seedFnStr + ')');
      fn(seedArg);
    }
  }, {
    seedFnStr: seedFn ? seedFn.toString() : null,
    seedArg
  });

  await target.route(/^https:\/\//, (route) => {
    const url = route.request().url();
    if (url.includes('supabase-js')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/javascript',
        body: 'window.supabase = { createClient: () => ({ auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } }) };'
      });
    }
    if (url.includes('lucide')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/javascript',
        body: 'window.lucide = { createIcons: () => {} };'
      });
    }
    if (url.includes('canvas-confetti')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/javascript',
        body: 'window.confetti = () => {};'
      });
    }
    return route.fulfill({ status: 200, contentType: 'application/javascript', body: '' });
  });
}

test.describe('Wave 2 Modernized Games', () => {

  test.describe('Stop the Bus (stop-the-bus)', () => {
    test('legacy load, dark mode, letter filter, Bulk Import + KlassKitSets, STOP THE BUS scorer, and flexible teams', async ({ page }) => {
      const errors = [];
      page.on('pageerror', (err) => errors.push(err.message));

      await stubExternalEnvironment(page, {
        seedFn: () => {
          localStorage.setItem('kk_stopbus_v3', JSON.stringify({
            categories: ['Legacy Animal', 'Legacy Country'],
            scores: [20, 10, 0, 0],
            teamNames: ['Alpha', 'Beta', 'Gamma', 'Delta'],
            usedLetters: ['A']
          }));
        }
      });

      await page.goto('/apps/games/stop-the-bus/index.html', { waitUntil: 'domcontentloaded' });
      await expect(page.locator('#categories-grid')).toContainText('Legacy Animal');
      await expect(page.locator('#scoreboard-container')).toContainText('Alpha');

      // Dark mode toggle via theme-init.js
      await page.click('#themeToggleBtn');
      await expect(page.locator('html')).toHaveClass(/dark/);
      expect(await page.evaluate(() => localStorage.getItem('theme_stop-the-bus'))).toBe('dark');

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

      expect(errors).toEqual([]);
    });
  });

  test.describe('Word Rush (word-rush)', () => {
    test('theme sync, Bulk Import playlist + KlassKitSets, Team Turns + A-Z keyboard + Student View, Undo, Pause, and Next Category', async ({ context }) => {
      const page = await context.newPage();
      const playerPage = await context.newPage();
      const errors = [];
      page.on('pageerror', (err) => errors.push(err.message));
      playerPage.on('pageerror', (err) => errors.push(err.message));

      await stubExternalEnvironment(context);
      await page.goto('/apps/games/word-rush/index.html', { waitUntil: 'domcontentloaded' });
      await playerPage.goto('/apps/games/word-rush/index.html?player=1', { waitUntil: 'domcontentloaded' });

      // Theme toggle
      await page.click('#themeToggleBtn');
      await expect(page.locator('html')).toHaveClass(/dark/);
      expect(await page.evaluate(() => localStorage.getItem('theme_word-rush'))).toBe('dark');
      await page.click('#themeToggleBtn');

      // Bulk Import 2-category playlist
      await page.click('#bulkImportBtn');
      await expect(page.locator('#wr-bulk-import')).toHaveClass(/open/);
      await page.fill('#wr-bulk-import-textarea', 'Animals\nFruits');
      await page.click('#wr-bulk-import [data-role="confirm"]');
      await expect(page.locator('#playlistCountBadge')).toHaveText('2 rounds');

      // Enable Team Turn Tracker + Last Team Standing
      await page.check('#teamModeToggle');
      await expect(page.locator('#teamConfigRow')).toBeVisible();
      await page.check('#eliminationModeToggle');

      // Save deck via KlassKitSets compact bar
      await page.click('[data-kk-bar="save"]');
      await page.fill('#word-rush-save-modal [data-role="name-input"]', 'Warmup Playlist');
      await page.click('#word-rush-save-modal [data-role="save-confirm"]');

      // Start game
      await page.click('#startGameBtn');
      await expect(page.locator('#game-screen')).toBeVisible();
      await expect(page.locator('#displayCategory')).toHaveText('Animals');
      await expect(page.locator('#teamTurnCard')).toBeVisible();
      await expect(playerPage.locator('#displayCategory')).toHaveText('Animals', { timeout: 10000 });

      // Claim letter 'A' via keyboard press KeyA -> disables tile, updates Team 1 score & switches turn to Team 2
      await page.keyboard.press('KeyA');
      await expect(page.locator('#letterGrid button[data-letter="A"]')).toBeDisabled();
      await expect(page.locator('#teamTurnList .team-turn-pill').first()).toContainText('1');
      await expect(page.locator('#teamTurnList .team-turn-pill').nth(1)).toHaveClass(/is-active-turn/);
      await expect(playerPage.locator('#letterGrid button').first()).toBeDisabled();

      // Undo restores 'A' and reverts Team 1 score & active turn
      await page.click('#undoBtn');
      await expect(page.locator('#letterGrid button[data-letter="A"]')).toBeEnabled();
      await expect(page.locator('#teamTurnList .team-turn-pill').first()).toContainText('0');
      await expect(page.locator('#teamTurnList .team-turn-pill').first()).toHaveClass(/is-active-turn/);

      // Space pauses timer
      await page.keyboard.press('Space');
      await expect(page.locator('#pauseBtnLabel')).toHaveText('Resume');
      await page.keyboard.press('Space');
      await expect(page.locator('#pauseBtnLabel')).toHaveText('Pause');

      // Next category switches to Fruits
      await page.click('#nextCatBtn');
      await expect(page.locator('#displayCategory')).toHaveText('Fruits');

      // Reload preserves saved playlist
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(page.locator('#categoryPlaylistInput')).toHaveValue(/Animals\nFruits/);

      expect(errors).toEqual([]);
    });
  });

  test.describe('Role & Speak (role-and-speak)', () => {
    test('no Font Awesome CDN, legacy restore, Virtual Dice Roll, Speaking Timer, clean Exit, 3-Dice Bulk Import + KlassKitSets', async ({ page }) => {
      const errors = [];
      page.on('pageerror', (err) => errors.push(err.message));

      await stubExternalEnvironment(page, {
        seedFn: () => {
          localStorage.setItem('kk_role_speak_state', JSON.stringify({
            rounds: [
              {
                yellow: ['No Point', 'Quietly', 'Happily', 'Quickly', 'Always', 'Free Point'],
                green: ['No Point', 'Sing', 'Dance', 'Jump', 'Laugh', 'Free Point']
              }
            ],
            currentRoundIdx: 0,
            scores: { 1: 3, 2: 5 }
          }));
        }
      });

      await page.goto('/apps/games/role-and-speak/index.html', { waitUntil: 'domcontentloaded' });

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

      expect(errors).toEqual([]);
    });
  });

});
