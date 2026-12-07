const { test, expect } = require('@playwright/test');
const { setupTestEnv, trackErrors } = require('./helpers/test-env');

test('clock traffic signal colors stay fixed across themes and modes', async ({ page }) => {
  const errors = trackErrors(page);
  await setupTestEnv(page, {
    storage: {
      klasskit_colorTheme: JSON.stringify('earthy'),
      theme_hub: JSON.stringify('dark'),
      theme_clock: JSON.stringify('dark'),
    },
  });

  await page.goto('/apps/tools/clock/index.html', { waitUntil: 'domcontentloaded' });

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
