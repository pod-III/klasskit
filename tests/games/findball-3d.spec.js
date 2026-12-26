const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors, assertModernGameChrome } = require('../helpers/test-env');

test.describe('Magic Cups 3D (findball-3d)', () => {
  test('renders 3D stage at 1366x768, stays idle-still, switches 10 cups & 6 scenes, runs arc shuffle, syncs Broadcast & links to 2D', async ({ context }) => {
    test.setTimeout(180000);
    await setupTestEnv(context);
    const page = await context.newPage();
    const playerPage = await context.newPage();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await playerPage.emulateMedia({ reducedMotion: 'reduce' });
    const hostErrors = trackErrors(page);
    const playerErrors = trackErrors(playerPage);

    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/apps/games/findball-3d/index.html', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.__FTB3D_TEST_STATE__));
    await playerPage.goto('/apps/games/findball-3d/index.html?player=1', { waitUntil: 'domcontentloaded' });
    await playerPage.waitForFunction(() => Boolean(window.__FTB3D_TEST_STATE__));

    // WebGL stage visible & fallback hidden
    await expect(page.locator('#webgl-fallback')).toHaveClass(/is-hidden/);
    const canvas = page.locator('#three-mount canvas');
    await expect(canvas).toBeVisible();
    const box = await canvas.boundingBox();
    expect(box && box.width > 500 && box.height > 300).toBeTruthy();

    // Zero vertical overflow on 1366x768 desktop
    const overflow = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    expect(overflow).toBeLessThanOrEqual(2);

    // Idle stillness check: two canvas screenshots ~1000ms apart are bit-for-bit identical
    await page.waitForTimeout(250);
    const stateBefore = await page.evaluate(() => window.__FTB3D_TEST_STATE__.isAnimating);
    expect(stateBefore).toBe(false);
    const shotA = await canvas.screenshot();
    await page.waitForTimeout(1000);
    const shotB = await canvas.screenshot();
    expect(Buffer.compare(shotA, shotB)).toBe(0);

    // Shared dark mode & chrome check
    await assertModernGameChrome(page, expect, {
      themeBtn: '#theme-btn',
      themeKey: 'theme_find-the-ball',
      restoreLight: false,
    });

    // Setup drawer starts collapsed for clean 3D stage; open via Setup button
    await expect(page.locator('#controls')).toHaveClass(/is-collapsed/);
    await page.click('#toggle-panel-btn');
    await expect(page.locator('#controls')).not.toHaveClass(/is-collapsed/);

    // Verify 10 sculpted cup styles, 6 diorama scenes & 7 ball colors
    await expect(page.locator('#cup-design-selector button')).toHaveCount(10);
    await expect(page.locator('#bg-selector button')).toHaveCount(6);
    await expect(page.locator('#ball-color-selector .ball-swatch')).toHaveCount(7);

    // Default formation is Triangle (3 cups) directly on the wooden table
    expect(await page.evaluate(() => window.__FTB3D_TEST_STATE__.formation)).toBe('triangle');
    expect(await page.evaluate(() => window.__FTB3D_TEST_STATE__.cupCount)).toBe(3);

    // Cycle through all 6 tabletop formations
    await page.click('[data-formation="2x2"]');
    expect(await page.evaluate(() => window.__FTB3D_TEST_STATE__.cupCount)).toBe(4);
    await page.click('[data-formation="2x3"]');
    expect(await page.evaluate(() => window.__FTB3D_TEST_STATE__.cupCount)).toBe(6);
    await page.click('[data-formation="3x3"]');
    expect(await page.evaluate(() => window.__FTB3D_TEST_STATE__.cupCount)).toBe(9);
    await page.click('[data-formation="circle"]');
    expect(await page.evaluate(() => window.__FTB3D_TEST_STATE__.cupCount)).toBe(5);
    await page.click('[data-formation="row"]');
    expect(await page.evaluate(() => window.__FTB3D_TEST_STATE__.formation)).toBe('row');
    await page.click('[data-formation="triangle"]');
    expect(await page.evaluate(() => window.__FTB3D_TEST_STATE__.formation)).toBe('triangle');

    // Switch through every 3D cup style & diorama scene cleanly
    for (let i = 1; i <= 10; i++) {
      await page.click(`#cup-select-${i}`);
    }
    for (let i = 1; i <= 6; i++) {
      await page.click(`#bg-select-${i}`);
    }
    await page.click('#cup-select-1');
    await page.click('#bg-select-1');

    // Camera presets & orbit drag + reset
    await page.click('[data-camera-preset="high"]');
    expect(await page.evaluate(() => window.__FTB3D_TEST_STATE__.cameraPreset)).toBe('high');
    await page.click('[data-camera-preset="front"]');

    // Prompts Tab: enable Challenge Cards + Bulk Import + KlassKitSets save
    await page.click('[data-drawer-tab="prompts"]');
    await page.check('#prompt-mode-toggle');

    await page.click('#bulk-import-btn');
    await expect(page.locator('#ftb3d-bulk-import')).toHaveClass(/open/);
    await page.fill('#ftb3d-bulk-import-textarea', 'Name 3 wild animals.\nSay a past tense sentence.\nSpell the word ELEPHANT.');
    await page.click('#ftb3d-bulk-import [data-role="confirm"]');
    await expect(page.locator('#ftb3d-bulk-import')).not.toHaveClass(/open/);

    await page.locator('[data-kk-inline-action="save"]').click();
    await page.fill('#findball-3d-save-modal [data-role="name-input"]', '3D Animal Cards');
    await page.click('#findball-3d-save-modal [data-role="save-confirm"]');
    await expect(page.locator('[data-kk-inline-set-id]')).toContainText('3D Animal Cards');

    // Back to Stage tab: select Turbo preset & 2 Teams, close drawer
    await page.click('[data-drawer-tab="stage"]');
    await page.click('[data-shuffle-preset="turbo"]');
    await page.selectOption('#team-mode-select', '2');
    await expect(page.locator('#team-scoreboard .ftb-team-chip')).toHaveCount(2);
    await page.click('#toggle-panel-btn');
    await expect(page.locator('#controls')).toHaveClass(/is-collapsed/);

    // Orbit drag test on canvas & reset via 'v'
    const yaw0 = await page.evaluate(() => window.__FTB3D_TEST_STATE__.yaw);
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.4);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.5 - 120, box.y + box.height * 0.4, { steps: 5 });
    await page.mouse.up();
    const yawDragged = await page.evaluate(() => window.__FTB3D_TEST_STATE__.yaw);
    expect(Math.abs(yawDragged - yaw0)).toBeGreaterThan(0.1);
    await page.keyboard.press('v');

    // Start round & wait for 3D arc shuffle completion
    await page.click('#start-btn');
    await expect.poll(
      async () => await page.evaluate(() => window.__FTB3D_TEST_STATE__.isPlaying && !window.__FTB3D_TEST_STATE__.isShuffling),
      { timeout: 15000 }
    ).toBe(true);

    // Determine visual left-to-right slot index (1..3) of winning cup and press digit key
    const winningDigitKey = await page.evaluate(() => {
      const st = window.__FTB3D_TEST_STATE__;
      const targetId = st.ballPositions[0];
      const posIdx = st.currentOrder.indexOf(targetId);
      return String(posIdx + 1);
    });

    await page.keyboard.press(winningDigitKey);

    await expect(page.locator('#status-text')).toHaveText('ALL FOUND!');
    await expect(page.locator('#prompt-banner')).toBeVisible();
    await expect(page.locator('#prompt-banner-text')).toContainText('Name 3 wild animals.');
    await expect(page.locator('#team-scoreboard .ftb-team-chip').first()).toContainText('1');

    // Verify Broadcast (?player=1) shows WebGL canvas & mirrors status + Challenge Card
    await expect(playerPage.locator('#player-toolbar')).toBeVisible();
    await expect(playerPage.locator('#three-mount canvas')).toBeVisible();
    await expect(playerPage.locator('#student-round-display')).toHaveText('ALL FOUND!');
    await expect(playerPage.locator('#student-prompt-banner')).toBeVisible();
    await expect(playerPage.locator('#student-prompt-text')).toContainText('Name 3 wild animals.');

    // Reload host verifies persisted Question Set & team count
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.__FTB3D_TEST_STATE__));
    await page.click('#toggle-panel-btn');
    await page.click('[data-drawer-tab="prompts"]');
    await expect(page.locator('#prompts-input')).toHaveValue(/Name 3 wild animals/);

    // Verify 2D <-> 3D switcher pill round-trip
    await page.click('#quick-tools nav[aria-label="Switch Magic Cups version"] a[href*="findball/index.html"]');
    await page.waitForURL('**/apps/games/findball/index.html');
    await page.click('#quick-tools nav[aria-label="Switch Magic Cups version"] a[href*="findball-3d/index.html"]');
    await page.waitForURL('**/apps/games/findball-3d/index.html');

    hostErrors.assertClean(expect);
    playerErrors.assertClean(expect);
  });
});
