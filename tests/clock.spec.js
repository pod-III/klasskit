const { test, expect } = require('@playwright/test');

test('clock traffic signal colors stay fixed across themes and modes', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('kk_mode', 'sandbox');
    localStorage.setItem('klasskit_colorTheme', JSON.stringify('earthy'));
    localStorage.setItem('theme_hub', JSON.stringify('dark'));
    localStorage.setItem('theme_clock', JSON.stringify('dark'));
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

  const expectedColors = {
    green: 'rgb(34, 197, 94)',
    yellow: 'rgb(250, 204, 21)',
    red: 'rgb(239, 68, 68)',
    'fill-green': 'rgb(34, 197, 94)',
    'fill-yellow': 'rgb(250, 204, 21)',
    'fill-red': 'rgb(239, 68, 68)',
    'status-green': 'rgb(21, 128, 61)',
    'status-yellow': 'rgb(161, 98, 7)',
    'status-red': 'rgb(185, 28, 28)',
  };

  expect(colorsByTheme).toHaveLength(6);
  for (const colors of colorsByTheme) {
    expect(colors).toEqual(expectedColors);
  }
});
