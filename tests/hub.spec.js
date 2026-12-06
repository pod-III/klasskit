const { test, expect } = require('@playwright/test');

test.describe('KlassKit Hub & Landing', () => {
  for (const oldId of ['legacy', 'classic']) {
    test(`migrates the ${oldId} palette to Rainbow`, async ({ page }) => {
      await page.addInitScript((theme) => {
        localStorage.setItem('kk_mode', 'sandbox');
        localStorage.setItem('klasskit_colorTheme', JSON.stringify(theme));
        localStorage.setItem('theme_hub', JSON.stringify('light'));
      }, oldId);

      await page.goto('/hub.html', { waitUntil: 'domcontentloaded' });
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'rainbow');
      expect(await page.evaluate(() => JSON.parse(localStorage.getItem('klasskit_colorTheme'))))
        .toBe('rainbow');
      expect(await page.evaluate(() => window.KlassKitTheme.getColorTheme())).toBe('rainbow');
    });
  }

  test('shows one-word themes first and keeps Nusantara as the default palette', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('kk_mode', 'sandbox');
      localStorage.removeItem('klasskit_colorTheme');
    });
    await page.goto('/hub.html', { waitUntil: 'domcontentloaded' });

    const choices = page.locator('#hub-palette-menu-list button[data-theme-id]');
    await expect(choices).toHaveCount(10);
    expect(await choices.evaluateAll(buttons => buttons.map(button => button.dataset.themeId)))
      .toEqual(['nusantara', 'rainbow', 'earthy', 'sky', 'forest', 'sunset-coral', 'berry-pop', 'solaris-gold', 'cobalt-lime', 'paper']);
    await expect(choices.first()).toHaveAttribute('aria-checked', 'true');
    await expect(choices.first()).toContainText('Nusantara');
    await expect(page.locator('html')).not.toHaveAttribute('data-theme');

    await page.evaluate(() => {
      const palette = window.HubSettings.sections
        .find(section => section.id === 'appearance').controls
        .find(control => control.id === 'color-theme');
      if (palette.options.map(option => option.id).join(',') !==
          window.KlassKitTheme.THEMES.map(theme => theme.id).join(',')) {
        throw new Error('Settings palette order does not match the theme picker');
      }
    });

    await page.evaluate(() => new Promise(resolve => {
      const iframe = document.createElement('iframe');
      iframe.id = 'theme-test-iframe';
      iframe.srcdoc = '<!doctype html><html><body></body></html>';
      iframe.addEventListener('load', resolve, { once: true });
      document.getElementById('tab-content-area').appendChild(iframe);
    }));
    await page.evaluate(() => Theme.setColorTheme('rainbow'));
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'rainbow');
    await expect(page.frameLocator('#theme-test-iframe').locator('html')).toHaveAttribute('data-theme', 'rainbow');
    await page.evaluate(() => Theme.setColorTheme('sky'));
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'sky');
    await expect(page.frameLocator('#theme-test-iframe').locator('html')).toHaveAttribute('data-theme', 'sky');
    await page.evaluate(() => Theme.setColorTheme('nusantara'));
    await expect(page.locator('html')).not.toHaveAttribute('data-theme');
    await expect(page.frameLocator('#theme-test-iframe').locator('html')).not.toHaveAttribute('data-theme');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('klasskit_colorTheme'))))
      .toBe('nusantara');
  });

  test('applies Nusantara, Rainbow, and older theme IDs in the standalone app bootstrap', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('kk_mode', 'sandbox');
    });
    await page.goto('/apps/printables/domino-maker/index.html', { waitUntil: 'domcontentloaded' });
    const themes = await page.evaluate(() => {
      return ['nusantara', 'legacy', 'classic', 'rainbow', 'sky'].map(theme => {
        document.documentElement.dataset.theme = 'forest';
        window.KlassKitBootstrap.applyTheme(null, false, theme);
        return document.documentElement.getAttribute('data-theme');
      });
    });
    expect(themes).toEqual([null, 'rainbow', 'rainbow', 'rainbow', 'sky']);
  });

  test('applies Earthy, Sky, and Forest color themes with light/dark tokens', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() => {
      localStorage.setItem('kk_mode', 'sandbox');
      localStorage.setItem('klasskit_colorTheme', JSON.stringify('earthy'));
      localStorage.setItem('theme_hub', JSON.stringify('light'));
    });

    await page.goto('/hub.html', { waitUntil: 'domcontentloaded' });
    await page.addStyleTag({ content: 'body { transition: none !important; }' });
    const root = page.locator('html');
    await expect(root).toHaveAttribute('data-theme', 'earthy');
    await expect(root).not.toHaveClass(/dark/);

    const cardColors = () => page.evaluate(() => {
      const card = document.createElement('div');
      card.className = 'bg-card text-ink border-2 border-line';
      document.body.appendChild(card);
      const styles = getComputedStyle(card);
      const colors = {
        background: styles.backgroundColor,
        text: styles.color,
        border: styles.borderTopColor
      };
      card.remove();
      return colors;
    });
    expect(await cardColors()).toEqual({
      background: 'rgb(248, 244, 234)',
      text: 'rgb(43, 33, 24)',
      border: 'rgb(43, 33, 24)'
    });

    await page.evaluate(() => window.KlassKitTheme.setDark(true));
    expect(await page.locator('body').evaluate(el => getComputedStyle(el).backgroundColor))
      .toBe('rgb(18, 15, 12)');

    await page.evaluate(() => window.KlassKitTheme.setColorTheme('sky'));
    await expect(root).toHaveAttribute('data-theme', 'sky');
    expect(await page.locator('body').evaluate(el => getComputedStyle(el).backgroundColor))
      .toBe('rgb(9, 17, 30)');

    await page.evaluate(() => window.KlassKitTheme.setDark(false));
    await page.evaluate(() => window.KlassKitTheme.setColorTheme('forest'));
    await expect(root).toHaveAttribute('data-theme', 'forest');
    expect(await page.locator('body').evaluate(el => getComputedStyle(el).backgroundColor))
      .toBe('rgb(244, 241, 228)');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('klasskit_colorTheme'))))
      .toBe('forest');
  });

  test('public landing page loads cleanly', async ({ page }) => {
    test.setTimeout(60000);
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, (route) =>
      route.fulfill({ status: 200, contentType: 'text/css', body: '' })
    );

    await page.goto('/index.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).toBeVisible();
    await expect(page).toHaveTitle(/KlassKit/);
    expect(pageErrors).toEqual([]);
  });

  test('hub loads catalog, supports search shortcut, theme toggle, split screen, and timer in Sandbox mode', async ({ page }) => {
    test.setTimeout(90000);
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() => {
      localStorage.setItem('kk_mode', 'sandbox');
    });
    await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, (route) =>
      route.fulfill({ status: 200, contentType: 'text/css', body: '' })
    );

    await page.goto('/hub.html', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#hub-loading-state')).toBeHidden({ timeout: 30000 });
    await expect(page.locator('#landing-view')).toBeVisible();

    // "/" shortcut focuses search input and switches to filtered library grid
    await page.keyboard.press('/');
    const searchInput = page.locator('#search-input');
    await expect(searchInput).toBeFocused();
    await searchInput.fill('Domino');
    await expect(page.locator('#grid-library-all')).toBeVisible();
    await expect(page.locator('#grid-library-all')).toContainText('Domino Maker');

    // Theme toggle persists theme_hub (click visible desktop header toggle)
    const initialDark = await page.locator('html').evaluate(el => el.classList.contains('dark'));
    await page.locator('button[aria-label="Toggle Blackboard Mode"]').click();
    const afterToggleDark = await page.locator('html').evaluate(el => el.classList.contains('dark'));
    expect(afterToggleDark).toBe(!initialDark);

    // Open two activities into workspace tabs, open settings menu, and toggle Split Screen
    await page.evaluate(() => {
      window.GameModal.open('scoreboard');
      window.GameModal.open('scrambler');
    });
    const gameModal = page.locator('#game-modal');
    await expect(gameModal).toBeVisible();
    await expect(page.locator('#side-panel-tabs [role="tab"]')).toHaveCount(2);

    await page.locator('[data-action="toggleSettings"]').click();
    await expect(page.locator('#settings-menu')).not.toHaveClass(/pointer-events-none/);
    await page.locator('[data-action="toggleSplitScreen"]').click();
    await expect(page.locator('#tab-content-area')).toHaveClass(/split-mode/);

    // Toggle Universal Floating Timer
    await page.locator('[data-action="toggleTimer"]').click();
    await expect(page.locator('#universal-timer')).toBeVisible();

    expect(pageErrors).toEqual([]);
  });
});
