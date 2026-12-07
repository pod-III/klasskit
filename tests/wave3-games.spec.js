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

test.describe('Wave 3 Modernized Games', () => {

  test.describe('Story Ordering (story-ordering)', () => {
    test('zero Tone.js, legacy load on open stage, tap-to-swap & up/down, hint & reveal, multi-story Bulk Import + KlassKitSets', async ({ page }) => {
      const errors = [];
      page.on('pageerror', (err) => errors.push(err.message));

      await stubExternalEnvironment(page, {
        seedFn: () => {
          localStorage.setItem('storyOrderSentences_v2', [
            'First, wake up early.',
            'Next, eat breakfast.',
            'Then, take the bus.',
            'Finally, start class.'
          ].join('\n'));
        }
      });

      await page.goto('/apps/games/story-ordering/index.html', { waitUntil: 'domcontentloaded' });

      // Ensure Tone.js CDN was removed
      await expect(page.locator('script[src*="tone"]')).toHaveCount(0);

      // Non-blocking boot directly shows 4 timeline cards
      await expect(page.locator('#setup-modal')).not.toHaveClass(/open/);
      const cards = page.locator('#sentences-container .sentence-card');
      await expect(cards).toHaveCount(4);

      // Dark mode toggle via theme-init.js
      await page.click('#theme-toggle-btn');
      await expect(page.locator('html')).toHaveClass(/dark/);
      expect(await page.evaluate(() => localStorage.getItem('theme_story-ordering'))).toBe('dark');

      // Tap-to-swap card 0 and card 1
      const c0Before = (await cards.nth(0).locator('.flex-1').innerText()).trim();
      const c1Before = (await cards.nth(1).locator('.flex-1').innerText()).trim();
      await cards.nth(0).click();
      await expect(cards.nth(0)).toHaveClass(/is-selected/);
      await cards.nth(1).click();
      expect((await cards.nth(0).locator('.flex-1').innerText()).trim()).toBe(c1Before);
      expect((await cards.nth(1).locator('.flex-1').innerText()).trim()).toBe(c0Before);

      // Move Up button reverses swap
      await cards.nth(1).locator('[data-action="up"]').click();
      expect((await cards.nth(0).locator('.flex-1').innerText()).trim()).toBe(c0Before);

      // Check & Hint lock slot #1
      await page.click('#check-btn');
      await page.click('#hint-btn');
      await expect(page.locator('#sentences-container .sentence-card[data-locked="true"]')).not.toHaveCount(0);

      // Reveal solves the story
      await page.click('#reveal-btn');
      await expect(page.locator('#message-box')).toHaveAttribute('data-tone', 'success');
      await expect(page.locator('#sentences-container .sentence-card[data-locked="true"]')).toHaveCount(4);

      // Multi-story Bulk Import + KlassKitSets
      await page.click('#settings-btn');
      await expect(page.locator('#setup-modal')).toHaveClass(/open/);
      await page.click('#bulk-import-btn');
      await expect(page.locator('#so-bulk-import')).toHaveClass(/open/);

      await page.fill('#so-bulk-import-textarea', '## Story A\nOne.\nTwo.\nThree.\n---\n## Story B\nAlpha.\nBeta.\nGamma.');
      await page.click('#so-bulk-import [data-role="confirm"]');
      await expect(page.locator('#so-bulk-import')).not.toHaveClass(/open/);

      await page.locator('[data-kk-inline-action="save"]').click();
      await page.fill('#story-ordering-save-modal [data-role="name-input"]', 'Two Stories Pack');
      await page.click('#story-ordering-save-modal [data-role="save-confirm"]');
      await expect(page.locator('[data-kk-inline-set-id]')).toContainText('Two Stories Pack');

      await page.click('#start-game-btn');
      await expect(page.locator('#story-deck-nav')).toBeVisible();
      await expect(page.locator('#story-deck-label')).toContainText('Story A (1 of 2)');

      await page.click('#next-story-btn');
      await expect(page.locator('#story-deck-label')).toContainText('Story B (2 of 2)');
      await expect(page.locator('#sentences-container')).toContainText('Alpha.');

      // Reload persists KlassKitSets deck
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(page.locator('#story-deck-nav')).toBeVisible();
      await expect(page.locator('#story-deck-label')).toContainText('Story A (1 of 2)');

      expect(errors).toEqual([]);
    });
  });

  test.describe('Memory Card (card-memory)', () => {
    test('theme sync, Memory Blitz, Pairs Match with Bulk Import + Media URL + 2 teams, Whats Missing, and KlassKitSets reload', async ({ page }) => {
      const errors = [];
      page.on('pageerror', (err) => errors.push(err.message));

      await stubExternalEnvironment(page);
      await page.goto('/apps/games/card-memory/index.html', { waitUntil: 'domcontentloaded' });

      // Theme sync via theme-init.js
      await page.click('#theme-btn');
      await expect(page.locator('html')).toHaveClass(/dark/);
      expect(await page.evaluate(() => localStorage.getItem('theme_card-memory'))).toBe('dark');

      // Blitz mode: Start -> Hide -> Reveal
      await page.click('#btn-start');
      await page.click('#btn-hide');
      await expect(page.locator('.memory-card-inner.rotate-y-180')).toHaveCount(8);
      await page.click('#controls-reveal button:has-text("Reveal Answers")');
      await expect(page.locator('.memory-card-inner.rotate-y-180')).toHaveCount(0);

      // Setup + Bulk Import Pairs + KlassKitMediaInput Image URL + KlassKitSets Save
      await page.click('#setup-btn');
      await expect(page.locator('#setup-modal')).toHaveClass(/open/);

      await page.click('#bulk-import-btn');
      await expect(page.locator('#cm-bulk-import')).toHaveClass(/open/);
      await page.fill('#cm-bulk-import-textarea', 'Hot | Cold\nBig | Small\nFast | Slow');
      await page.click('#cm-bulk-import [data-role="confirm"]');
      await expect(page.locator('#cm-bulk-import')).not.toHaveClass(/open/);

      const svgImg = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="red"/></svg>';
      await page.click('#add-image-url-btn');
      await expect(page.locator('#kk-media-url-modal')).toBeVisible();
      await page.fill('#kk-url-modal-input', svgImg);
      await page.click('#kk-url-modal-confirm');
      await expect(page.locator('#image-preview img')).toHaveCount(1);

      await page.selectOption('#input-mode', 'pairs');
      await page.selectOption('#input-teams', '2');

      await page.locator('[data-kk-inline-action="save"]').click();
      await page.fill('#card-memory-save-modal [data-role="name-input"]', 'Opposites & Picture');
      await page.click('#card-memory-save-modal [data-role="save-confirm"]');
      await expect(page.locator('[data-kk-inline-set-id]')).toContainText('Opposites & Picture');

      await page.click('#setup-modal button:has-text("Apply & Play")');

      // Pairs Match verification: 4 pairs (8 cards), flip pair_0 -> Team 1 gets 1 pt
      await expect(page.locator('#pairs-scoreboard')).toBeVisible();
      await expect(page.locator('#game-grid .memory-card-shell')).toHaveCount(8);
      const pairZeroCards = page.locator('#game-grid .memory-card-shell[data-pair-id="pair_0"]');
      await expect(pairZeroCards).toHaveCount(2);
      await pairZeroCards.nth(0).click();
      await pairZeroCards.nth(1).click();
      await expect(page.locator('#pairs-teams-list .team-score-chip').first()).toContainText('1');
      await expect(page.locator('#pairs-progress-badge')).toContainText('1 / 4 pairs');

      // What's Missing mode verification (configured from Setup menu)
      await page.click('#setup-btn');
      await expect(page.locator('#setup-modal')).toHaveClass(/open/);
      await page.selectOption('#input-mode', 'missing');
      await page.click('#setup-modal button:has-text("Apply & Play")');
      await page.click('#btn-vanish');
      await expect(page.locator('[data-missing-slot="true"] .memory-card-inner.rotate-y-180')).toHaveCount(1);
      await page.click('#btn-reveal-missing');
      await expect(page.locator('[data-missing-slot="true"] .memory-card-inner.rotate-y-180')).toHaveCount(0);

      // Reload restores persisted KlassKitSets deck
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(page.locator('#game-grid')).toContainText('Hot');

      expect(errors).toEqual([]);
    });
  });

  test.describe('Memory Block (memory-block)', () => {
    test('immediately visible board, 2x3 grid, Bulk Import + Media URL + KlassKitSets, Reverse mode + keyboard 1-6, and Team mode', async ({ page }) => {
      const errors = [];
      page.on('pageerror', (err) => errors.push(err.message));

      await stubExternalEnvironment(page);
      await page.goto('/apps/games/memory-block/index.html', { waitUntil: 'domcontentloaded' });

      // Immediately visible arcade board (no blocking modal)
      await expect(page.locator('#pad-grid')).toBeVisible();
      await expect(page.locator('#pad-grid > button')).toHaveCount(4);

      // Theme sync via theme-init.js
      await page.click('#theme-toggle-btn');
      await expect(page.locator('html')).toHaveClass(/dark/);
      expect(await page.evaluate(() => localStorage.getItem('theme_memory-block'))).toBe('dark');

      // Customize: switch to 2x3 + Reverse Mode + Fast + Bulk Import labels + URL image + 2 Teams + KlassKitSets save
      await page.click('#customize-btn');
      await expect(page.locator('#setup-modal')).toHaveClass(/open/);

      await page.click('#mode-2x3');
      await expect(page.locator('#pad-grid > button')).toHaveCount(6);

      await page.click('#bulk-import-btn');
      await expect(page.locator('#mb-bulk-import')).toHaveClass(/open/);
      await page.fill('#mb-bulk-import-textarea', 'Apple\nBanana\nCherry\nDate\nElderberry\nFig');
      await page.click('#mb-bulk-import [data-role="confirm"]');
      await expect(page.locator('#mb-bulk-import')).not.toHaveClass(/open/);

      const svgImg = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="green"/></svg>';
      await page.click('[data-url-pad="pink"]');
      await expect(page.locator('#kk-media-url-modal')).toBeVisible();
      await page.fill('#kk-url-modal-input', svgImg);
      await page.click('#kk-url-modal-confirm');
      await expect(page.locator('#preview-pink img')).toHaveCount(1);

      await page.click('[data-play-mode="reverse"]');
      await page.click('[data-speed="fast"]');

      await page.locator('[data-kk-inline-action="save"]').click();
      await page.fill('#memory-block-save-modal [data-role="name-input"]', 'Six Fruits Pack');
      await page.click('#memory-block-save-modal [data-role="save-confirm"]');
      await expect(page.locator('[data-kk-inline-set-id]')).toContainText('Six Fruits Pack');

      await page.click('#save-btn');
      await expect(page.locator('#setup-modal')).not.toHaveClass(/open/);
      await expect(page.locator('#pad-grid')).toContainText('Apple');
      await expect(page.locator('#pad-grid')).toContainText('Fig');
      await expect(page.locator('#img-display-pink')).toHaveCount(1);

      // Start Reverse + Fast sequence
      await page.click('#start-btn');

      await expect.poll(async () => await page.evaluate(() => window.__MB_TEST_STATE__.canClick)).toBe(true);

      // Replay Pattern helper re-plays sequence then returns turn
      await page.click('#replay-btn');
      await expect.poll(async () => await page.evaluate(() => window.__MB_TEST_STATE__.canClick)).toBe(true);

      // Enter level 1 key via keyboard
      const lvl1Key = await page.evaluate(() => {
        const st = window.__MB_TEST_STATE__;
        const padId = st.sequence[0];
        const btn = document.getElementById(padId);
        return btn ? btn.dataset.padIndex : '1';
      });
      await page.keyboard.press(lvl1Key);
      await expect(page.locator('#level-title')).toHaveText('Level 2');
      await expect(page.locator('#score')).toHaveText('1');

      // Wait for level 2 turn then solve IN REVERSE ORDER
      await expect.poll(async () => await page.evaluate(() => window.__MB_TEST_STATE__.canClick)).toBe(true);
      const revKeys = await page.evaluate(() => {
        const st = window.__MB_TEST_STATE__;
        return st.sequence.slice().reverse().map((id) => document.getElementById(id)?.dataset.padIndex || '1');
      });
      for (const k of revKeys) {
        await page.keyboard.press(k);
      }
      await expect(page.locator('#level-title')).toHaveText('Level 3');
      await expect(page.locator('#score')).toHaveText('2');

      // Enable Team Turn Mode inside Setup -> displays 2 teams with hearts on stage
      await page.click('#customize-btn');
      await page.selectOption('#team-mode-select', '2');
      await page.click('#save-btn');
      await expect(page.locator('#team-strip')).toBeVisible();
      await expect(page.locator('#team-strip .mb-team-chip')).toHaveCount(2);

      // Reload persists 2x3 custom pads via KlassKitSets
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(page.locator('#pad-grid > button')).toHaveCount(6);
      await expect(page.locator('#pad-grid')).toContainText('Apple');

      expect(errors).toEqual([]);
    });
  });

});
