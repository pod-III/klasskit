const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('RPG Hub & Arcane Tabletop Smoke Tests (Sandbox Mode)', () => {
  test('RPG Hub landing page loads cleanly and displays all 4 tool cards', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);

    const response = await page.goto('/apps/games/dnd-hub/index.html', { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);

    await expect(page.locator('main h1')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('main h1')).toContainText('RPG HUB');

    await expect(page.locator('a[data-shortcut="1"]')).toBeVisible();
    await expect(page.locator('a[data-shortcut="1"]')).toContainText('Character Roster');
    await expect(page.locator('a[data-shortcut="2"]')).toBeVisible();
    await expect(page.locator('a[data-shortcut="2"]')).toContainText('Arcane Tabletop');
    await expect(page.locator('a[data-shortcut="3"]')).toBeVisible();
    await expect(page.locator('a[data-shortcut="3"]')).toContainText('Dungeon Printer');
    await expect(page.locator('a[data-shortcut="4"]')).toBeVisible();
    await expect(page.locator('a[data-shortcut="4"]')).toContainText('Arcane Soundboard');

    errors.assertClean(expect, { console: true });
  });

  test('Arcane Tabletop (dnd-map) loads cleanly, manages initiative, and toggles DM/Player view', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);

    const response = await page.goto('/apps/games/dnd-hub/pages/dnd-map/index.html', { waitUntil: 'load' });
    expect(response?.status()).toBe(200);

    await expect(page.locator('#dm-sidebar')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#tool-sidebar')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#canvas-wrapper')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#layer-ruler')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#campaign-select')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#btn-new-map')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#mode-toggle')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#mode-toggle')).toContainText('Enter Player View');

    await expect(page.locator('#layer-map')).toBeAttached();
    await expect(page.locator('#layer-grid')).toBeAttached();
    await expect(page.locator('#layer-token')).toBeAttached();
    await expect(page.locator('#layer-fog')).toBeAttached();
    await expect(page.locator('#layer-los')).toBeAttached();
    await expect(page.locator('#layer-walls')).toBeAttached();

    // Verify Konva stage initialized and renders interactive walls, openings, and handles
    const konvaReady = await page.evaluate(() => {
      return Boolean(
        window.Konva &&
        window.konvaStage &&
        window.konvaLayers?.walls &&
        window.konvaLayers?.fog &&
        window.konvaLayers?.token
      );
    });
    expect(konvaReady).toBe(true);

    // Draw a wall segment + door and verify Konva wallsLayer creates shapes & handles
    const counts = await page.evaluate(() => {
      state.wallSegments.push({ id: 'w1', x1: 100, y1: 100, x2: 260, y2: 100 });
      state.openingSegments.push({ id: 'o1', x1: 260, y1: 100, x2: 320, y2: 100, isDoor: true, isOpen: false });
      state.fogShapes.push({ id: 'f1', points: [{ x: 100, y: 100 }, { x: 260, y: 100 }, { x: 260, y: 220 }, { x: 100, y: 220 }], isHidden: true });
      setTool(TOOLS.WALL_EDIT);
      renderFogNow();
      return {
        wallChildren: window.konvaLayers.walls.getChildren().length,
        fogChildren: window.konvaLayers.fog.getChildren().length,
        draggableHandles: window.konvaLayers.walls.find(n => n.getClassName() === 'Circle' && n.draggable()).length
      };
    });
    expect(counts.wallChildren).toBeGreaterThanOrEqual(5); // 1 wall + 1 door + snapRing + 3 joint handles
    expect(counts.fogChildren).toBe(1);
    expect(counts.draggableHandles).toBe(3);

    // Toggle LOS and confirm no errors when raycasting against walls
    await page.click('#btn-los-toggle');
    await expect(page.locator('#los-toggle-label')).toHaveText('LOS: On');

    // Regression: adding and deleting an initiative combatant (UUID string id)
    await page.fill('#init-name-input', 'Goblin Scout');
    await page.fill('#init-roll-input', '14');
    await page.click('#btn-init-add');
    await expect(page.locator('#initiative-list')).toContainText('Goblin Scout');
    await page.locator('#initiative-list [data-action="init-remove"]').first().click();
    await expect(page.locator('#initiative-list')).toContainText('No combatants yet.');

    // Collapsible DM sidebars & Zoom HUD (1366x768 projector ergonomics)
    await expect(page.locator('#zoom-hud')).toBeVisible();
    await page.click('#btn-zoom-in');
    await expect(page.locator('#zoom-level-label')).not.toHaveText('100%');
    await page.click('#btn-toggle-left');
    await expect(page.locator('#dm-sidebar')).toBeHidden();
    await page.click('#btn-toggle-left');
    await expect(page.locator('#dm-sidebar')).toBeVisible();
    await page.click('#btn-toggle-right');
    await expect(page.locator('#tool-sidebar')).toBeHidden();
    await page.click('#btn-toggle-right');
    await expect(page.locator('#tool-sidebar')).toBeVisible();

    // DM <-> Player toggle
    await page.locator('#mode-toggle').click();
    await expect(page.locator('#dm-sidebar')).toBeHidden();
    await expect(page.locator('#tool-sidebar')).toBeHidden();
    await expect(page.locator('#player-toolbar')).toBeVisible();
    await expect(page.locator('#mode-toggle')).toContainText('Enter DM View');

    await page.locator('#mode-toggle').click();
    await expect(page.locator('#dm-sidebar')).toBeVisible();
    await expect(page.locator('#tool-sidebar')).toBeVisible();
    await expect(page.locator('#player-toolbar')).toBeHidden();
    await expect(page.locator('#mode-toggle')).toContainText('Enter Player View');

    errors.assertClean(expect, { console: true });
  });

  test('Character Roster loads sample party, updates HP safely, and edits stats without NaN', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);

    const response = await page.goto('/apps/games/dnd-hub/pages/character/index.html', { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);

    await expect(page.locator('#empty-state')).toBeVisible({ timeout: 15000 });
    await page.locator('#empty-state button', { hasText: 'Load Sample Party' }).click();

    await expect(page.locator('#character-sheet')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('#char-name')).toContainText('Bram Stonehelm');
    await expect(page.locator('#view-resources')).toContainText('Action Surge');

    // Edit with blank stat & verify no NaN is saved and Quote/Gear are editable
    await page.click('#edit-btn');
    await expect(page.locator('#edit-quote')).toBeVisible();
    await expect(page.locator('#edit-gear')).toBeVisible();
    await page.locator('.edit-stat-input').first().fill('');
    await page.click('#save-btn');
    await expect(page.locator('#stats-grid')).not.toContainText('NaN');
    await expect(page.locator('#view-resources')).toContainText('1/1');

    // Spend resource pill, verify 0/1, then Long Rest resets it to 1/1
    const surgeBtn = page.locator('#view-resources button', { hasText: 'Action Surge' });
    await surgeBtn.click();
    await expect(surgeBtn).toContainText('0/1');
    await page.locator('button[onclick="takeLongRest()"]').click();
    await expect(page.locator('#view-resources button', { hasText: 'Action Surge' })).toContainText('1/1');

    // Quick HP delta buttons (-5 / +5)
    await page.locator('button[onclick="updateHP(-5)"]').click();
    await expect(page.locator('#hp-current')).toHaveText('23');
    await page.locator('button[onclick="updateHP(5)"]').click();
    await expect(page.locator('#hp-current')).toHaveText('28');

    // Lower HP to 0 -> bar stays visible in red
    for (let i = 0; i < 3; i++) await page.locator('button[onclick="updateHP(-1)"]').click();
    await expect(page.locator('#hp-bar')).toBeAttached();

    errors.assertClean(expect, { console: true });
  });

  test('Arcane Soundboard loads cleanly, edits slot with volume slider, and uses KlassKit scene modal', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);

    const response = await page.goto('/apps/games/dnd-hub/pages/soundboard/index.html', { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);

    await expect(page.locator('#ambient-channels')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#sfx-pads-container')).toBeVisible();
    await expect(page.locator('#sfx-pads-container')).toContainText('High Click');
    await expect(page.locator('#sfx-pads-container')).toContainText('Ticking Clock');
    await expect(page.locator('#sfx-pads-container')).toContainText('Beep Alert');

    // Open slot edit modal via JS hook and confirm volume slider works
    await page.evaluate(() => openConfigModal('pad1'));
    await expect(page.locator('#config-modal')).toHaveCSS('opacity', '1');
    await expect(page.locator('#config-volume')).toBeVisible();
    await page.fill('#config-name', 'Steel Clash');
    await page.locator('#config-volume').fill('0.5');
    await page.locator('#config-volume').dispatchEvent('input');
    await expect(page.locator('#config-vol-label')).toHaveText('50%');
    await page.click('#config-save');
    await expect(page.locator('#pad-name-label-pad1')).toHaveText('Steel Clash');
    await expect(page.locator('#pad-volume-indicator-pad1')).toHaveText('Vol: 50%');

    // Confirm active mixer state persisted to localStorage across edits
    const persisted = await page.evaluate(() => JSON.parse(localStorage.getItem('dnd_sb_active_setup') || '{}'));
    expect(persisted.sfxPads?.find(p => p.id === 'pad1')?.name).toBe('Steel Clash');
    await expect(page.locator('#btn-reset-defaults')).toBeVisible();

    // Confirm KlassKit input modal opens for Save Scene (not native prompt)
    await page.click('#btn-save-scene');
    await expect(page.locator('#universalInputModal')).toBeVisible();
    await page.click('#inputModalCancel');

    errors.assertClean(expect, { console: true });
  });

  test('Dungeon Printer serves cleanly with no console or page errors', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);

    const response = await page.goto('/apps/games/dnd-hub/pages/dnd-print/index.html', { waitUntil: 'load' });
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle(/Dungeon Printer/i);
    await expect(page.locator('#root')).toBeAttached();

    // Note: setupTestEnv stubs external https:// CDNs (React & Babel standalone),
    // so full JSX mounting is verified manually in a browser with CDN access.
    errors.assertClean(expect, { console: true });
  });
});
