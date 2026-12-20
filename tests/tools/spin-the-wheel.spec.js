const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Spin Wheel & Randomizer Suite (spin-the-wheel)', () => {
  test('Quick/Custom dual-mode defaults to Quick, syncs Quick->Custom across all 4 pages, and supports Mode Picker', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1366, height: 768 });

    // 1. Spin Wheel (index.html): defaults to Quick mode, sidebars hidden, Quick dock visible
    await page.goto('/apps/tools/spinwheel/index.html', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.KlassKitTheme && window.SpinSuite && typeof window.spinAll === 'function'));

    await expect(page.locator('#ss-qc-pill')).toBeVisible();
    await expect(page.locator('#btn-qc-quick')).toHaveClass(/active/);
    await expect(page.locator('#controls')).toBeHidden();
    await expect(page.locator('#config-panel')).toBeHidden();
    await expect(page.locator('#ss-quick-dock')).toBeVisible();
    await expect(page.locator('#wheel-canvas-0')).toBeVisible();

    // No horizontal overflow on 1366x768 projector viewport
    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.innerWidth + 4);

    // Quick -> Custom handoff preserves entered items
    await page.fill('#ss-quick-textarea', 'Mango\nPapaya\nLychee');
    await page.click('#btn-qc-custom');
    await expect(page.locator('#btn-qc-custom')).toHaveClass(/active/);
    await expect(page.locator('#controls')).toBeVisible();
    await expect(page.locator('#config-panel')).toBeVisible();
    await expect(page.locator('#items-list')).toContainText('Papaya');

    // Mode preference persists per-mode in localStorage
    expect(await page.evaluate(() => localStorage.getItem('kk_spinsuite_qc_mode_wheel'))).toBe('custom');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('#btn-qc-custom')).toHaveClass(/active/);
    await page.click('#btn-qc-quick');
    expect(await page.evaluate(() => localStorage.getItem('kk_spinsuite_qc_mode_wheel'))).toBe('quick');

    // Toggle dark mode and color theme
    await page.evaluate(() => {
      window.KlassKitTheme.setDark(true);
      window.KlassKitTheme.setColorTheme('berry-pop');
    });
    await expect(page.locator('html')).toHaveClass(/dark/);
    expect(await page.evaluate(() => window.KlassKitTheme.getColorTheme())).toBe('berry-pop');

    // Open Card-Match / Reveal-Pic style Mode Picker (4 modes, no Mystery Deck)
    await page.click('#btn-modes');
    await expect(page.locator('#ss-mode-picker')).toBeVisible();
    await expect(page.locator('#ss-mode-picker [data-mode-card]')).toHaveCount(4);
    await expect(page.locator('#ss-mode-picker [data-mode-card="card"]')).toHaveCount(0);
    await page.click('#ss-mode-picker-close');
    await expect(page.locator('#ss-mode-picker')).toBeHidden();

    // Quick -> Custom handoff check on pencil, odd, elim (each defaults to Quick independently)
    for (const [url, sampleText, customSel, expected] of [
      ['/apps/tools/spinwheel/pages/pencil.html', 'Hana\nIlham\nJihan', '#player-list-chips', 'Ilham'],
      ['/apps/tools/spinwheel/pages/odd.html', 'Gold, 4\nSilver, 2', '#player-list', 'Gold'],
      ['/apps/tools/spinwheel/pages/elim.html', 'Alpha\nBravo\nCharlie', '#game-grid', 'Bravo']
    ]) {
      await page.goto(url, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('#btn-qc-quick')).toHaveClass(/active/);
      await expect(page.locator('#ss-quick-dock')).toBeVisible();
      await page.fill('#ss-quick-textarea', sampleText);
      await page.click('#btn-qc-custom');
      await expect(page.locator('#controls')).toBeVisible();
      await expect(page.locator(customSel)).toContainText(expected);
    }

    // Cross-mode Send List handoff from Elim to Class Spinner
    await page.click('#ss-send-menu-btn');
    await page.click('[data-send-mode="pencil"]');
    await page.waitForURL('**/apps/tools/spinwheel/pages/pencil.html?handoff=1');
    await expect(page.locator('#player-list-chips')).toContainText('Bravo');

    errors.assertClean(expect);
  });

  test('Spin Wheel (Custom): count switching, label edit, bulk import, spin, hide/restore, and Student View', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1366, height: 768 });

    await page.goto('/apps/tools/spinwheel/index.html', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.SpinSuite && typeof window.spinAll === 'function'));
    await page.click('#btn-qc-custom');

    // Switch wheel count to 2
    await page.click('#count-2');
    await expect(page.locator('#wheel-canvas-0')).toBeVisible();
    await expect(page.locator('#wheel-canvas-1')).toBeVisible();

    // Edit wheel label
    await page.fill('#wheel-label-input', 'Warmup Subjects');
    await expect(page.locator('#wheel-stage-label-0')).toHaveText('Warmup Subjects');

    // Add an item directly
    await page.fill('#option-input', 'Mystery Bonus');
    await page.click('#btn-add-option');
    await expect(page.locator('#items-list')).toContainText('Mystery Bonus');

    // Bulk import across multiple wheels
    await page.click('#btn-bulk-import');
    await expect(page.locator('.kk-import-overlay.open')).toBeVisible();
    await page.fill('.kk-import-overlay textarea', '## Heroes\nAlya\nBudi\nCitra\n\n## Actions\nJump\nDraw\nSing');
    await page.click('.kk-import-overlay [data-role="confirm"]');
    await expect(page.locator('#items-list')).toContainText('Alya');

    // Spin (completes quickly under reducedMotion)
    await page.click('#spinBtn');
    await expect(page.locator('#winner-modal')).toBeVisible({ timeout: 5000 });
    const resultText = (await page.locator('#results-container').textContent()) || '';
    expect(resultText.trim().length).toBeGreaterThan(0);

    // Hide winner from Wheel A and restore all
    const hideBtn = page.locator('#results-container button:has-text("Hide from Wheel")').first();
    await hideBtn.click();
    await page.click('#winner-modal button:has-text("Spin Again")');
    await expect(page.locator('#session-removed-pill')).toBeVisible();
    await page.click('#restore-all-btn');
    await expect(page.locator('#session-removed-pill')).toBeHidden();

    // Student View hides host sidebars & Quick dock
    await page.goto('/apps/tools/spinwheel/index.html?player=1', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#controls')).toBeHidden();
    await expect(page.locator('#config-panel')).toBeHidden();
    await expect(page.locator('#ss-quick-dock')).toBeHidden();
    await expect(page.locator('#player-toolbar')).toBeVisible();

    errors.assertClean(expect);
  });

  test('Class Spinner (Custom): skins, adding students, spinning, history modal, Mode Picker, and Student View', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1366, height: 768 });

    await page.goto('/apps/tools/spinwheel/pages/pencil.html', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.SpinSuite && typeof window.spin === 'function'));
    await page.click('#btn-qc-custom');

    // Switch pointer skins
    for (const skin of ['marker', 'finger', 'bottle', 'arrow', 'pencil']) {
      await page.click(`#spinner-${skin}`);
      await expect(page.locator(`#spinner-${skin}`)).toHaveClass(/active/);
    }

    // Add students
    for (const name of ['Nadia', 'Omar', 'Putri']) {
      await page.fill('#player-input-inline', name);
      await page.press('#player-input-inline', 'Enter');
    }
    await expect(page.locator('#player-list-chips')).toContainText('Nadia');
    await expect(page.locator('#player-count')).toHaveText('3');

    // Spin and verify winner + footer counter + history modal
    await page.click('#spin-btn');
    await expect(page.locator('#winner-modal')).toBeVisible({ timeout: 5000 });
    const winnerName = ((await page.locator('#winner-name').textContent()) || '').trim();
    expect(['Nadia', 'Omar', 'Putri']).toContain(winnerName);
    await expect(page.locator('#total-spins-footer')).toHaveText('1');

    await page.click('#winner-modal button:has-text("Spin Again")');
    await page.click('button:has-text("VIEW FULL HISTORY")');
    await expect(page.locator('#history-modal')).toBeVisible();
    await expect(page.locator('#hm-total')).toHaveText('1');
    await page.click('#history-modal button[aria-label="Close History Modal"]');

    // Mode picker navigates back to Spin Wheel (index.html)
    await page.click('#btn-modes');
    await expect(page.locator('#ss-mode-picker')).toBeVisible();
    await page.click('#ss-mode-picker [data-mode-card="wheel"]');
    await page.waitForURL('**/apps/tools/spinwheel/index.html');

    // Student View
    await page.goto('/apps/tools/spinwheel/pages/pencil.html?player=1', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#controls')).toBeHidden();
    await expect(page.locator('#config-panel')).toBeHidden();

    errors.assertClean(expect);
  });

  test('Weighted Odds (Custom): weight adjustments, equalize, spin, and Student View', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1366, height: 768 });

    await page.goto('/apps/tools/spinwheel/pages/odd.html', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.SpinSuite && typeof window.spin === 'function'));
    await page.click('#btn-qc-custom');

    await page.fill('#player-input', 'Jackpot');
    await page.fill('#weight-input', '4');
    await page.press('#player-input', 'Enter');

    await expect(page.locator('#player-list')).toContainText('Jackpot');
    await expect(page.locator('#total-weight')).toHaveText('12.0');

    // Step weight up
    await page.locator('#player-list button[aria-label="Increase weight"]').first().click();
    await expect(page.locator('#total-weight')).toHaveText('12.5');

    // Equalize weights (5 items -> 5.0)
    await page.click('#btn-equalize');
    await expect(page.locator('#total-weight')).toHaveText('5.0');

    // Spin and verify winner modal
    await page.click('#spin-btn');
    await expect(page.locator('#winner-modal')).toBeVisible({ timeout: 5000 });
    const winnerText = ((await page.locator('#winner-name').textContent()) || '').trim();
    expect(winnerText.length).toBeGreaterThan(0);
    await expect(page.locator('#winner-odds')).toContainText('% chance');

    await page.goto('/apps/tools/spinwheel/pages/odd.html?player=1', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#controls')).toBeHidden();
    await expect(page.locator('#config-panel')).toBeHidden();

    errors.assertClean(expect);
  });

  test('Elimination Grid (Custom): fixes [object Object] bug, supports Undo, Reset, and Student View', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page);
    await page.setViewportSize({ width: 1366, height: 768 });

    await page.goto('/apps/tools/spinwheel/pages/elim.html', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => Boolean(window.SpinSuite && typeof window.triggerElimination === 'function'));
    await page.click('#btn-qc-custom');

    // Add a new object participant ({ name, img }) to test the [object Object] regression fix
    await page.fill('#optionInput', 'Sora');
    await page.press('#optionInput', 'Enter');
    await expect(page.locator('#totalCount')).toHaveText('7');

    // Fast speed + Batch Half to quickly reach 1 survivor
    await page.click('#speed-fast');
    await page.click('#batch-half');
    await page.click('#eliminateBtn');
    await expect(page.locator('#remainingCount')).toHaveText('4', { timeout: 5000 });

    // Test Undo Last Elimination
    await page.click('#undoElimBtn');
    await expect(page.locator('#remainingCount')).toHaveText('5');

    // Manually eliminate remaining cards until 1 survivor remains
    for (let idx = 0; idx < 7; idx++) {
      const rem = Number((await page.locator('#remainingCount').textContent()) || '0');
      if (rem <= 1) break;
      const card = page.locator(`#card-${idx}`);
      const isElim = await card.evaluate((el) => el.classList.contains('is-eliminated'));
      if (!isElim) {
        await card.click();
      }
    }

    await expect(page.locator('#winner-modal')).toBeVisible({ timeout: 5000 });
    const champName = ((await page.locator('#winner-name-display').textContent()) || '').trim();
    expect(champName.length).toBeGreaterThan(0);
    expect(champName).not.toContain('[object Object]');

    // Reset grid via Play Again
    await page.click('#winner-modal button:has-text("Play Again")');
    await expect(page.locator('#remainingCount')).toHaveText('7');

    await page.goto('/apps/tools/spinwheel/pages/elim.html?player=1', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#controls')).toBeHidden();
    await expect(page.locator('#config-panel')).toBeHidden();

    errors.assertClean(expect);
  });

  test('My Library loads legacy saved sets across all 4 modes', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page, {
      storage: {
        kk_spinsuite_qc_mode_wheel: 'custom',
        kk_spinsuite_qc_mode_pencil: 'custom',
        kk_spinsuite_qc_mode_odd: 'custom',
        kk_spinsuite_qc_mode_elim: 'custom',
        multispin_library_v2: JSON.stringify([
          {
            id: 'legacy-ms-1',
            name: 'Legacy Wheel Set',
            wheels: [
              { name: 'Wheel A', label: 'Colors', options: ['Crimson', 'Cobalt', 'Amber'] },
              { name: 'Wheel B', label: 'Shapes', options: ['Circle', 'Square'] }
            ],
            activeWheelCount: 2,
            createdAt: 1700000000000,
            updated: 1700000000000
          }
        ]),
        class_spinner_library_v2: JSON.stringify([
          {
            id: 'legacy-cs-1',
            name: 'Legacy Class 4A',
            players: ['Budi', { name: 'Siti', img: '' }],
            createdAt: 1700000000000
          }
        ]),
        weighted_odds_library_v2: JSON.stringify([
          {
            id: 'legacy-wo-1',
            name: 'Legacy Prizes',
            players: [{ name: 'Sticker', weight: 5 }, { name: 'Candy' }],
            createdAt: 1700000000000
          }
        ]),
        elimgrid_library_v2: JSON.stringify([
          {
            id: 'legacy-eg-1',
            name: 'Legacy Elim 4A',
            participants: ['Tono', { name: 'Rina', img: '' }],
            createdAt: 1700000000000
          }
        ])
      }
    });
    await page.setViewportSize({ width: 1366, height: 768 });

    // 1. Spin Wheel
    await page.goto('/apps/tools/spinwheel/index.html', { waitUntil: 'domcontentloaded' });
    await page.click('[data-kk-bar="open-library"]');
    await page.click('[data-set-id="legacy-ms-1"]');
    await expect(page.locator('#items-list')).toContainText('Crimson');

    // 2. Class Spinner
    await page.goto('/apps/tools/spinwheel/pages/pencil.html', { waitUntil: 'domcontentloaded' });
    await page.click('[data-kk-bar="open-library"]');
    await page.click('[data-set-id="legacy-cs-1"]');
    await expect(page.locator('#player-list-chips')).toContainText('Budi');

    // 3. Weighted Odds (also checks default weight=1 on legacy item without weight)
    await page.goto('/apps/tools/spinwheel/pages/odd.html', { waitUntil: 'domcontentloaded' });
    await page.click('[data-kk-bar="open-library"]');
    await page.click('[data-set-id="legacy-wo-1"]');
    await expect(page.locator('#player-list')).toContainText('Sticker');
    await expect(page.locator('#total-weight')).toHaveText('6.0');

    // 4. Elimination Grid
    await page.goto('/apps/tools/spinwheel/pages/elim.html', { waitUntil: 'domcontentloaded' });
    await page.click('[data-kk-bar="open-library"]');
    await page.click('[data-set-id="legacy-eg-1"]');
    await expect(page.locator('#game-grid')).toContainText('Tono');

    errors.assertClean(expect);
  });

  test('My Library shares sets across all 4 modes after migration', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page, {
      storage: {
        kk_spinsuite_qc_mode_wheel: 'custom',
        kk_spinsuite_qc_mode_pencil: 'custom',
        kk_spinsuite_qc_mode_odd: 'custom',
        kk_spinsuite_qc_mode_elim: 'custom',
        weighted_odds_library_v2: JSON.stringify([
          {
            id: 'shared-prizes-1',
            name: 'Shared Prizes',
            players: [{ name: 'Sticker', weight: 5 }, { name: 'Candy', weight: 2 }],
            createdAt: 1700000000000
          }
        ])
      }
    });
    await page.setViewportSize({ width: 1366, height: 768 });

    // Trigger migration on Wheel and load the Weighted Odds set
    await page.goto('/apps/tools/spinwheel/index.html', { waitUntil: 'domcontentloaded' });
    await page.click('[data-kk-bar="open-library"]');
    await page.click('[data-set-id="shared-prizes-1"]');
    await expect(page.locator('#items-list')).toContainText('Sticker');

    // Load the exact same set in Class Spinner
    await page.goto('/apps/tools/spinwheel/pages/pencil.html', { waitUntil: 'domcontentloaded' });
    await page.click('[data-kk-bar="open-library"]');
    await page.click('[data-set-id="shared-prizes-1"]');
    await expect(page.locator('#player-list-chips')).toContainText('Candy');

    // Load the exact same set in Elimination Grid
    await page.goto('/apps/tools/spinwheel/pages/elim.html', { waitUntil: 'domcontentloaded' });
    await page.click('[data-kk-bar="open-library"]');
    await page.click('[data-set-id="shared-prizes-1"]');
    await expect(page.locator('#game-grid')).toContainText('Sticker');

    // Load back in Weighted Odds and verify weights stayed intact
    await page.goto('/apps/tools/spinwheel/pages/odd.html', { waitUntil: 'domcontentloaded' });
    await page.click('[data-kk-bar="open-library"]');
    await page.click('[data-set-id="shared-prizes-1"]');
    await expect(page.locator('#total-weight')).toHaveText('7.0');

    // Confirm unified localStorage key holds the migrated set
    const stored = await page.evaluate(() => localStorage.getItem('kk_spinwheel_sets_v1'));
    expect(stored).toContain('shared-prizes-1');

    errors.assertClean(expect);
  });

  test('Handles ElimGridDB_v3 migration from any mode, safe cross-mode rename, and cloud legacy tool_sets', async ({ page }) => {
    const errors = trackErrors(page);
    await setupTestEnv(page, {
      storage: {
        kk_spinsuite_qc_mode_wheel: 'custom',
        kk_spinsuite_qc_mode_pencil: 'custom',
        multispin_library_v2: JSON.stringify({
          sets: [
            {
              id: 'multi-rename-1',
              name: '3-Wheel Story',
              wheels: [
                { name: 'Wheel A', label: 'Who', options: ['Cat', 'Dog'] },
                { name: 'Wheel B', label: 'Action', options: ['Jumps', 'Sleeps'] },
                { name: 'Wheel C', label: 'Place', options: ['Park', 'Home'] }
              ],
              activeWheelCount: 3,
              createdAt: 1700000000000,
              updated: 1700000000000
            },
            {
              id: 'deleted-legacy-1',
              name: 'Should Stay Deleted',
              wheels: [{ name: 'Wheel A', label: 'X', options: ['Nope'] }],
              createdAt: 1700000000000,
              updated: 1700000000000
            }
          ],
          deletedIds: { 'deleted-legacy-1': 1700000005000 }
        })
      }
    });
    await page.setViewportSize({ width: 1366, height: 768 });

    // Seed legacy ElimGridDB_v3 IndexedDB before visiting index.html (Wheel mode)
    await page.goto('/apps/tools/spinwheel/index.html', { waitUntil: 'domcontentloaded' });
    await page.evaluate(async () => {
      await new Promise((resolve, reject) => {
        const req = indexedDB.open('ElimGridDB_v3', 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('sets')) db.createObjectStore('sets', { keyPath: 'id' });
        };
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction('sets', 'readwrite');
          tx.objectStore('sets').put({ id: '99', name: 'IDB Legacy Roster', participants: ['Zara', 'Yusuf'] });
          tx.oncomplete = () => { db.close(); resolve(); };
          tx.onerror = () => reject(tx.error);
        };
        req.onerror = () => reject(req.error);
      });
      localStorage.removeItem('kk_spinwheel_sets_v1');
      localStorage.removeItem('kk_spinwheel_sets_v1__legacy_done');
    });

    // Reload Wheel first — must migrate BOTH multi-rename-1 AND ElimGridDB_v3, and drop deleted-legacy-1
    await page.goto('/apps/tools/spinwheel/index.html', { waitUntil: 'domcontentloaded' });
    await page.click('[data-kk-bar="open-library"]');
    await expect(page.locator('[data-set-id="multi-rename-1"]')).toBeVisible();
    await expect(page.locator('[data-set-id="legacy-eg-idb-99"]')).toBeVisible();
    await expect(page.locator('[data-set-id="deleted-legacy-1"]')).toHaveCount(0);

    // Verify cloud legacy helper migrates tool_sets rows and never leaks other mode meta.id
    const cloudResult = await page.evaluate(async () => {
      const origDb = window.db;
      const origUser = window.getCloudUser;
      const origSandbox = window.isSandbox;
      const origLoad = window.loadProgress;
      try {
        window.getCloudUser = async () => ({ id: 'test-uid-99', is_sandbox: false });
        window.isSandbox = () => false;
        window.loadProgress = async (key) => {
          if (key === 'kk_spinwheel_sets_v1') return { meta: { id: 'other-mode-id' }, deletedIds: { 'del-row': 1700000010000 } };
          if (key === 'elimgrid_session_state') return { activeId: null, data: {} };
          return null;
        };
        window.db = {
          from: () => ({
            select: () => ({
              eq: () => ({
                in: async () => ({
                  data: [
                    {
                      tool_key: 'weighted_odds_library_v2',
                      client_id: 'cloud-legacy-wo-1',
                      title: 'Cloud Legacy Odds',
                      data: { players: [{ name: 'Star', weight: 4 }] },
                      usage_count: 2,
                      created_at: '2024-01-01T00:00:00.000Z',
                      updated_at: '2024-01-02T00:00:00.000Z',
                      last_used: '2024-01-02T00:00:00.000Z'
                    },
                    {
                      tool_key: 'multispin_library_v2',
                      client_id: 'del-row',
                      title: 'Deleted Cloud Row',
                      data: { wheels: [{ name: 'Wheel A', options: ['Old'] }] },
                      created_at: '2023-11-14T22:13:20.000Z',
                      updated_at: '2023-11-14T22:13:20.000Z',
                      last_used: '2023-11-14T22:13:20.000Z'
                    }
                  ],
                  error: null
                })
              })
            })
          })
        };
        const res = await window.SpinSuite.loadSharedCloudLibrary({
          sessionKey: 'elimgrid_session_state',
          fallbackPrefix: 'eg'
        });
        return {
          ids: res.sets.map((s) => s.id),
          metaId: res.meta ? res.meta.id : undefined,
          weight: res.sets[0]?.items?.[0]?.weight,
          doneFlag: localStorage.getItem('kk_spinwheel_cloud_legacy_done_test-uid-99')
        };
      } finally {
        window.db = origDb;
        window.getCloudUser = origUser;
        window.isSandbox = origSandbox;
        window.loadProgress = origLoad;
        localStorage.removeItem('kk_spinwheel_cloud_legacy_done_test-uid-99');
      }
    });
    expect(cloudResult.ids).toEqual(['cloud-legacy-wo-1']);
    expect(cloudResult.metaId).toBeNull();
    expect(cloudResult.weight).toBe(4);
    expect(cloudResult.doneFlag).toBe('1');

    // Verify safe cross-mode rename preserves all 3 wheels & sourceMode='wheel'
    await page.goto('/apps/tools/spinwheel/pages/pencil.html', { waitUntil: 'domcontentloaded' });
    const renameCheck = await page.evaluate(() => {
      const raw = JSON.parse(localStorage.getItem('kk_spinwheel_sets_v1'));
      const multi = raw.find((s) => s.id === 'multi-rename-1');
      // Simulate pencil rename passing legacy-style object without players field
      const legacyLike = { ...multi };
      delete legacyLike.players;
      const src = Array.isArray(legacyLike.players) ? legacyLike.players : window.SpinSuite.extractItemsFromSet(legacyLike);
      const renamed = window.SpinSuite.syncSharedFields(src, 'Renamed 3-Wheel', legacyLike, legacyLike.sourceMode || 'pencil');
      return {
        title: renamed.title,
        sourceMode: renamed.sourceMode,
        wheelACount: renamed.wheels[0].options.length,
        wheelBFirst: renamed.wheels[1].options[0]?.text,
        wheelCFirst: renamed.wheels[2].options[0]?.text
      };
    });
    expect(renameCheck).toEqual({
      title: 'Renamed 3-Wheel',
      sourceMode: 'wheel',
      wheelACount: 2,
      wheelBFirst: 'Jumps',
      wheelCFirst: 'Park'
    });

    errors.assertClean(expect);
  });
});
