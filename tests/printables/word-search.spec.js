const { test, expect } = require('@playwright/test');
const { TINY_PNG_DATA_URL, setupTestEnv, trackErrors } = require('../helpers/test-env');

test.describe('Word Search Clue Image Support', () => {
  test('preset toggle stability, clue image, bankMode persistence across reload, all print modes, and student view', async ({ context }) => {
    await setupTestEnv(context);
    const hostPage = await context.newPage();
    const studentPage = await context.newPage();
    await hostPage.emulateMedia({ reducedMotion: 'reduce' });
    await studentPage.emulateMedia({ reducedMotion: 'reduce' });
    const hostErrors = trackErrors(hostPage);
    const studentErrors = trackErrors(studentPage);

    await hostPage.goto('/apps/printables/wordsearch/index.html', { waitUntil: 'domcontentloaded' });
    await studentPage.goto('/apps/printables/wordsearch/index.html?player=1', { waitUntil: 'domcontentloaded' });

    // Defaults to Quick mode; verify Quick -> Custom handoff & Worksheet dock
    await expect(hostPage.locator('#btn-qc-quick')).toHaveClass(/active/);
    await expect(hostPage.locator('#controls')).toBeHidden();
    await hostPage.fill('#ws-quick-input', 'MANGO, PAPAYA');
    await hostPage.click('#btn-qc-custom');
    await expect(hostPage.locator('#btn-qc-custom')).toHaveClass(/active/);
    await expect(hostPage.locator('#controls')).toBeVisible();
    await expect(hostPage.locator('#word-input')).toHaveValue('MANGO, PAPAYA');

    await hostPage.click('#view-switch [data-view="game"]');

    // Load a quick preset first and ensure toggle button remains single-bound
    await hostPage.locator('.preset-btn').first().click();
    if (await hostPage.locator('#kk-qc-confirm-modal').isVisible()) {
      await hostPage.click('#kk-qc-confirm-modal [data-kk-cm="yes"]');
    }
    await hostPage.click('#toggle-ws-images-btn');
    await expect(hostPage.locator('#ws-images-panel')).toBeVisible();

    await hostPage.click('[data-ws-img-url="RED"]');
    await expect(hostPage.locator('#kk-media-url-modal')).toBeVisible();
    await hostPage.fill('#kk-url-modal-input', TINY_PNG_DATA_URL);
    await hostPage.click('#kk-url-modal-confirm');

    await expect(hostPage.locator('[data-ws-img-preview="RED"]')).toBeVisible();
    await expect(hostPage.locator('#ws-images-count')).toHaveText('1');

    // Switch to Picture Clues Only mode
    await hostPage.click('[data-ws-tab="sheet"]');
    await hostPage.selectOption('#ws-bank-mode', 'pictures');

    // Screen word bank image (picture-only)
    const redTag = hostPage.locator('#word-bank li[data-word="RED"]');
    await expect(redTag.locator('img')).toBeVisible();
    await expect(redTag.locator('img')).toHaveAttribute('src', TINY_PNG_DATA_URL);
    await expect(redTag.locator('span')).toHaveCount(0);

    // Print media check across 1-page, 2-page, key, and custom print
    await hostPage.emulateMedia({ media: 'print' });
    for (const [mode, asKey] of [['combined', false], ['separate', false], ['combined', true]]) {
      await hostPage.evaluate(([m, k]) => window.setPrintMode(m, k), [mode, asKey]);
      const printImg = hostPage.locator('#print-word-bank .ws-print-word-img');
      await expect(printImg).toBeVisible();
      await expect(printImg).toHaveAttribute('src', TINY_PNG_DATA_URL);
    }
    await hostPage.evaluate(() => window.setPrintMode('custom-words', false));
    await expect(hostPage.locator('.ws-custom-img')).toBeVisible();
    await expect(hostPage.locator('.ws-custom-img')).toHaveAttribute('src', TINY_PNG_DATA_URL);
    await hostPage.emulateMedia({ media: 'screen' });

    // Student view
    const studentImg = studentPage.locator('#word-bank li[data-word="RED"] img');
    await expect(studentImg).toBeVisible({ timeout: 10000 });
    await expect(studentImg).toHaveAttribute('src', TINY_PNG_DATA_URL);

    // Reload and verify 'pictures' bankMode persists cleanly
    await hostPage.reload({ waitUntil: 'domcontentloaded' });
    await hostPage.click('[data-ws-tab="sheet"]');
    await expect(hostPage.locator('#ws-bank-mode')).toHaveValue('pictures');

    hostErrors.assertClean(expect);
    studentErrors.assertClean(expect);
  });

  test('Word Snake mode, 3-layer SVG lasso drag, progressive hints, classic tap-to-select, and vector key ribbons', async ({ context }) => {
    await setupTestEnv(context);
    const hostPage = await context.newPage();
    const studentPage = await context.newPage();
    await hostPage.emulateMedia({ reducedMotion: 'reduce' });
    await studentPage.emulateMedia({ reducedMotion: 'reduce' });
    const hostErrors = trackErrors(hostPage);
    const studentErrors = trackErrors(studentPage);

    await hostPage.goto('/apps/printables/wordsearch/index.html', { waitUntil: 'domcontentloaded' });
    await studentPage.goto('/apps/printables/wordsearch/index.html?player=1', { waitUntil: 'domcontentloaded' });

    // Switch to Word Snake in Quick Dock and build
    await hostPage.fill('#ws-quick-input', 'DOLPHIN, GIRAFFE, PENGUIN, ZEBRA');
    await hostPage.click('[data-quick-mode="snake"]');
    await expect(hostPage.locator('[data-quick-mode="snake"]')).toHaveClass(/active-snake/);
    await expect(hostPage.locator('#ws-dock-mode')).toHaveClass(/is-snake/);

    // Verify Answer Key renders SVG ribbon paths in Worksheet preview
    await hostPage.click('#ws-dock-key');
    await expect(hostPage.locator('#print-grid-container svg path').first()).toBeVisible();

    // Switch to Game view and drag-lasso a placed Word Snake along its exact cells
    await hostPage.click('#view-switch [data-view="game"]');
    await expect(hostPage.locator('#lasso-svg')).toBeVisible();
    await expect(hostPage.locator('#grid-letters .grid-letter').first()).toBeVisible();

    const firstSnake = await hostPage.evaluate(() => {
      return typeof State !== 'undefined' && State.placedWords ? State.placedWords[0] : null;
    });
    expect(firstSnake).toBeTruthy();
    expect(firstSnake.cells.length).toBeGreaterThanOrEqual(4);

    // Drag pointer along the snake cells on the 3-layer board
    const startCell = hostPage.locator(`.grid-cell[data-r="${firstSnake.cells[0].r}"][data-c="${firstSnake.cells[0].c}"]`);
    const startBox = await startCell.boundingBox();
    await hostPage.mouse.move(startBox.x + startBox.width / 2, startBox.y + startBox.height / 2);
    await hostPage.mouse.down();
    for (let i = 1; i < firstSnake.cells.length; i++) {
      const c = firstSnake.cells[i];
      const box = await hostPage.locator(`.grid-cell[data-r="${c.r}"][data-c="${c.c}"]`).boundingBox();
      await hostPage.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 3 });
    }
    await hostPage.mouse.up();

    // Verify found ribbon rendered on both Host and Student View
    await expect(hostPage.locator('#found-count')).toHaveText('1');
    await expect(hostPage.locator(`#tag-${firstSnake.word}`)).toHaveClass(/found/);
    expect(await hostPage.locator('#lasso-found-layer path').count()).toBeGreaterThanOrEqual(1);
    await expect(studentPage.locator('#student-round-display')).toHaveText(/1 \//, { timeout: 10000 });
    expect(await studentPage.locator('#lasso-found-layer path').count()).toBeGreaterThanOrEqual(1);

    // Progressive hint button pulses a cell
    await hostPage.click('#btn-hint');
    await expect(hostPage.locator('.grid-cell.is-hint').first()).toBeVisible();

    // Persist Word Snake mode across reload & verify Custom sidebar sync
    await hostPage.waitForTimeout(200);
    await hostPage.reload({ waitUntil: 'domcontentloaded' });
    await expect(hostPage.locator('[data-quick-mode="snake"]')).toHaveClass(/active-snake/);
    await hostPage.click('#btn-qc-custom');
    await hostPage.click('[data-ws-tab="sheet"]');
    await expect(hostPage.locator('#mode-snake-btn')).toHaveClass(/active-snake/);
    await expect(hostPage.locator('#toggle-backwards')).toBeDisabled();

    // Switch back to Classic Word Search and test Tap First & Last letter compatibility
    await hostPage.click('#mode-classic-btn');
    await expect(hostPage.locator('#mode-classic-btn')).toHaveClass(/active/);
    await expect(hostPage.locator('#toggle-backwards')).toBeEnabled();
    await hostPage.click('#view-switch [data-view="game"]');

    const firstClassic = await hostPage.evaluate(() => (typeof State !== 'undefined' && State.placedWords ? State.placedWords[0] : null));
    expect(firstClassic).toBeTruthy();
    const cStart = firstClassic.cells[0];
    const cEnd = firstClassic.cells[firstClassic.cells.length - 1];
    const b1 = await hostPage.locator(`.grid-cell[data-r="${cStart.r}"][data-c="${cStart.c}"]`).boundingBox();
    const b2 = await hostPage.locator(`.grid-cell[data-r="${cEnd.r}"][data-c="${cEnd.c}"]`).boundingBox();
    await hostPage.mouse.click(b1.x + b1.width / 2, b1.y + b1.height / 2);
    await hostPage.mouse.click(b2.x + b2.width / 2, b2.y + b2.height / 2);

    await expect(hostPage.locator('#found-count')).toHaveText('1');
    await expect(hostPage.locator(`#tag-${firstClassic.word}`)).toHaveClass(/found/);

    hostErrors.assertClean(expect);
    studentErrors.assertClean(expect);
  });

  test('touch screen lasso drag, multi-touch rejection, and tap-to-select', async ({ browser }) => {
    const context = await browser.newContext({ hasTouch: true, viewport: { width: 1024, height: 768 } });
    await setupTestEnv(context);
    const page = await context.newPage();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors = trackErrors(page);

    await page.goto('/apps/printables/wordsearch/index.html', { waitUntil: 'domcontentloaded' });
    await page.fill('#ws-quick-input', 'DOLPHIN, GIRAFFE, PENGUIN, ZEBRA');
    await page.click('[data-quick-mode="snake"]');
    await page.click('#view-switch [data-view="game"]');
    await expect(page.locator('#grid-letters .grid-letter').first()).toBeVisible();

    const touchAction = await page.locator('#board-stage').evaluate((el) => getComputedStyle(el).touchAction);
    expect(touchAction).toBe('none');
    const userSelect = await page.locator('#board-stage').evaluate((el) => {
      const cs = getComputedStyle(el);
      return cs.userSelect ?? cs.webkitUserSelect ?? cs.getPropertyValue('-webkit-user-select');
    });
    expect(userSelect).toBe('none');

    const snake = await page.evaluate(() => (typeof State !== 'undefined' && State.placedWords ? State.placedWords[0] : null));
    expect(snake).toBeTruthy();

    // Touch drag across snake cells while a second finger/palm taps another cell.
    // Compute pointer targets in-page at dispatch time so layout shifts can't stale the coords.
    await page.locator('#board-stage').evaluate((el, cells) => {
      const inner = document.getElementById('board-inner');
      const rect = inner.getBoundingClientRect();
      const toClient = (r, c) => {
        const p = cellCenter(r, c);
        return { x: rect.left + p.x, y: rect.top + p.y };
      };
      const pts = cells.map((cell) => toClient(cell.r, cell.c));
      const stray = toClient(0, 0);
      const send = (type, id, pt, isPrimary = true) => {
        el.dispatchEvent(new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          pointerId: id,
          pointerType: 'touch',
          isPrimary,
          button: 0,
          clientX: pt.x,
          clientY: pt.y
        }));
      };
      send('pointerdown', 1, pts[0], true);
      for (let i = 1; i < pts.length; i++) {
        if (i === 1) send('pointerdown', 99, stray, false);
        send('pointermove', 1, pts[i], true);
      }
      send('pointerup', 1, pts[pts.length - 1], true);
    }, snake.cells);

    await expect(page.locator('#found-count')).toHaveText('1');
    await expect(page.locator(`#tag-${snake.word}`)).toHaveClass(/found/);

    // Switch to Classic mode and verify real touch tap-start / tap-end
    await page.click('#btn-qc-custom');
    await page.click('[data-ws-tab="sheet"]');
    await page.click('#mode-classic-btn');
    await page.click('#view-switch [data-view="game"]');
    await expect(page.locator('#grid-letters .grid-letter').first()).toBeVisible();

    const classic = await page.evaluate(() => (typeof State !== 'undefined' && State.placedWords ? State.placedWords[0] : null));
    expect(classic).toBeTruthy();
    const tapPoints = await page.evaluate((cells) => {
      const rect = document.getElementById('board-inner').getBoundingClientRect();
      return cells.map((cell) => {
        const p = cellCenter(cell.r, cell.c);
        return { x: rect.left + p.x, y: rect.top + p.y };
      });
    }, [classic.cells[0], classic.cells[classic.cells.length - 1]]);

    await page.touchscreen.tap(tapPoints[0].x, tapPoints[0].y);
    await page.touchscreen.tap(tapPoints[1].x, tapPoints[1].y);

    await expect(page.locator('#found-count')).toHaveText('1');
    await expect(page.locator(`#tag-${classic.word}`)).toHaveClass(/found/);

    errors.assertClean(expect);
    await context.close();
  });
});
