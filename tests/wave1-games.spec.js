import { test, expect } from '@playwright/test';

const TINY_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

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
    if (url.includes('dictionaryapi.dev')) {
      return route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
    }
    return route.fulfill({ status: 200, contentType: 'application/javascript', body: '' });
  });
}

test.describe('Wave 1 Modernized Games', () => {

  test.describe('Fill in The Blank (fill-it)', () => {
    test('theme sync, Bulk Import alternative answers, Tap-to-Fill, Teams Mode, and legacy/sets persistence', async ({ page }) => {
      const errors = [];
      page.on('pageerror', (err) => errors.push(err.message));

      await stubExternalEnvironment(page, {
        seedFn: () => {
          localStorage.setItem('englishGameQuestions', JSON.stringify([
            { sentence: 'I _ home yesterday.', answer: 'went', clue: 'past of go' }
          ]));
        }
      });

      await page.goto('/apps/games/fill-it/index.html', { waitUntil: 'domcontentloaded' });
      await expect(page.locator('#sentenceContainer .answer-input')).toHaveCount(1);

      // Theme toggle works via theme-init.js
      await page.click('#themeToggleBtn');
      await expect(page.locator('html')).toHaveClass(/dark/);
      expect(await page.evaluate(() => localStorage.getItem('theme_fill-it'))).toBe('dark');
      await page.click('#themeToggleBtn');
      await expect(page.locator('html')).not.toHaveClass(/dark/);

      // Open editor, enable Teams Mode, Bulk Import with [went/walked|past tense], Tap-to-Fill & save
      await page.click('#manageBtn');
      await expect(page.locator('#manageModal')).toHaveClass(/open/);
      await page.click('#teamModeToggleBtn');
      await expect(page.locator('#teamScoreboardBar')).toBeVisible();
      await expect(page.locator('#teamCardsList .team-card')).toHaveCount(2);

      await page.click('#bulkImportBtn');
      await expect(page.locator('#fill-it-bulk-import')).toHaveClass(/open/);

      await page.fill(
        '#fill-it-bulk-import-textarea',
        '## Field Trip\nYesterday we [went/walked|past tense] to the park.\n---\n## Lunch\nThey [ate|past of eat] apples and [drank|past of drink] milk.'
      );
      await page.click('#fill-it-bulk-import [data-role="confirm"]');
      await expect(page.locator('#fill-it-bulk-import')).not.toHaveClass(/open/);

      // Save set in KlassKitSets before leaving editor
      await page.locator('[data-kk-inline-action="save"]').click();
      await page.fill('#fill-it-save-modal [data-role="name-input"]', 'Grammar Unit 1');
      await page.click('#fill-it-save-modal [data-role="save-confirm"]');
      await expect(page.locator('[data-kk-inline-set-id]')).toContainText('Grammar Unit 1');

      await page.click('#manageModal button:has-text("Save Changes")');
      await expect(page.locator('#manageModal')).not.toHaveClass(/open/);
      await expect(page.locator('#passageTitleBadge')).toHaveText('Field Trip');

      // Solve Passage #1 using alternative accepted answer "walked" -> awards +10 to score and Team 1
      await page.locator('#sentenceContainer .answer-input').first().fill('walked');
      await page.locator('#sentenceContainer .answer-input').first().press('Enter');
      await expect(page.locator('#roundCompleteModal')).toHaveClass(/open/);
      await expect(page.locator('#scoreDisplay')).toHaveText('10');
      await expect(page.locator('#teamCardsList .team-card').first()).toContainText('10');

      // Advance to Passage #2, switch to Tap-to-Fill inside Manage modal, and solve via Word Bank chips
      await page.click('#roundCompleteActionBtn');
      await expect(page.locator('#passageTitleBadge')).toHaveText('Lunch');
      await page.click('#manageBtn');
      await expect(page.locator('#manageModal')).toHaveClass(/open/);
      await page.click('#btnModeTap');
      await page.click('#manageModal button[aria-label="Close question editor"]');
      await expect(page.locator('#wordBankBar')).toBeVisible();

      await page.locator('#wordBankChips .word-bank-chip', { hasText: 'ate' }).click();
      await page.locator('#wordBankChips .word-bank-chip', { hasText: 'drank' }).click();
      await expect(page.locator('#roundCompleteModal')).toHaveClass(/open/);
      await expect(page.locator('#scoreDisplay')).toHaveText('20');

      // Reload verifies KlassKitSets saved deck persists
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(page.locator('#passageTitleBadge')).toHaveText('Field Trip');

      expect(errors).toEqual([]);
    });
  });

  test.describe('Spell It (spell-the-word)', () => {
    test('solves tiles, Challenge (+Distractors), Bulk Import hints, Clue Image + Listen-Only + Student View, and Retry Missed', async ({ context }) => {
      const page = await context.newPage();
      const playerPage = await context.newPage();
      const errors = [];
      page.on('pageerror', (err) => errors.push(err.message));
      playerPage.on('pageerror', (err) => errors.push(err.message));

      await stubExternalEnvironment(context);
      await page.goto('/apps/games/spell-the-word/index.html', { waitUntil: 'domcontentloaded' });
      await playerPage.goto('/apps/games/spell-the-word/index.html?player=1', { waitUntil: 'domcontentloaded' });

      // Bulk Import with hints
      await page.click('#settingsBtn');
      await expect(page.locator('#settingsModal')).toHaveClass(/open/);
      await page.click('#bulkImportBtn');
      await expect(page.locator('#spell-bulk-import')).toHaveClass(/open/);
      await page.fill('#spell-bulk-import-textarea', 'TIGER | Big striped cat\nCAT | Small pet');
      await page.click('#spell-bulk-import [data-role="confirm"]');
      await expect(page.locator('#settingsModal')).not.toHaveClass(/open/);

      // Hint banner shows TIGER's clue
      await expect(page.locator('#clueBanner')).toBeVisible();
      await expect(page.locator('#clueHintText')).toHaveText('Big striped cat');

      // Attach Clue Image for TIGER via KlassKitMediaInput URL modal
      await page.click('#settingsBtn');
      await page.click('#spellImgToggle');
      await expect(page.locator('#spellImgPanel')).toBeVisible();
      await page.click('[data-spell-img-url="TIGER"]');
      await expect(page.locator('#kk-media-url-modal')).toBeVisible();
      await page.fill('#kk-url-modal-input', TINY_PNG_DATA_URL);
      await page.click('#kk-url-modal-confirm');
      await expect(page.locator('[data-spell-img-preview="TIGER"]')).toHaveAttribute('src', TINY_PNG_DATA_URL);
      await page.click('#settingsModal button:has-text("Play This List Now")');

      // Clue image renders on Host AND syncs to Student View
      await expect(page.locator('#clueImage')).toBeVisible();
      await expect(page.locator('#clueImage')).toHaveAttribute('src', TINY_PNG_DATA_URL);
      await expect(playerPage.locator('#clueImage')).toBeVisible({ timeout: 10000 });
      await expect(playerPage.locator('#clueImage')).toHaveAttribute('src', TINY_PNG_DATA_URL);

      // Toggle Listen Only + Challenge Mode inside Settings modal -> verify on stage & Student View
      await page.click('#settingsBtn');
      await expect(page.locator('#settingsModal')).toHaveClass(/open/);
      await page.click('#clueModeToggleBtn');
      await expect(page.locator('#clueBanner')).toBeHidden();
      await expect(playerPage.locator('#clueBanner')).toBeHidden();
      await page.click('#clueModeToggleBtn');
      await page.click('#difficultyToggleBtn');
      await page.click('#settingsModal button:has-text("Play This List Now")');
      await expect(page.locator('#clueBanner')).toBeVisible();
      await expect(page.locator('#lettersContainer .letter-tile')).toHaveCount(7);

      // Use Hint on first letter of TIGER so TIGER counts as assisted/missed
      await page.click('#hintBtn');
      for (const ch of ['I', 'G', 'E', 'R']) {
        await page.locator('#lettersContainer .letter-tile', { hasText: new RegExp(`^${ch}$`) }).first().click();
      }
      await expect(page.locator('#feedbackModal')).toHaveClass(/open/);
      await page.click('#feedbackActionBtn');

      // Now on CAT cleanly solve without hint
      await expect(page.locator('#clueHintText')).toHaveText('Small pet');
      for (const ch of ['C', 'A', 'T']) {
        await page.locator('#lettersContainer .letter-tile', { hasText: new RegExp(`^${ch}$`) }).first().click();
      }
      await expect(page.locator('#feedbackModal')).toHaveClass(/open/);
      await expect(page.locator('#retryMissedBtn')).toBeVisible();

      // Retry Missed Words replays only TIGER (Word 1 of 1)
      await page.click('#retryMissedBtn');
      await expect(page.locator('#progressBadge')).toHaveText('Word 1 of 1');
      await expect(page.locator('#clueHintText')).toHaveText('Big striped cat');

      expect(errors).toEqual([]);
    });
  });

  test.describe('Flashcards (word-flashcard)', () => {
    test('Timed Drill, 3D Flip Deck + Bulk Import + Practice Missed, Quick Peek, Card Image + Student View, and KlassKitSets', async ({ context }) => {
      const page = await context.newPage();
      const playerPage = await context.newPage();
      const errors = [];
      page.on('pageerror', (err) => errors.push(err.message));
      playerPage.on('pageerror', (err) => errors.push(err.message));

      await stubExternalEnvironment(context);
      await page.goto('/apps/games/word-flashcard/index.html', { waitUntil: 'domcontentloaded' });
      await playerPage.goto('/apps/games/word-flashcard/index.html?player=1', { waitUntil: 'domcontentloaded' });

      // 1. Timed Drill: prep=0, pause (Space), skip (ArrowRight) -> Results
      await page.fill('#word-list-input', 'APPLE, BANANA');
      await page.fill('#prep-time-input', '0');
      await page.fill('#round-duration-input', '25');
      await page.click('#start-game-btn');

      await expect(page.locator('#game-screen')).toBeVisible();
      await expect(page.locator('#game-word')).toHaveText('APPLE');

      await page.keyboard.press('Space');
      await expect(page.locator('#pause-overlay')).toHaveClass(/opacity-100|^(?!.*opacity-0)/);
      await page.keyboard.press('ArrowRight');
      await expect(page.locator('#game-word')).toHaveText('BANANA');
      await page.keyboard.press('ArrowRight');
      await expect(page.locator('#results-screen')).toBeVisible();

      // Return to Setup
      await page.click('#restart-game-btn');
      await expect(page.locator('#teacher-console')).toBeVisible();

      // 2. Bulk Import Front | Back + Attach Card Image + Save with KlassKitSets
      await page.click('#bulkImportBtn');
      await expect(page.locator('#wf-bulk-import')).toHaveClass(/open/);
      await page.fill('#wf-bulk-import-textarea', 'SOLAR | Related to the sun\nORBIT | Path around a star');
      await page.click('#wf-bulk-import [data-role="confirm"]');

      await page.click('#wfImgToggle');
      await page.click('[data-wf-img-url="0"]');
      await expect(page.locator('#kk-media-url-modal')).toBeVisible();
      await page.fill('#kk-url-modal-input', TINY_PNG_DATA_URL);
      await page.click('#kk-url-modal-confirm');
      await expect(page.locator('[data-wf-img-preview="0"]')).toHaveAttribute('src', TINY_PNG_DATA_URL);

      // Save deck via KlassKitSets compact bar
      await page.click('[data-kk-bar="save"]');
      await page.fill('#word-flashcard-save-modal [data-role="name-input"]', 'Space Deck');
      await page.click('#word-flashcard-save-modal [data-role="save-confirm"]');

      // 3. 3D Flip Deck + Student View sync + Practice Missed Only
      await page.click('#modeBtnFlip');
      await page.click('#start-game-btn');

      await expect(page.locator('#game-word')).toHaveText('SOLAR');
      await expect(page.locator('#cardFrontImg')).toHaveAttribute('src', TINY_PNG_DATA_URL);
      await expect(playerPage.locator('#cardFrontImg')).toHaveAttribute('src', TINY_PNG_DATA_URL, { timeout: 10000 });

      await page.keyboard.press('Space');
      await expect(page.locator('#flashcard3d')).toHaveClass(/is-flipped/);
      await expect(page.locator('#cardBackText')).toHaveText('Related to the sun');
      await expect(playerPage.locator('#flashcard3d')).toHaveClass(/is-flipped/);

      // Mark Card 1 "Got It", Card 2 "Review Again" -> Results -> Practice Missed Only
      await page.click('#gotItBtn');
      await expect(page.locator('#game-word')).toHaveText('ORBIT');
      await page.click('#reviewAgainBtn');
      await expect(page.locator('#results-screen')).toBeVisible();
      await expect(page.locator('#practiceMissedBtn')).toBeVisible();

      await page.click('#practiceMissedBtn');
      await expect(page.locator('#word-counter-badge')).toHaveText('1 / 1');
      await expect(page.locator('#game-word')).toHaveText('ORBIT');

      // 4. Quick Peek mode flashes then covers with #peekCurtain, then reveals on Space
      await page.click('#setupNavBtn');
      await page.click('#modeBtnPeek');
      await page.selectOption('#peek-duration-select', '500');
      await page.click('#start-game-btn');

      await expect(page.locator('#peekCurtain')).toBeHidden();
      await expect(page.locator('#peekCurtain')).toBeVisible({ timeout: 2500 });
      await page.keyboard.press('Space');
      await expect(page.locator('#peekCurtain')).toBeHidden();

      // 5. Reload verifies KlassKitSets saved deck + Front | Back + image persist
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(page.locator('#word-list-input')).toHaveValue(/SOLAR \| Related to the sun/);
      await page.click('#wfImgToggle');
      await expect(page.locator('[data-wf-img-preview="0"]')).toHaveAttribute('src', TINY_PNG_DATA_URL);

      expect(errors).toEqual([]);
    });
  });

});
