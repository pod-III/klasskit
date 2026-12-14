const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('../helpers/test-env');

test('clock traffic signal colors stay fixed across themes and modes', async ({ page }) => {
  const errors = trackErrors(page);
  await setupTestEnv(page, {
    storage: {
      klasskit_colorTheme: JSON.stringify('earthy'),
      theme_hub: JSON.stringify('dark'),
      theme_clock: JSON.stringify('dark'),
    },
  });

  await page.goto('/apps/tools/clockcalendar/index.html', { waitUntil: 'domcontentloaded' });

  const colorsByTheme = await page.evaluate(() => {
    const root = document.documentElement;
    const fill = document.querySelector('#timer-traffic-fill');
    const status = document.querySelector('#timer-traffic-status');
    const results = [];

    for (const theme of ['earthy', 'sky', 'forest']) {
      for (const dark of [false, true]) {
        root.dataset.theme = theme;
        root.classList.toggle('dark', dark);
        const colors = {};

        for (const color of ['green', 'yellow', 'red']) {
          colors[color] = getComputedStyle(document.querySelector(`#traffic-lamp-${color}`)).backgroundColor;
          fill.className = `traffic-bar-fill h-full traffic-signal-${color}`;
          status.className = `traffic-status-${color}`;
          colors[`fill-${color}`] = getComputedStyle(fill).backgroundColor;
          colors[`status-${color}`] = getComputedStyle(status).color;
        }

        results.push(colors);
      }
    }

    return results;
  });

  expect(colorsByTheme).toHaveLength(6);
  const base = colorsByTheme[0];
  for (const key of ['green', 'yellow', 'red', 'fill-green', 'fill-yellow', 'fill-red', 'status-green', 'status-yellow', 'status-red']) {
    expect(base[key]).toMatch(/^rgb\(/);
  }
  expect(new Set([base.green, base.yellow, base.red]).size).toBe(3);
  expect(base['fill-green']).toBe(base.green);
  expect(base['fill-yellow']).toBe(base.yellow);
  expect(base['fill-red']).toBe(base.red);
  expect(new Set([base['status-green'], base['status-yellow'], base['status-red']]).size).toBe(3);

  for (const colors of colorsByTheme) {
    expect(colors).toEqual(base);
  }

  errors.assertClean(expect);
});

test('timer duration fields are labeled, bounded, and survive a reload', async ({ page }) => {
  const errors = trackErrors(page);
  await setupTestEnv(page);
  await page.goto('/apps/tools/clockcalendar/index.html', { waitUntil: 'domcontentloaded' });
  await page.locator('#nav-timer').click();

  const minutes = page.getByLabel('Minutes', { exact: true });
  const seconds = page.getByLabel('Seconds', { exact: true });
  await minutes.fill('2');
  await seconds.fill('75');
  await seconds.blur();
  await expect(minutes).toHaveValue('02');
  await expect(seconds).toHaveValue('59');

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('#nav-timer').click();
  await expect(minutes).toHaveValue('02');
  await expect(seconds).toHaveValue('59');
  await page.locator('#timer-btn-start').click();
  await expect(page.locator('#timer-btn-start')).toHaveAttribute('aria-label', 'Pause timer');
  await minutes.focus();
  await expect(page.locator('#timer-btn-start')).toHaveAttribute('aria-label', 'Start timer');
  errors.assertClean(expect);
});

test('rush fuse follows remaining time and stops animating when paused or finished', async ({ page }) => {
  const errors = trackErrors(page);
  await setupTestEnv(page);
  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-01-01T12:00:00Z'));
  await page.goto('/apps/tools/clockcalendar/index.html', { waitUntil: 'domcontentloaded' });
  await page.locator('#nav-timer').click();
  await page.evaluate(() => {
    window.clockApp.timer.setPreset(10);
    window.timerSetMode('bomb');
    window.timerSetRushTheme('bomb');
  });

  const bomb = page.locator('#timer-bomb-svg');
  const status = page.locator('#timer-rush-status');
  const fuse = page.locator('#timer-fuse-rush');
  await expect(status).toContainText('Ready');
  await expect(bomb).not.toHaveClass(/bomb-burning/);
  await page.locator('#timer-btn-start').click();
  await expect(status).toContainText('Burning');
  await expect(bomb).toHaveClass(/bomb-burning/);
  await page.clock.fastForward(5000);
  await expect(fuse).toHaveCSS('stroke-dashoffset', '50px');
  const sparkAtHalf = await page.evaluate(() => {
    const path = document.querySelector('#timer-fuse-rush');
    const point = path.getPointAtLength(path.getTotalLength() / 2);
    return document.querySelector('#timer-spark').getAttribute('transform') ===
      `translate(${point.x.toFixed(1)}, ${point.y.toFixed(1)})`;
  });
  expect(sparkAtHalf).toBe(true);

  await page.locator('#timer-btn-start').click();
  await expect(status).toContainText('Paused');
  await expect(bomb).not.toHaveClass(/bomb-burning|bomb-urgent/);
  await page.clock.fastForward(3000);
  await expect(fuse).toHaveCSS('stroke-dashoffset', '50px');
  await page.locator('#timer-btn-start').click();
  await page.clock.fastForward(5000);
  await expect(status).toContainText('Time is up');
  await expect(page.locator('#timer-spark')).toHaveCSS('opacity', '0');
  await expect(bomb).not.toHaveClass(/bomb-burning|bomb-urgent/);
  await expect(page.locator('#timer-done-overlay')).toHaveClass(/open/);
  await page.locator('#timer-done-overlay button').last().click();
  await expect(status).toContainText('Ready');
  await expect(fuse).toHaveCSS('stroke-dashoffset', '0px');
  errors.assertClean(expect);
});

test('play mode defaults to cartoon rocket, supports balloon theme, and opens duration modal from any mode', async ({ page }) => {
  const errors = trackErrors(page);
  await setupTestEnv(page);
  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-01-01T12:00:00Z'));
  await page.goto('/apps/tools/clockcalendar/index.html', { waitUntil: 'domcontentloaded' });
  await page.locator('#nav-timer').click();
  await page.locator('#btn-mode-bomb').click();

  // Defaults to Rocket instead of Bomb
  await expect(page.locator('#timer-rocket-svg')).toHaveClass(/active/);
  await expect(page.locator('#timer-rush-status')).toContainText('Rocket on launchpad');

  // Open comprehensive Set Time modal directly from Play mode
  await page.locator('#t-rush-display').click();
  const modal = page.locator('#timer-setup-modal');
  await expect(modal).toHaveClass(/open/);
  await page.locator('#timer-modal-min').fill('0');
  await page.locator('#timer-modal-sec').fill('10');
  await modal.getByRole('button', { name: 'Set & Start' }).click();
  await expect(modal).not.toHaveClass(/open/);
  await expect(page.locator('#timer-rocket-svg')).toHaveClass(/rocket-running/);
  await expect(page.locator('#timer-rush-status')).toContainText('Launching');

  // Switch to Balloon theme and finish
  await page.locator('#btn-rush-balloon').click();
  await expect(page.locator('#timer-balloon-svg')).toHaveClass(/active/);
  await expect(page.locator('#timer-rush-status')).toContainText('Inflating');
  await page.clock.fastForward(10000);
  await expect(page.locator('#timer-done-overlay')).toHaveClass(/open/);
  await expect(page.locator('#timer-done-title')).toHaveText('POP!');
  errors.assertClean(expect);
});

test('timer controls and rush instructions fit on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await setupTestEnv(page);
  await page.goto('/apps/tools/clockcalendar/index.html', { waitUntil: 'domcontentloaded' });
  await page.getByTitle('Open Menu').click();
  await page.locator('#nav-timer').click();
  for (const mode of ['calm', 'bomb']) {
    await page.locator(`#btn-mode-${mode}`).click();
    const dimensions = await page.evaluate(() => {
      const stage = document.querySelector('#timer-visual-stage').getBoundingClientRect();
      const pane = document.querySelector('.timer-visual-pane.active');
      const bottom = Math.max(...Array.from(pane.children, el => el.getBoundingClientRect().bottom));
      return { bottom, stageBottom: stage.bottom, overflow: document.documentElement.scrollWidth > window.innerWidth };
    });
    expect(dimensions.bottom).toBeLessThanOrEqual(dimensions.stageBottom);
    expect(dimensions.overflow).toBe(false);
  }
});

test('zero duration does not trigger finished Play animation and activity label shows in Focus Mode', async ({ page }) => {
  const errors = trackErrors(page);
  await setupTestEnv(page);
  await page.goto('/apps/tools/clockcalendar/index.html', { waitUntil: 'domcontentloaded' });
  await page.locator('#nav-timer').click();

  // 00:00 manual input should not show finished state in Play mode
  await page.getByLabel('Minutes', { exact: true }).fill('0');
  await page.getByLabel('Seconds', { exact: true }).fill('0');
  await page.getByLabel('Seconds', { exact: true }).blur();
  await page.locator('#btn-mode-bomb').click();
  await expect(page.locator('#timer-rocket-svg')).not.toHaveClass(/rocket-launched/);
  await expect(page.locator('#timer-rush-status')).toContainText('Ready');

  // Activity label set in Options stays visible on stage in Focus Mode
  await page.locator('#btn-uimode-pro').click();
  await page.locator('#timer-btn-options').click();
  await page.locator('#timer-task-input').fill('Pair Speaking');
  await page.locator('#timer-btn-options').click();
  await expect(page.locator('#timer-stage-task')).toHaveText('Pair Speaking');
  await expect(page.locator('#timer-stage-task')).toBeVisible();
  await page.locator('#timer-btn-focus').click();
  await expect(page.locator('#timer-stage-task')).toBeVisible();
  await expect(page.locator('#timer-stage-task')).toHaveText('Pair Speaking');

  errors.assertClean(expect);
});
