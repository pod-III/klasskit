const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors, assertModernGameChrome } = require('../helpers/test-env');

test.describe('Story Dice 3D (story-dice)', () => {
  test('renders 3D tabletop at 1366x768, stays idle-still, rolls, locks, switches scenes/decks, and syncs Broadcast', async ({ context }) => {
    test.setTimeout(90000);
    await setupTestEnv(context);
    const page = await context.newPage();
    const playerPage = await context.newPage();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await playerPage.emulateMedia({ reducedMotion: 'reduce' });
    const errors = trackErrors(page);
    const playerErrors = trackErrors(playerPage);

    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/apps/games/storydice/index.html', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.__STORYDICE_TEST_STATE__));

    // WebGL canvas visible & dominates viewport
    await expect(page.locator('#webgl-fallback')).toHaveClass(/is-hidden/);
    const canvas = page.locator('#three-mount canvas');
    await expect(canvas).toBeVisible();
    const box = await canvas.boundingBox();
    expect(box && box.width > 1000 && box.height > 550).toBeTruthy();

    // Zero vertical / horizontal overflow at 1366x768
    const overflow = await page.evaluate(() => ({
      v: document.documentElement.scrollHeight - window.innerHeight,
      h: document.documentElement.scrollWidth - window.innerWidth
    }));
    expect(overflow.v).toBeLessThanOrEqual(2);
    expect(overflow.h).toBeLessThanOrEqual(2);

    // Idle stillness check: two screenshots ~1000ms apart are bit-for-bit identical
    await page.waitForTimeout(300);
    const shotA = await canvas.screenshot();
    await page.waitForTimeout(1000);
    const shotB = await canvas.screenshot();
    expect(Buffer.compare(shotA, shotB)).toBe(0);

    // Shared dark mode & chrome check
    await assertModernGameChrome(page, expect, {
      themeBtn: '#theme-toggle',
      themeKey: 'theme_story-dice',
      restoreLight: true,
    });

    // Dice count modes (1 / 3 / 5 / 6 / 9)
    await page.click('#mode-5');
    await expect(page.locator('#dice-container > div')).toHaveCount(5);
    await page.click('#mode-9');
    await expect(page.locator('#dice-container > div')).toHaveCount(9);
    await page.click('#mode-1');
    await expect(page.locator('#dice-container > div')).toHaveCount(1);
    await page.click('#mode-3');
    await expect(page.locator('#dice-container > div')).toHaveCount(3);

    // Toggle labels and roll all dice
    await page.click('#btn-labels');
    expect(await page.evaluate(() => window.__STORYDICE_TEST_STATE__.showLabels)).toBe(false);
    await page.click('#btn-labels');
    expect(await page.evaluate(() => window.__STORYDICE_TEST_STATE__.showLabels)).toBe(true);
    await page.click('button[onclick="rollAll()"]');
    await expect(page.locator('#dice-container > div').first()).toBeVisible();

    // Lock first die chip -> roll -> lockedCount stays 1 -> unlock all
    await page.locator('[data-die-chip="0"]').click();
    expect(await page.evaluate(() => window.__STORYDICE_TEST_STATE__.lockedCount)).toBe(1);
    await expect(page.locator('#btn-unlock-all')).not.toHaveClass(/is-hidden/);
    await page.click('#roll-btn');
    expect(await page.evaluate(() => window.__STORYDICE_TEST_STATE__.lockedCount)).toBe(1);
    await page.click('#btn-unlock-all');
    expect(await page.evaluate(() => window.__STORYDICE_TEST_STATE__.lockedCount)).toBe(0);

    // Setup drawer starts collapsed; open to verify decks, styles, scenes & placeholder fallback
    await expect(page.locator('#controls')).toHaveClass(/is-collapsed/);
    await page.click('#toggle-panel-btn');
    await expect(page.locator('#controls')).not.toHaveClass(/is-collapsed/);

    // Verify placeholder fallback for empty Title/Hint
    expect(await page.locator('#stage-title-input').inputValue()).toBe('');
    expect(await page.locator('#stage-title-display').textContent()).toBe('Story Dice');
    await page.fill('#stage-title-input', 'Friday Tales');
    expect(await page.locator('#stage-title-display').textContent()).toBe('Friday Tales');
    await page.fill('#stage-title-input', '');
    expect(await page.locator('#stage-title-display').textContent()).toBe('Story Dice');

    // Switch scenes & die styles
    for (const s of ['campfire', 'clouds', 'bookshop', 'desk']) {
      await page.click(`[data-scene="${s}"]`);
    }
    for (const st of ['pastel', 'wood', 'chalk', 'ivory']) {
      await page.click(`[data-style="${st}"]`);
    }
    await page.click('[data-deck="fairytale"]');
    expect(await page.evaluate(() => window.__STORYDICE_TEST_STATE__.deckId)).toBe('fairytale');
    await page.click('[data-deck="classic"]');

    // Custom Deck tab + Load Sample
    await page.click('[data-drawer-tab="custom"]');
    await page.click('button[onclick="loadSampleCustomDeck()"]');
    expect(await page.evaluate(() => window.__STORYDICE_TEST_STATE__.deckId)).toBe('custom');
    await page.click('[data-drawer-tab="stage"]');
    await page.click('[data-deck="classic"]');
    await page.click('#close-panel-btn');

    // History modal opens & restores a saved roll
    await page.click('button[onclick="toggleHistory()"]');
    await expect(page.locator('#history-modal')).not.toHaveClass(/hidden/);
    await expect(page.locator('[data-restore-roll]').first()).toBeVisible();
    await page.locator('[data-restore-roll]').first().click();
    await expect(page.locator('#history-modal')).toHaveClass(/hidden/);

    // Camera presets + orbit drag
    await page.click('#cam-cycle-btn');
    expect(await page.evaluate(() => window.__STORYDICE_TEST_STATE__.cameraPreset)).toBe('topdown');
    await page.click('#cam-cycle-btn');
    expect(await page.evaluate(() => window.__STORYDICE_TEST_STATE__.cameraPreset)).toBe('hero');
    await page.click('#cam-cycle-btn');
    expect(await page.evaluate(() => window.__STORYDICE_TEST_STATE__.cameraPreset)).toBe('tabletop');

    // Broadcast player view sync
    await playerPage.goto('/apps/games/storydice/index.html?player=1', { waitUntil: 'domcontentloaded' });
    await playerPage.waitForFunction(() => Boolean(window.__STORYDICE_TEST_STATE__));
    await page.click('#mode-6');
    await expect(playerPage.locator('#player-chips > span')).toHaveCount(6);

    errors.assertClean(expect);
    playerErrors.assertClean(expect);
  });
});
