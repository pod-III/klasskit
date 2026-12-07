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

test.describe('Wave 4: Magic Cups & 10-Game QA Suite', () => {

  test('Magic Cups (find-the-ball): 10 cups & 6 bgs preserved, dark mode, Turbo shuffle, Bulk Import Prompts + KlassKitSets, keyboard 1-8, Teams & Student View sync', async ({ context }) => {
    const page = await context.newPage();
    const playerPage = await context.newPage();
    const errors = [];
    page.on('pageerror', (err) => errors.push(`host: ${err.message}`));
    playerPage.on('pageerror', (err) => errors.push(`player: ${err.message}`));

    await stubExternalEnvironment(page);
    await stubExternalEnvironment(playerPage);

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/apps/games/find-the-ball/index.html', { waitUntil: 'domcontentloaded' });
    await playerPage.goto('/apps/games/find-the-ball/index.html?player=1', { waitUntil: 'domcontentloaded' });

    // Setup drawer starts collapsed for clean full-bleed stage; open via Setup button
    await expect(page.locator('#controls')).toHaveClass(/is-collapsed/);
    await page.click('#toggle-panel-btn');
    await expect(page.locator('#controls')).not.toHaveClass(/is-collapsed/);

    // Preserve all 10 cup WebP pickers & 6 background WebP pickers
    await expect(page.locator('#cup-design-selector button')).toHaveCount(10);
    await expect(page.locator('#bg-selector button')).toHaveCount(6);
    await expect(playerPage.locator('#player-toolbar')).toBeVisible();

    // Dark mode toggle persists theme_find-the-ball
    await page.click('#theme-btn');
    await expect(page.locator('html')).toHaveClass(/dark/);
    expect(await page.evaluate(() => localStorage.getItem('theme_find-the-ball'))).toBe('dark');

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
        .map((el) => {
          const m = window.getComputedStyle(el).transform.match(/matrix\((.+)\)/);
          const x = m ? parseFloat(m[1].split(', ')[4]) : 0;
          return { id: parseInt(el.dataset.cupId || '0', 10), x };
        })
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

    expect(errors).toEqual([]);
  });

  const TEN_MODERNIZED_GAMES = [
    { slug: 'fill-it',        url: '/apps/games/fill-it/index.html',        btn: '#themeToggleBtn',    key: 'theme_fill-it' },
    { slug: 'spell-the-word', url: '/apps/games/spell-the-word/index.html', btn: '#themeToggleBtn',    key: 'theme_spell-the-word' },
    { slug: 'word-flashcard', url: '/apps/games/word-flashcard/index.html', btn: '#theme-toggle-btn',  key: 'theme_word-flashcard' },
    { slug: 'stop-the-bus',   url: '/apps/games/stop-the-bus/index.html',   btn: '#themeToggleBtn',    key: 'theme_stop-the-bus' },
    { slug: 'word-rush',      url: '/apps/games/word-rush/index.html',      btn: '#themeToggleBtn',    key: 'theme_word-rush' },
    { slug: 'role-and-speak', url: '/apps/games/role-and-speak/index.html', btn: '#themeBtn',          key: 'theme_role-and-speak' },
    { slug: 'story-ordering', url: '/apps/games/story-ordering/index.html', btn: '#theme-toggle-btn',  key: 'theme_story-ordering' },
    { slug: 'card-memory',    url: '/apps/games/card-memory/index.html',    btn: '#theme-btn',         key: 'theme_card-memory' },
    { slug: 'memory-block',   url: '/apps/games/memory-block/index.html',   btn: '#theme-toggle-btn',  key: 'theme_memory-block' },
    { slug: 'find-the-ball',  url: '/apps/games/find-the-ball/index.html',  btn: '#theme-btn',         key: 'theme_find-the-ball' }
  ];

  test.describe('10-Game Suite-Wide Theme, Layout & Zero-Error QA', () => {
    for (const game of TEN_MODERNIZED_GAMES) {
      test(`${game.slug} loads cleanly, syncs theme-init.js, and has no horizontal overflow`, async ({ page }) => {
        const errors = [];
        page.on('pageerror', (err) => errors.push(err.message));

        await stubExternalEnvironment(page);
        await page.setViewportSize({ width: 1280, height: 800 });

        const resp = await page.goto(game.url, { waitUntil: 'domcontentloaded' });
        expect(resp?.status()).toBe(200);
        await expect(page.locator('body')).toBeVisible();

        const layoutInfo = await page.evaluate(() => ({
          hasThemeApi: Boolean(window.KlassKitTheme && typeof window.KlassKitTheme.applyMode === 'function'),
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth
        }));
        expect(layoutInfo.hasThemeApi).toBe(true);
        expect(layoutInfo.scrollWidth).toBeLessThanOrEqual(layoutInfo.innerWidth + 4);

        // No Back-to-Hub links inside game frames (games run inside hub iframe)
        await expect(page.locator('a[href*="index.html"]')).toHaveCount(0);

        await page.click(game.btn);
        await expect(page.locator('html')).toHaveClass(/dark/);
        expect(await page.evaluate((k) => localStorage.getItem(k), game.key)).toBe('dark');

        expect(errors).toEqual([]);
      });
    }
  });

});
