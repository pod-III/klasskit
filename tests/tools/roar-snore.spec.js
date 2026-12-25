// @ts-check
import { test, expect } from '@playwright/test';
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Voice Meter (Classroom Sound Monitor)', () => {
  test('displays Voice Meter branding and supports customizable boss battle time + auto-next boss', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);

    await page.goto('/apps/tools/roar-snore/index.html', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.RoarSnore));

    await expect(page).toHaveTitle(/Voice Meter 2D/);
    await expect(page.locator('header h1')).toHaveText('Voice Meter 2D');

    // Open Tools setup drawer
    await page.click('#btnOpenDrawer');
    await expect(page.locator('#drawerBackdrop')).not.toHaveClass(/is-hidden/);

    // Set custom Roar Battle Boss time to 1m 15s (75s)
    await page.fill('#inputBattleMin', '1');
    await page.fill('#inputBattleSec', '15');
    await page.click('#btnApplyBattleTime');

    await expect(page.locator('#drawerBattleTimeReadout')).toHaveText('01:15');
    await expect(page.locator('#battleDurationSelect')).toHaveValue('custom');
    await expect(page.locator('#battleDurationSelect option[value="custom"]')).toHaveText('Custom (01:15)');

    // Enable Auto-Next Boss with a 1s delay
    await page.check('#chkAutoNextBoss');
    await page.fill('#inputAutoNextDelay', '1');
    await page.locator('#inputAutoNextDelay').dispatchEvent('change');

    // Close drawer and switch to Roar Battle mode
    await page.click('#btnCloseDrawer');
    await page.click('#tabLoud');

    const initialState = await page.evaluate(() => ({
      mode: window.RoarSnore.state.mode,
      loudLevelIdx: window.RoarSnore.state.loudLevelIdx,
      targetSpeechSec: window.RoarSnore.state.targetSpeechSec,
      autoNextBoss: window.RoarSnore.state.autoNextBoss,
    }));
    expect(initialState.mode).toBe('loud');
    expect(initialState.loudLevelIdx).toBe(0);
    expect(initialState.targetSpeechSec).toBe(75);
    expect(initialState.autoNextBoss).toBe(true);

    // Defeat Boss 1 and verify Auto-Next Boss advances to Boss 2
    await page.evaluate(() => window.RoarSnore.triggerBossDefeat());
    await expect(page.locator('#overlayVictory')).not.toHaveClass(/is-hidden/);
    await expect(page.locator('#btnNextLevel')).toContainText('1s');

    await page.waitForFunction(() => window.RoarSnore.state.loudLevelIdx === 1, null, { timeout: 4000 });
    await expect(page.locator('#overlayVictory')).toHaveClass(/is-hidden/);
    await expect(page.locator('#bossLevelTag')).toHaveText('BOSS 2');

    // Verify settings persist across reload
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.RoarSnore));
    const persisted = await page.evaluate(() => ({
      battleDuration: window.RoarSnore.state.battleDuration,
      battleCustomSec: window.RoarSnore.state.battleCustomSec,
      autoNextBoss: window.RoarSnore.state.autoNextBoss,
      autoNextBossDelaySec: window.RoarSnore.state.autoNextBossDelaySec,
    }));
    expect(persisted).toEqual({
      battleDuration: 'custom',
      battleCustomSec: 75,
      autoNextBoss: true,
      autoNextBossDelaySec: 1,
    });

    errors.assertClean(expect);
  });
});
