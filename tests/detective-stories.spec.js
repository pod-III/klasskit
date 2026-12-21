const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('./helpers/test-env');

const APP_URL = '/apps/games/detective-stories/index.html';

test.describe('Detective Stories', () => {
  test('loads ready-to-play Class Host at 1366x768 with zero overflow and dominant board', async ({ context }) => {
    await setupTestEnv(context, { sandbox: true, clearStorage: true });
    const page = await context.newPage();
    await page.setViewportSize({ width: 1366, height: 768 });
    const errors = trackErrors(page);

    await page.goto(APP_URL, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1')).toContainText('The Tiny Orange Survivor');
    await expect(page.locator('.ds-premise-text')).toContainText('tiny orange friend');

    // Verify 1366x768 fit without horizontal or page-level vertical overflow
    const metrics = await page.evaluate(() => {
      const html = document.documentElement;
      const body = document.body;
      const main = document.querySelector('#workspace')?.getBoundingClientRect();
      const board = document.querySelector('.ds-host-main')?.getBoundingClientRect();
      return {
        scrollW: html.scrollWidth,
        clientW: html.clientWidth,
        scrollH: html.scrollHeight,
        clientH: html.clientHeight,
        bodyScrollH: body.scrollHeight,
        mainH: main?.height || 0,
        boardW: board?.width || 0,
        winW: window.innerWidth,
        winH: window.innerHeight
      };
    });

    expect(metrics.scrollW).toBeLessThanOrEqual(metrics.clientW + 1);
    expect(metrics.scrollH).toBeLessThanOrEqual(metrics.clientH + 1);
    expect(metrics.mainH / metrics.winH).toBeGreaterThanOrEqual(0.8);
    expect(metrics.boardW / metrics.winW).toBeGreaterThanOrEqual(0.5);

    expect(errors.pageErrors).toEqual([]);
    expect(errors.failedLocalRequests).toEqual([]);
  });

  test('supports clues, scoring, stamping, focus board, and team management', async ({ context }) => {
    await setupTestEnv(context, { sandbox: true, clearStorage: true });
    const page = await context.newPage();
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto(APP_URL, { waitUntil: 'domcontentloaded' });

    // Reveal Clue 1 -> Team A loses 10 points
    await page.getByRole('button', { name: /Reveal Clue 1/i }).click();
    await expect(page.locator('.ds-host-main')).toContainText('playing catch indoors');
    await expect(page.locator('.ds-team-card').first()).toContainText('-10');

    // Stamp a YES question
    await page.locator('#host-q-input').fill('Was there a pet in the room?');
    await page.locator('[data-action="stamp"][data-verdict="YES"]').click();
    await expect(page.locator('.ds-host-side')).toContainText('Was there a pet in the room?');
    await expect(page.locator('.ds-team-card').first()).toContainText('1 Qs');

    // Stamp SOLVED -> awards +100 and reveals final solution
    await page.locator('#host-q-input').fill('They broke the goldfish bowl!');
    await page.locator('[data-action="stamp"][data-verdict="SOLVED"]').click();
    await expect(page.locator('.ds-host-main')).toContainText('Final Solution');
    await expect(page.locator('.ds-team-card').first()).toContainText('90');

    // Add a 3rd team
    await page.locator('[data-action="add-team"]').click();
    await expect(page.locator('.ds-team-card')).toHaveCount(3);

    // Focus Board expands board and hides right panel
    await page.locator('[data-action="toggle-focus"]').click();
    await expect(page.locator('.ds-host-side')).toBeHidden();
    await page.locator('[data-action="toggle-focus"]').click();
    await expect(page.locator('.ds-host-side')).toBeVisible();
  });

  test('Solo Practice offline Smart Matcher handles Yes/No coaching, word boundaries, and solved phrases with no AI integration', async ({ context }) => {
    await setupTestEnv(context, { sandbox: true, clearStorage: true });
    const page = await context.newPage();
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto(APP_URL, { waitUntil: 'domcontentloaded' });

    await page.locator('#desktop-tabs [data-tab="ai"]').click();
    await expect(page.locator('text=Zero-Spoiler Solo Host')).toBeVisible();
    await expect(page.locator('#ai-engine-select')).toHaveCount(0);
    await expect(page.locator('#gemini-key-input')).toHaveCount(0);

    // Non-Yes/No coaching prompt
    await page.locator('#ai-q-input').fill('Why was it broken?');
    await page.locator('#ai-submit-btn').click();
    await expect(page.locator('#ai-log-scroll')).toContainText('Try a Yes/No question');

    // False substring check: "cat" must NOT match "catch" (cat is NO term -> NO)
    await page.locator('#ai-q-input').fill('Was there a cat?');
    await page.locator('#ai-submit-btn').click();
    await expect(page.locator('#ai-log-scroll')).toContainText('NO');

    // Solved detection
    await page.locator('#ai-q-input').fill('Did they break a goldfish fishbowl?');
    await page.locator('#ai-submit-btn').click();
    await expect(page.locator('#ai-log-scroll')).toContainText('SOLVED!');
  });

  test('Case Library keeps search focus, supports bulk import modal, and empty title fallback', async ({ context }) => {
    await setupTestEnv(context, { sandbox: true });
    const page = await context.newPage();
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto(APP_URL, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => localStorage.removeItem('klasskit_detective-stories_v1'));
    await page.reload({ waitUntil: 'domcontentloaded' });

    await page.locator('#desktop-tabs [data-tab="library"]').click();
    await expect(page.locator('#library-grid-wrap article')).toHaveCount(10);

    // Search retains focus and filters cleanly
    const search = page.locator('#lib-search');
    await search.fill('barbers');
    await page.waitForTimeout(160);
    await expect(page.locator('#library-grid-wrap article')).toHaveCount(1);
    await expect(search).toBeFocused();
    await search.fill('');
    await page.waitForTimeout(160);
    await expect(page.locator('#library-grid-wrap article')).toHaveCount(10);

    // Bulk import modal opens cleanly
    await page.locator('[data-action="open-bulk"]').click();
    await expect(page.getByText('Paste Mystery Cases')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByText('Paste Mystery Cases')).toBeHidden();

    // Create a new case leaving Title empty -> falls back to "Untitled Mystery"
    await page.locator('#new-case-btn').click();
    await page.locator('#case-maker-form textarea[name="premise"]').fill('A silent room has a ringing clock.');
    await page.locator('#case-maker-form textarea[name="answer"]').fill('It was a timer.');
    await page.locator('#case-maker-form button[type="submit"]').click();
    await expect(page.locator('#library-grid-wrap article')).toHaveCount(11);
    await expect(page.locator('#library-grid-wrap')).toContainText('Untitled Mystery');

    // Persistence check across reload
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('#library-grid-wrap article')).toHaveCount(11);
    await expect(page.locator('#library-grid-wrap')).toContainText('Untitled Mystery');
  });

  test('Student View (?player) hides host controls and mirrors live updates without spoilers', async ({ context }) => {
    await setupTestEnv(context, { sandbox: true, clearStorage: true });
    const hostPage = await context.newPage();
    const playerPage = await context.newPage();
    await hostPage.setViewportSize({ width: 1366, height: 768 });
    await playerPage.setViewportSize({ width: 1366, height: 768 });

    await hostPage.goto(APP_URL, { waitUntil: 'domcontentloaded' });
    await playerPage.goto(`${APP_URL}?player=1`, { waitUntil: 'domcontentloaded' });

    // Host controls hidden & solution NOT leaked
    await expect(playerPage.locator('#new-case-btn')).toBeHidden();
    await expect(playerPage.locator('#desktop-tabs')).toBeHidden();
    await expect(playerPage.locator('.ds-player-premise')).toContainText('tiny orange friend');
    await expect(playerPage.locator('body')).not.toContainText('pet goldfish');

    // Host reveals Clue 1 -> Student View mirrors it live without revealing answer
    await hostPage.getByRole('button', { name: /Reveal Clue 1/i }).click();
    await expect(playerPage.locator('#workspace')).toContainText('playing catch indoors');
    await expect(playerPage.locator('body')).not.toContainText('pet goldfish');
  });
});
