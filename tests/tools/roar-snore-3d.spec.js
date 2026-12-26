// @ts-check
import { test, expect } from '@playwright/test';
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Voice Meter 3D (6 Guardian Beasts)', () => {
  test('switches all 6 3D guardian beasts, reacts to demo noise, orbits, persists settings, and links to 2D', async ({ page }) => {
    test.setTimeout(150000);
    const errors = trackErrors(page);
    await page.setViewportSize({ width: 1366, height: 768 });
    await setupTestEnv(page);

    await page.goto('/apps/tools/roar-snore-3d/index.html', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.RoarSnore3D));

    await expect(page).toHaveTitle(/Voice Meter 3D/);
    await expect(page.locator('header h1')).toHaveText('Voice Meter 3D');
    await expect(page.locator('#webglFallback')).toHaveClass(/is-hidden/);

    const canvas = page.locator('#threeMount canvas');
    await expect(canvas).toBeVisible();
    const box = await canvas.boundingBox();
    expect(box && box.width > 300 && box.height > 200).toBeTruthy();

    // No desktop vertical overflow
    const overflow = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    expect(overflow).toBeLessThanOrEqual(2);

    // Cycle through all 5 new beasts (sleeping & roaring snapshots)
    const beasts = [
      { key: 'lion',   name: 'Leo the Lion' },
      { key: 'tiger',  name: 'Kira the Tiger' },
      { key: 'owl',    name: 'Luna the Moon Owl' },
      { key: 'fox',    name: 'Pip the Star Fox' },
      { key: 'kraken', name: 'Ollie the Kraken' }
    ];

    for (const beast of beasts) {
      await page.click(`#beastSwitcher [data-beast="${beast.key}"]`);
      await expect(page.locator('#stageFrame')).toHaveClass(new RegExp(`stage-bg-${beast.key}`));
      await expect(page.locator(`#beastSwitcher [data-beast="${beast.key}"]`)).toHaveClass(/active/);
      await page.waitForTimeout(260);
      await page.screenshot({ path: `test-results/voice-meter-3d-${beast.key}-sleep.png` });

      await page.evaluate(() => window.RoarSnore3D.triggerWakeUp());
      await expect(page.locator('#awakeMessage')).toHaveText(`You woke ${beast.name}!`);
      await page.waitForTimeout(320);
      await page.screenshot({ path: `test-results/voice-meter-3d-${beast.key}-roar.png` });

      await page.click('#btnPutBackToSleep');
      await expect(page.locator('#overlayAwake')).toHaveClass(/is-hidden/);
    }

    // Keyboard shortcut 1 switches back to Ember
    await page.keyboard.press('1');
    await expect(page.locator('#stageFrame')).toHaveClass(/stage-bg-dragon/);

    // Drag orbit & Reset View
    const startYaw = await page.evaluate(() => window.RoarSnore3D.getYaw());
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.5 + 140, box.y + box.height * 0.5, { steps: 6 });
    await page.mouse.up();
    await page.waitForFunction((y0) => Math.abs(window.RoarSnore3D.getYaw() - y0) > 0.25, startYaw, { timeout: 4000 });
    await page.click('#btnResetView');
    await page.waitForFunction(() => Math.abs(window.RoarSnore3D.getYaw()) < 0.08, null, { timeout: 4000 });

    // Demo mode wake-up transition
    await page.click('#btnTestMode');
    await page.evaluate(() => window.RoarSnore3D.setDemoVolume(95));
    await page.waitForFunction(() => window.RoarSnore3D.state.quietState === 'awake', null, { timeout: 5000 });
    await expect(page.locator('#statusBanner')).toContainText('ROAR! EMBER IS AWAKE');
    await page.evaluate(() => window.RoarSnore3D.setDemoVolume(0));
    await page.click('#btnPutBackToSleep');

    // Bell & Fullscreen check
    await page.keyboard.press('b');
    await expect(page.locator('#bellVfxOverlay')).not.toHaveClass(/is-hidden/);
    await page.keyboard.press('f');
    await expect(page.locator('body')).toHaveClass(/fullscreen-stage/);
    await page.keyboard.press('Escape');
    await expect(page.locator('body')).not.toHaveClass(/fullscreen-stage/);

    // Verify selected beast + Tools drawer prefs persist across reload
    await page.keyboard.press('6');
    await expect(page.locator('#stageFrame')).toHaveClass(/stage-bg-kraken/);
    await page.click('#btnOpenDrawer');
    await page.fill('#inputStarSec', '45');
    await page.click('#btnApplyStarSec');
    await page.click('[data-preset="whisper"]');
    await page.click('#btnCloseDrawer');

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.RoarSnore3D));
    const persisted = await page.evaluate(() => ({
      character: window.RoarSnore3D.state.character,
      starIntervalSec: window.RoarSnore3D.state.starIntervalSec,
      quietThreshold: window.RoarSnore3D.state.quietThreshold
    }));
    expect(persisted).toEqual({
      character: 'kraken',
      starIntervalSec: 45,
      quietThreshold: 40
    });

    // Cross-link 3D -> 2D -> 3D
    await page.click('nav[aria-label="Switch Voice Meter version"] a[href*="roar-snore/index.html"]');
    await page.waitForURL('**/apps/tools/roar-snore/index.html');
    await expect(page.locator('header h1')).toHaveText('Voice Meter 2D');
    await page.click('nav[aria-label="Switch Voice Meter version"] a[href*="roar-snore-3d/index.html"]');
    await page.waitForURL('**/apps/tools/roar-snore-3d/index.html');
    await expect(page.locator('header h1')).toHaveText('Voice Meter 3D');

    errors.assertClean(expect);
  });

  test('runs Roar Battle 3D across all 7 archetypes, beam combat, shield regen, K.O., speech mode, fullscreen, and persistence', async ({ page }) => {
    test.setTimeout(180000);
    const errors = trackErrors(page);
    await page.setViewportSize({ width: 1366, height: 768 });
    await setupTestEnv(page);

    await page.goto('/apps/tools/roar-snore-3d/index.html', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.RoarSnore3D));

    // Switch to Roar Battle mode
    await page.click('#tabLoud');
    await expect(page.locator('#bossHud')).not.toHaveClass(/is-hidden/);
    await expect(page.locator('#beastSwitcher')).toHaveClass(/is-hidden/);
    await expect(page.locator('#bossNameLabel')).toHaveText('Grumble Blob');
    await expect(page.locator('#dockResetLabel')).toHaveText('Rematch');

    // No desktop vertical overflow or header wrapping collision
    const overflow = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    expect(overflow).toBeLessThanOrEqual(2);

    // Screenshot representative bosses across all 7 archetypes + Rank-2 variants
    const shots = [
      { idx: 0,  name: 'Grumble Blob',       file: 'boss-01-slime.png' },
      { idx: 1,  name: 'Rumble Imp',         file: 'boss-02-goblin.png' },
      { idx: 2,  name: 'Frost Stomper',      file: 'boss-03-yeti.png' },
      { idx: 3,  name: 'Cinder Crusher',     file: 'boss-04-golem.png' },
      { idx: 4,  name: 'Volt-Bot 9000',      file: 'boss-05-mecha.png' },
      { idx: 5,  name: 'Gloom Phantom',      file: 'boss-06-phantom.png' },
      { idx: 6,  name: 'Storm Wyvern',       file: 'boss-07-shadow.png' },
      { idx: 7,  name: 'King Mega-Slime',    file: 'boss-08-slime-royal.png' },
      { idx: 8,  name: 'Warlord Snarl',      file: 'boss-09-goblin-warlord.png' },
      { idx: 11, name: 'Supernova Overlord', file: 'boss-12-supernova.png' }
    ];

    for (const s of shots) {
      await page.selectOption('#levelSelect', String(s.idx));
      await expect(page.locator('#bossNameLabel')).toHaveText(s.name);
      await page.waitForTimeout(260);
      await page.screenshot({ path: `test-results/${s.file}` });
    }

    // Orbit drag & Reset View works in Roar Battle
    const canvas = page.locator('#threeMount canvas');
    const box = await canvas.boundingBox();
    expect(box && box.width > 300 && box.height > 200).toBeTruthy();
    const startYaw = await page.evaluate(() => window.RoarSnore3D.getYaw());
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.5 - 150, box.y + box.height * 0.5, { steps: 6 });
    await page.mouse.up();
    await page.waitForFunction((y0) => Math.abs(window.RoarSnore3D.getYaw() - y0) > 0.25, startYaw, { timeout: 4000 });
    await page.screenshot({ path: 'test-results/boss-12-supernova-orbit.png' });
    await page.click('#btnResetView');
    await page.waitForFunction(() => Math.abs(window.RoarSnore3D.getYaw()) < 0.08, null, { timeout: 4000 });

    // Back to Boss 1 (Grumble Blob) — attack with Sonic Roar Beam & check damage + CRIT stamp + beam screenshot
    await page.selectOption('#levelSelect', '0');
    await page.click('#btnTestMode');
    await page.evaluate(() => window.RoarSnore3D.setDemoVolume(96));
    await page.waitForTimeout(550);
    await expect(page.locator('#statusBanner')).toContainText('MEGA SONIC ROAR');
    await expect(page.locator('#stampCrit')).not.toHaveClass(/is-hidden/);
    const hpAfterAttack = await page.evaluate(() => window.RoarSnore3D.state.bossHp);
    expect(hpAfterAttack).toBeLessThan(95);
    await page.screenshot({ path: 'test-results/boss-01-attack-beam.png' });

    // Stop roaring and wait for Shield Regen bubble
    await page.evaluate(() => window.RoarSnore3D.setDemoVolume(0));
    await page.waitForFunction(() => window.RoarSnore3D.state.isRegenerating === true, null, { timeout: 4000 });
    await expect(page.locator('#bossPhaseBadge')).toHaveText('Shield Regen');
    await page.waitForTimeout(180);
    await page.screenshot({ path: 'test-results/boss-01-shield-regen.png' });

    // Fullscreen Boss HUD bounds check (no overlap with star HUD)
    await page.keyboard.press('f');
    await expect(page.locator('body')).toHaveClass(/fullscreen-stage/);
    await page.waitForTimeout(180);
    const fsOverlap = await page.evaluate(() => {
      const a = document.getElementById('stageStarHud')?.getBoundingClientRect();
      const b = document.getElementById('bossHud')?.getBoundingClientRect();
      if (!a || !b) return false;
      return !(a.right < b.left || b.right < a.left || a.bottom < b.top || b.bottom < a.top);
    });
    expect(fsOverlap).toBe(false);
    await page.screenshot({ path: 'test-results/boss-01-fullscreen.png' });
    await page.keyboard.press('Escape');
    await expect(page.locator('body')).not.toHaveClass(/fullscreen-stage/);

    // Trigger K.O. & verify side-docked Victory card does NOT block the center boss + +1 Star + Rematch + Next Boss
    const starsBefore = await page.evaluate(() => window.RoarSnore3D.state.stars);
    await page.evaluate(() => window.RoarSnore3D.triggerBossDefeat());
    await expect(page.locator('#overlayVictory')).not.toHaveClass(/is-hidden/);
    await expect(page.locator('#victoryTitle')).toHaveText('Grumble Blob K.O.!');
    await expect(page.locator('#bossPhaseBadge')).toHaveText('K.O.!');
    const cardClearsCenter = await page.evaluate(() => {
      const card = document.querySelector('#overlayVictory .victory-side-card')?.getBoundingClientRect();
      const stage = document.getElementById('stageFrame')?.getBoundingClientRect();
      if (!card || !stage) return false;
      const centerX = stage.left + stage.width * 0.5;
      return card.left > centerX + 120;
    });
    expect(cardClearsCenter).toBe(true);
    const starsAfter = await page.evaluate(() => window.RoarSnore3D.state.stars);
    expect(starsAfter).toBe(starsBefore + 1);
    await page.waitForTimeout(260);
    await page.screenshot({ path: 'test-results/boss-01-ko-victory.png' });

    // Also snapshot Vol-Bot 9000 & Golem K.O. poses with side card
    await page.selectOption('#levelSelect', '4');
    await page.evaluate(() => window.RoarSnore3D.triggerBossDefeat());
    await page.waitForTimeout(220);
    await page.screenshot({ path: 'test-results/boss-05-mecha-ko.png' });

    await page.selectOption('#levelSelect', '3');
    await page.evaluate(() => window.RoarSnore3D.triggerBossDefeat());
    await page.waitForTimeout(220);
    await page.screenshot({ path: 'test-results/boss-04-golem-ko.png' });

    await page.selectOption('#levelSelect', '0');
    await page.evaluate(() => window.RoarSnore3D.triggerBossDefeat());
    await page.waitForTimeout(160);

    // Next Boss button advances to Rumble Imp
    await page.click('#btnNextLevel');
    await expect(page.locator('#overlayVictory')).toHaveClass(/is-hidden/);
    await expect(page.locator('#bossNameLabel')).toHaveText('Rumble Imp');

    // Keyboard ArrowRight / ArrowLeft switch bosses
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#bossNameLabel')).toHaveText('Frost Stomper');
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('#bossNameLabel')).toHaveText('Rumble Imp');

    // Speech Endurance Mode pacing + Drawer battle config persistence
    await page.selectOption('#battleDurationSelect', '60');
    await expect(page.locator('#bossSpeechTimerTag')).not.toHaveClass(/is-hidden/);
    await page.evaluate(() => window.RoarSnore3D.setDemoVolume(80));
    await page.waitForTimeout(450);
    const speechSec = await page.evaluate(() => window.RoarSnore3D.state.activeSpeechSec);
    expect(speechSec).toBeGreaterThan(0.15);
    await page.evaluate(() => window.RoarSnore3D.setDemoVolume(0));

    // Tools drawer auto-next boss + custom battle duration persists
    await page.click('#btnOpenDrawer');
    await page.check('#chkAutoNextBoss');
    await page.fill('#inputAutoNextDelay', '5');
    await page.click('[data-battlesec="30"]');
    await page.click('#btnCloseDrawer');

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.RoarSnore3D));
    const persistedBattle = await page.evaluate(() => ({
      mode: window.RoarSnore3D.state.mode,
      loudLevelIdx: window.RoarSnore3D.state.loudLevelIdx,
      battleDuration: window.RoarSnore3D.state.battleDuration,
      battleCustomSec: window.RoarSnore3D.state.battleCustomSec,
      autoNextBoss: window.RoarSnore3D.state.autoNextBoss,
      autoNextBossDelaySec: window.RoarSnore3D.state.autoNextBossDelaySec
    }));
    expect(persistedBattle).toEqual({
      mode: 'loud',
      loudLevelIdx: 1,
      battleDuration: 'custom',
      battleCustomSec: 30,
      autoNextBoss: true,
      autoNextBossDelaySec: 5
    });

    errors.assertClean(expect);
  });
});
