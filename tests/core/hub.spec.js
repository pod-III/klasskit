const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('KlassKit Hub & Landing', () => {
  for (const oldId of ['legacy', 'classic']) {
    test(`migrates the ${oldId} palette to Rainbow`, async ({ page }) => {
      const errors = trackErrors(page);
      await setupTestEnv(page, {
        storage: {
          klasskit_colorTheme: JSON.stringify(oldId),
          theme_hub: JSON.stringify('light'),
        },
      });

      await page.goto('/hub.html', { waitUntil: 'domcontentloaded' });
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'rainbow');
      expect(await page.evaluate(() => JSON.parse(localStorage.getItem('klasskit_colorTheme'))))
        .toBe('rainbow');
      expect(await page.evaluate(() => window.KlassKitTheme.getColorTheme())).toBe('rainbow');
      errors.assertClean(expect);
    });
  }

  test('shows one-word themes first and keeps Nusantara as the default palette', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page, {
      storage: { klasskit_colorTheme: null },
    });
    await page.goto('/hub.html', { waitUntil: 'domcontentloaded' });

    const choices = page.locator('#hub-palette-menu-list button[data-theme-id]');
    await expect(choices).toHaveCount(10);
    expect(await choices.evaluateAll(buttons => buttons.map(button => button.dataset.themeId)))
      .toEqual(['nusantara', 'rainbow', 'earthy', 'sky', 'forest', 'sunset-coral', 'berry-pop', 'solaris-gold', 'cobalt-lime', 'paper']);
    await expect(choices.first()).toHaveAttribute('aria-checked', 'true');
    await expect(choices.first()).toContainText('Nusantara');
    await expect(page.locator('html')).not.toHaveAttribute('data-theme');

    await page.evaluate(() => {
      const palette = window.HubSettings.sections
        .find(section => section.id === 'appearance').controls
        .find(control => control.id === 'color-theme');
      if (palette.options.map(option => option.id).join(',') !==
          window.KlassKitTheme.THEMES.map(theme => theme.id).join(',')) {
        throw new Error('Settings palette order does not match the theme picker');
      }
    });

    await page.evaluate(() => new Promise(resolve => {
      const iframe = document.createElement('iframe');
      iframe.id = 'theme-test-iframe';
      iframe.srcdoc = '<!doctype html><html><body></body></html>';
      iframe.addEventListener('load', resolve, { once: true });
      document.getElementById('tab-content-area').appendChild(iframe);
    }));
    await page.evaluate(() => Theme.setColorTheme('rainbow'));
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'rainbow');
    await expect(page.frameLocator('#theme-test-iframe').locator('html')).toHaveAttribute('data-theme', 'rainbow');
    await page.evaluate(() => Theme.setColorTheme('sky'));
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'sky');
    await expect(page.frameLocator('#theme-test-iframe').locator('html')).toHaveAttribute('data-theme', 'sky');
    await page.evaluate(() => Theme.setColorTheme('nusantara'));
    await expect(page.locator('html')).not.toHaveAttribute('data-theme');
    await expect(page.frameLocator('#theme-test-iframe').locator('html')).not.toHaveAttribute('data-theme');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('klasskit_colorTheme'))))
      .toBe('nusantara');

    errors.assertClean(expect);
  });

  test('applies Nusantara, Rainbow, and older theme IDs in the standalone app bootstrap', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.goto('/apps/printables/domino-maker/index.html', { waitUntil: 'domcontentloaded' });
    const themes = await page.evaluate(() => {
      return ['nusantara', 'legacy', 'classic', 'rainbow', 'sky'].map(theme => {
        document.documentElement.dataset.theme = 'forest';
        window.KlassKitBootstrap.applyTheme(null, false, theme);
        return document.documentElement.getAttribute('data-theme');
      });
    });
    expect(themes).toEqual([null, 'rainbow', 'rainbow', 'rainbow', 'sky']);
    errors.assertClean(expect);
  });

  test('applies Earthy, Sky, and Forest color themes with light/dark tokens', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page, {
      storage: {
        klasskit_colorTheme: JSON.stringify('earthy'),
        theme_hub: JSON.stringify('light'),
      },
    });

    await page.goto('/hub.html', { waitUntil: 'domcontentloaded' });
    await page.addStyleTag({ content: 'body { transition: none !important; }' });
    const root = page.locator('html');
    await expect(root).toHaveAttribute('data-theme', 'earthy');
    await expect(root).not.toHaveClass(/dark/);

    const cardColors = () => page.evaluate(() => {
      const card = document.createElement('div');
      card.className = 'bg-card text-ink border-2 border-line';
      document.body.appendChild(card);
      const styles = getComputedStyle(card);
      const colors = {
        background: styles.backgroundColor,
        text: styles.color,
        border: styles.borderTopColor,
      };
      card.remove();
      return colors;
    });
    const earthyLight = await cardColors();
    expect(earthyLight.background).toMatch(/^rgb\(/);
    expect(earthyLight.text).toMatch(/^rgb\(/);
    expect(earthyLight.border).toMatch(/^rgb\(/);
    expect(earthyLight.background).not.toBe(earthyLight.text);
    expect(earthyLight.background).not.toBe('rgba(0, 0, 0, 0)');

    await page.evaluate(() => window.KlassKitTheme.setDark(true));
    const earthyDarkBg = await page.locator('body').evaluate(el => getComputedStyle(el).backgroundColor);
    expect(earthyDarkBg).toMatch(/^rgb\(/);
    expect(earthyDarkBg).not.toBe(earthyLight.background);

    await page.evaluate(() => window.KlassKitTheme.setColorTheme('sky'));
    await expect(root).toHaveAttribute('data-theme', 'sky');
    const skyDarkBg = await page.locator('body').evaluate(el => getComputedStyle(el).backgroundColor);
    expect(skyDarkBg).toMatch(/^rgb\(/);
    expect(skyDarkBg).not.toBe(earthyDarkBg);

    await page.evaluate(() => window.KlassKitTheme.setDark(false));
    await page.evaluate(() => window.KlassKitTheme.setColorTheme('forest'));
    await expect(root).toHaveAttribute('data-theme', 'forest');
    const forestLightBg = await page.locator('body').evaluate(el => getComputedStyle(el).backgroundColor);
    expect(forestLightBg).toMatch(/^rgb\(/);
    expect(forestLightBg).not.toBe(skyDarkBg);
    expect(forestLightBg).not.toBe(earthyDarkBg);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('klasskit_colorTheme'))))
      .toBe('forest');

    errors.assertClean(expect);
  });

  test('public landing page loads cleanly', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page, { sandbox: false });

    await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).toBeVisible();
    await expect(page).toHaveTitle(/KlassKit/);
    errors.assertClean(expect);
  });

  test('hub loads catalog, supports search shortcut, theme toggle, split screen, and timer in Sandbox mode', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);

    await page.goto('/hub.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#hub-loading-state')).toBeHidden({ timeout: 30000 });
    await expect(page.locator('#landing-view')).toBeVisible();

    // "/" shortcut focuses search input and switches to filtered library grid
    await page.keyboard.press('/');
    const searchInput = page.locator('#search-input');
    await expect(searchInput).toBeFocused();
    await searchInput.fill('Domino');
    await expect(page.locator('#grid-library-all')).toBeVisible();
    await expect(page.locator('#grid-library-all')).toContainText('Domino Maker');

    // Theme toggle persists theme_hub (click visible desktop header toggle)
    const initialDark = await page.locator('html').evaluate(el => el.classList.contains('dark'));
    await page.locator('button[aria-label="Toggle Blackboard Mode"]').click();
    const afterToggleDark = await page.locator('html').evaluate(el => el.classList.contains('dark'));
    expect(afterToggleDark).toBe(!initialDark);

    // Open two activities into workspace tabs, open settings menu, and toggle Split Screen
    await page.evaluate(() => {
      window.GameModal.open('scoreboard');
      window.GameModal.open('scrambler');
    });
    const gameModal = page.locator('#game-modal');
    await expect(gameModal).toBeVisible();
    await expect(page.locator('#side-panel-tabs [role="tab"]')).toHaveCount(2);

    await page.locator('[data-action="toggleSettings"]').click();
    await expect(page.locator('#settings-menu')).not.toHaveClass(/pointer-events-none/);
    await page.locator('[data-action="toggleSplitScreen"]').click();
    await expect(page.locator('#tab-content-area')).toHaveClass(/split-mode/);

    // Toggle Universal Floating Timer
    await page.locator('[data-action="toggleTimer"]').click();
    await expect(page.locator('#universal-timer')).toBeVisible();

    errors.assertClean(expect);
  });

  test('shows theme transition buffer overlay during theme changes and hides once settled', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page, {
      reducedMotion: false,
      storage: {
        klasskit_colorTheme: JSON.stringify('nusantara'),
        theme_hub: JSON.stringify('light'),
      },
    });

    await page.goto('/hub.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#hub-loading-state')).toBeHidden({ timeout: 30000 });
    await page.waitForFunction(() => Boolean(window.App?._listenersAttached));
    const loader = page.locator('#hub-theme-loader');
    await expect(loader).toBeHidden();

    // Switching color theme shows the buffer immediately and dismisses it after settling
    await page.evaluate(() => Theme.setColorTheme('rainbow'));
    await expect(loader).toBeVisible();
    await expect(loader).toContainText('Applying Rainbow');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'rainbow');
    await expect(loader).toBeHidden({ timeout: 5000 });
    await expect(page.locator('html')).not.toHaveClass(/theme-switching/);

    // Toggling Blackboard Mode also triggers the buffer and settles cleanly
    await page.locator('button[aria-label="Toggle Blackboard Mode"]').click();
    await expect(loader).toBeVisible();
    await expect(loader).toContainText('Blackboard Mode');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await expect(loader).toBeHidden({ timeout: 5000 });
    await expect(page.locator('html')).not.toHaveClass(/theme-switching/);

    errors.assertClean(expect);
  });

  test('renders global Most Used rankings snapshot in Teacher Favourites and filters by role', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page, {
      sandbox: false,
      supabaseSession: {
        user: { id: 'teacher-most-used', email: 'teacher@klasskit.fun' },
      },
    });

    await page.route('**/@supabase/supabase-js*', async (route) => {
      await route.fulfill({
        contentType: 'application/javascript',
        body: `
          window.supabase = {
            createClient: () => {
              const queryChain = () => {
                const chain = {
                  select: () => chain,
                  insert: () => chain,
                  update: () => chain,
                  upsert: () => chain,
                  delete: () => chain,
                  eq: () => chain,
                  neq: () => chain,
                  in: () => chain,
                  order: () => chain,
                  limit: () => chain,
                  maybeSingle: async () => ({ data: { id: 'teacher-most-used', role: 'user', display_name: 'Teacher' }, error: null }),
                  single: async () => ({ data: { id: 'teacher-most-used', role: 'user', display_name: 'Teacher' }, error: null }),
                  then: (resolve, reject) => Promise.resolve({ data: [], error: null }).then(resolve, reject),
                };
                return chain;
              };
              return {
                auth: {
                  getSession: async () => ({ data: { session: { user: { id: 'teacher-most-used', email: 'teacher@klasskit.fun' } } } }),
                  getUser: async () => ({ data: { user: { id: 'teacher-most-used', email: 'teacher@klasskit.fun' } } }),
                  onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
                  signOut: async () => ({ error: null }),
                },
                from: () => queryChain(),
                rpc: async (fn) => {
                  if (fn === 'get_global_most_used_apps') {
                    return {
                      data: [
                        { canonical_tool: 'lesson-planner', rank: 1, share_pct: 25.0 },
                        { canonical_tool: 'dnd-hub', rank: 2, share_pct: 20.0 },
                        { canonical_tool: 'spreadsheet', rank: 3, share_pct: 15.0 },
                        { canonical_tool: 'wordsearch', rank: 4, share_pct: 18.4 },
                        { canonical_tool: 'card-maker', rank: 5, share_pct: 10.2 },
                        { canonical_tool: 'hangman', rank: 6, share_pct: 0.4 },
                        { canonical_tool: 'spinwheel', rank: 7, share_pct: 0.3 },
                        { canonical_tool: 'scoreboard', rank: 8, share_pct: 0.3 },
                        { canonical_tool: 'crossword', rank: 9, share_pct: 0.2 },
                        { canonical_tool: 'bingomaker', rank: 10, share_pct: 0.2 },
                      ],
                      error: null,
                    };
                  }
                  return { data: null, error: null };
                },
                storage: {
                  from: () => ({
                    upload: async () => ({ data: null, error: null }),
                    createSignedUrl: async () => ({ data: null, error: null }),
                    list: async () => ({ data: [], error: null }),
                    remove: async () => ({ data: [], error: null }),
                  }),
                },
              };
            },
          };
        `,
      });
    });

    await page.goto('/hub.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#hub-loading-state')).toBeHidden({ timeout: 30000 });
    await expect(page.locator('#landing-featured-card')).toHaveAttribute('data-mode', 'global-rankings');
    await expect(page.locator('#landing-featured-title')).toHaveText('Teacher Favourites');
    await expect(page.locator('#landing-featured-badge')).toHaveText('KlassKit Teacher Favorite');

    const tiles = page.locator('#landing-featured-gallery .lp-used-tile');
    await expect(tiles).toHaveCount(7);
    await expect(tiles.nth(0)).toContainText('Word Search');
    await expect(tiles.nth(0)).toContainText('#1');
    await expect(tiles.nth(1)).toContainText('Cards Maker');
    await expect(tiles.nth(1)).toContainText('#2');
    await expect(tiles.nth(2)).toContainText('Hangman');
    await expect(tiles.nth(2)).toContainText('#3');
    await expect(tiles.nth(6)).toContainText('Bingo Maker');
    await expect(tiles.nth(6)).toContainText('#7');
    await expect(page.locator('#landing-featured-gallery')).not.toContainText('%');
    await expect(page.locator('#landing-featured-gallery .lp-used-bar')).toHaveCount(0);

    await expect(page.locator('#landing-featured-gallery')).not.toContainText('Lesson Planner');
    await expect(page.locator('#landing-featured-gallery')).not.toContainText('D&D');

    // Also appears in the All Activities library view and is minimizable
    await page.evaluate(() => ViewManager.show('library-all'));
    const libSection = page.locator('#most-used-library-section');
    await expect(libSection).toBeVisible();
    await expect(libSection.locator('.lp-used-tile')).toHaveCount(7);
    await expect(libSection.locator('.lp-used-tile').nth(0)).toContainText('Word Search');
    await expect(libSection).not.toContainText('%');

    const toggleBtn = page.locator('#most-used-toggle-btn');
    await expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');
    await toggleBtn.click();
    await expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#most-used-library-list')).toBeHidden();
    await toggleBtn.click();
    await expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');
    await expect(libSection.locator('.lp-used-tile')).toHaveCount(7);

    // Clicking a tile launches the activity in the workspace modal
    await libSection.locator('.lp-used-tile').nth(0).click();
    await expect(page.locator('#game-modal')).toBeVisible();
    await expect(page.locator('#side-panel-tabs [role="tab"]')).toHaveCount(1);

    errors.assertClean(expect);
  });

  test('keeps static Teacher Favourites fallback when global rankings are empty', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);

    await page.goto('/hub.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#hub-loading-state')).toBeHidden({ timeout: 30000 });
    await expect(page.locator('#landing-featured-title')).toHaveText('Teacher Favourites');
    await expect(page.locator('#landing-featured-badge')).toHaveText('Most launched');
    await expect(page.locator('#landing-featured-gallery .lp-gallery-item')).toHaveCount(6);

    // Calling render with empty rows preserves fallback cleanly
    await page.evaluate(() => MostUsedApps.render([]));
    await expect(page.locator('#landing-featured-title')).toHaveText('Teacher Favourites');
    await expect(page.locator('#landing-featured-card')).toHaveAttribute('data-mode', 'fallback');

    errors.assertClean(expect);
  });

  test('header review button opens modal, closing prevents repeat prompts, and manual submit still works', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page, {
      sandbox: false,
      supabaseSession: {
        user: { id: 'user-review-1', email: 'teacher@klasskit.fun' },
      },
    });

    await page.route('**/@supabase/supabase-js*', (route) => {
      route.fulfill({
        status: 200,
        contentType: 'application/javascript',
        body: `
          window.supabase = {
            createClient: () => {
              const storeKey = '__kk_test_review_state';
              const readState = () => {
                try {
                  return JSON.parse(sessionStorage.getItem(storeKey) || '{"status":null,"dismissCalls":0,"submitCalls":0}');
                } catch (_) {
                  return { status: null, dismissCalls: 0, submitCalls: 0 };
                }
              };
              const writeState = (next) => sessionStorage.setItem(storeKey, JSON.stringify(next));
              const queryChain = () => {
                const chain = {
                  select: () => chain,
                  insert: () => chain,
                  update: () => chain,
                  upsert: () => chain,
                  delete: () => chain,
                  eq: () => chain,
                  neq: () => chain,
                  in: () => chain,
                  order: () => chain,
                  limit: () => chain,
                  maybeSingle: async () => ({ data: { id: 'user-review-1', role: 'user', display_name: 'Teacher' }, error: null }),
                  single: async () => ({ data: { id: 'user-review-1', role: 'user', display_name: 'Teacher' }, error: null }),
                  then: (resolve, reject) => Promise.resolve({ data: [], error: null }).then(resolve, reject),
                };
                return chain;
              };
              return {
                auth: {
                  getSession: async () => ({ data: { session: { user: { id: 'user-review-1', email: 'teacher@klasskit.fun' } } } }),
                  getUser: async () => ({ data: { user: { id: 'user-review-1', email: 'teacher@klasskit.fun' } } }),
                  onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
                  signOut: async () => ({ error: null }),
                },
                from: () => queryChain(),
                rpc: async (fn, args) => {
                  const s = readState();
                  if (fn === 'get_my_review_status') {
                    return { data: { status: s.status, cloud_apps_count: 18 }, error: null };
                  }
                  if (fn === 'dismiss_user_review_prompt') {
                    s.dismissCalls += 1;
                    if (!s.status) s.status = 'dismissed';
                    writeState(s);
                    return { data: { recorded: true, status: s.status }, error: null };
                  }
                  if (fn === 'submit_user_review') {
                    s.submitCalls += 1;
                    const alreadySubmitted = s.status === 'submitted';
                    s.status = 'submitted';
                    s.lastRating = args?.p_rating;
                    s.lastComment = args?.p_comment;
                    writeState(s);
                    return { data: { recorded: !alreadySubmitted, status: 'submitted' }, error: null };
                  }
                  return { data: null, error: null };
                },
                storage: {
                  from: () => ({
                    upload: async () => ({ data: null, error: null }),
                    createSignedUrl: async () => ({ data: null, error: null }),
                    list: async () => ({ data: [], error: null }),
                    remove: async () => ({ data: [], error: null }),
                  }),
                },
              };
            },
          };
        `,
      });
    });

    await page.goto('/hub.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#hub-loading-state')).toBeHidden({ timeout: 30000 });

    const reviewBtn = page.locator('#hub-review-btn');
    await expect(reviewBtn).toBeVisible();
    await expect(reviewBtn).toHaveAttribute('aria-label', 'Leave a Review');

    // Open manually from the header and close it — should persist dismissal
    await reviewBtn.click();
    const modal = page.locator('#user-review-modal');
    await expect(modal).toBeVisible();
    await modal.locator('[data-action="closeUserReview"]').last().click();
    await expect(modal).toBeHidden();

    const stored = await page.evaluate(() => localStorage.getItem('kk_review_prompt_done_user-review-1'));
    expect(stored).toBe('dismissed');

    // Reloading with 18 apps used should NOT auto-prompt again
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('#hub-loading-state')).toBeHidden({ timeout: 30000 });
    await page.waitForTimeout(3000);
    await expect(modal).toBeHidden();

    // Clicking the header Review button still allows submitting after a prior dismiss
    await reviewBtn.click();
    await expect(modal).toBeVisible();

    // Roving tabindex + Home/End keyboard navigation on star radiogroup
    const star1 = modal.locator('button[data-star="1"]');
    const star2 = modal.locator('button[data-star="2"]');
    const star5 = modal.locator('button[data-star="5"]');
    await expect(star1).toHaveAttribute('tabindex', '0');
    await expect(star2).toHaveAttribute('tabindex', '-1');
    await star1.focus();
    await page.keyboard.press('End');
    await expect(star5).toBeFocused();
    await expect(star5).toHaveAttribute('tabindex', '0');
    await expect(star1).toHaveAttribute('tabindex', '-1');
    await page.keyboard.press('Home');
    await expect(star1).toBeFocused();
    await page.keyboard.press('End');
    await expect(star5).toBeFocused();

    // Focus trap keeps Tab inside modal (Submit -> Close X)
    const submitBtn = modal.locator('#user-review-submit');
    const closeIconBtn = modal.locator('button[aria-label="Close review pop-up"]');
    await submitBtn.focus();
    await page.keyboard.press('Tab');
    await expect(closeIconBtn).toBeFocused();

    await modal.locator('#user-review-comment').fill('Super helpful for ESL lessons!');
    await submitBtn.click();
    await expect(modal).toBeHidden();

    await expect(reviewBtn).toHaveAttribute('aria-label', 'Review submitted — Thank you!');
    const finalStored = await page.evaluate(() => localStorage.getItem('kk_review_prompt_done_user-review-1'));
    expect(finalStored).toBe('submitted');

    // Subsequent click notifies user instead of reopening
    await reviewBtn.click();
    await expect(modal).toBeHidden();
    await expect(page.locator('.toast')).toContainText('already submitted');

    const state = await page.evaluate(() => JSON.parse(sessionStorage.getItem('__kk_test_review_state')));
    expect(state.dismissCalls).toBe(1);
    expect(state.submitCalls).toBe(1);
    expect(state.lastRating).toBe(5);
    expect(state.lastComment).toBe('Super helpful for ESL lessons!');

    errors.assertClean(expect);
  });
});
