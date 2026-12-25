// KlassKit Hub — UI Helpers, Hero, StorageManager, Announcements, Recents, History & Pins

const UI = {
  updateGreeting() {
    const hour = new Date().getHours();
    let greeting = "";

    if (hour < 12) greeting = "Good Morning, Teacher!";
    else if (hour < 15) greeting = "Good Afternoon!";
    else if (hour < 18) greeting = "Almost the weekend?";
    else greeting = "Good Evening!";

    document.querySelectorAll(".greeting-display").forEach(el => {
      el.textContent = greeting;
    });

    const dateStr = new Date().toLocaleDateString("en-US", {
      weekday: "long", month: "short", day: "numeric"
    });
    const dateEl = document.getElementById("date-display");
    if (dateEl) {
      dateEl.innerHTML = `<i data-lucide="calendar" class="w-3.5 h-3.5"></i> ${dateStr}`;
    }
    document.querySelectorAll(".date-text").forEach(el => {
      el.textContent = dateStr;
    });

    this.updateDailyTip();
  },

  applyProStyles() {
    this.updateUserUI();
  },

  updateUserUI() {
    if (typeof isSandbox === 'function' && isSandbox()) {
      document.querySelectorAll('.pro-only-card, .pro-only-btn').forEach(el => el.classList.add('hidden'));
      document.getElementById('auth-admin-link')?.classList.add('hidden');
      return;
    }

    const profile = State.userProfile;
    if (!profile) {
      document.querySelectorAll('.pro-only-card, .pro-only-btn').forEach(el => el.classList.add('hidden'));
      return;
    }

    const nameEl = document.getElementById('auth-username');
    const adminLink = document.getElementById('auth-admin-link');
    const loggedIn = document.getElementById('auth-logged-in');
    const signinLink = document.getElementById('auth-signin-link');

    if (nameEl) nameEl.textContent = profile.display_name || 'Teacher';
    if (loggedIn) loggedIn.classList.remove('hidden');
    if (signinLink) signinLink.classList.add('hidden');

    // Show Admin Link and WIP apps
    if (profile.role === 'admin') {
      if (adminLink) adminLink.classList.remove('hidden');
      const wipBtn = document.getElementById('nav-wip-btn');
      if (wipBtn) wipBtn.classList.remove('hidden');
    }

    // Add Pro Badge to Name if Pro/Admin
    if (State.isPro()) {
      const editBtn = document.getElementById('auth-edit-name-btn');
      if (editBtn && nameEl && !document.getElementById('pro-badge')) {
        const badge = document.createElement('span');
        badge.id = 'pro-badge';
        badge.className = 'ml-1.5 px-1.5 py-0.5 bg-pink text-[9px] font-black text-on-pink rounded-md shadow-sm animate-pop-in';
        badge.textContent = 'PRO';
        nameEl.after(badge);
      }

      // Show pro-only cards and buttons on landing page
      document.querySelectorAll('.pro-only-card').forEach(card => {
        card.classList.remove('hidden');
      });
      document.querySelectorAll('.pro-only-btn').forEach(btn => {
        btn.classList.remove('hidden');
      });
    } else {
      // Explicitly hide pro-only elements for non-pro users
      document.querySelectorAll('.pro-only-card').forEach(card => {
        card.classList.add('hidden');
      });
      document.querySelectorAll('.pro-only-btn').forEach(btn => {
        btn.classList.add('hidden');
      });
    }
  },

  updateDailyTip() {
    const tips = [
      'Use shortcut "/" to quickly search the library!',
      'Press Alt+H to quickly return Home while in a tool.',
      'Pin your Most Used items to keep them at the top.',
      'Tap the Moon icon to switch to Dark Mode for projectors.',
      'Need focus? Hit the maximize button in the side panel for full-screen!',
      'Keep everything tidy: use the trash icon to close all running tabs.'
    ];
    // Seed random tip based on current day to act as a "Daily" tip
    const today = new Date().getDate();
    const tipIndex = today % tips.length;
    const html = `<i data-lucide="lightbulb" class="w-4 h-4 shrink-0"></i> Tip: ${tips[tipIndex]}`;
    document.querySelectorAll('#daily-tip, .daily-tip-text').forEach(el => {
      el.innerHTML = html;
    });
  },

  showError(message) {
    this.hideLoading();
    document.querySelectorAll('.section-view').forEach(v => { v.style.display = 'none'; });
    const errorState = document.getElementById('hub-error-state');
    const errorMsg = document.getElementById('hub-error-message');
    if (errorMsg) errorMsg.textContent = message || 'Failed to load activities. Please refresh the page.';
    if (errorState) errorState.classList.remove('hidden');
    Utils.refreshIcons(errorState);
  },

  showLoading() {
    const loadingState = document.getElementById('hub-loading-state');
    const errorState = document.getElementById('hub-error-state');
    if (errorState) errorState.classList.add('hidden');
    if (loadingState) loadingState.classList.remove('hidden');
  },

  hideLoading() {
    const loadingState = document.getElementById('hub-loading-state');
    if (loadingState) loadingState.classList.add('hidden');
  },

  syncDrawerBackdrop() {
    const backdrop = document.getElementById('drawer-backdrop');
    if (!backdrop) return;
    const annOpen = !document.getElementById('notification-panel')?.classList.contains('translate-x-full');
    const histOpen = !document.getElementById('history-panel')?.classList.contains('translate-x-full');
    backdrop.classList.toggle('active', annOpen || histOpen);
  },

  closeAllDrawers(restoreFocus = true) {
    Announcements?.togglePanel?.(false, restoreFocus);
    HistoryManager?.togglePanel?.(false, restoreFocus);
    this.syncDrawerBackdrop();
  },

  _focusReturnMap: new Map(),

  rememberFocus(containerId) {
    const activeEl = document.activeElement;
    const container = document.getElementById(containerId);
    if (activeEl && activeEl !== document.body && (!container || !container.contains(activeEl))) {
      this._focusReturnMap.set(containerId, activeEl);
    }
  },

  restoreFocus(containerId, fallbackEl = null) {
    const savedEl = this._focusReturnMap.get(containerId);
    this._focusReturnMap.delete(containerId);
    const target = (savedEl && savedEl.isConnected && savedEl.offsetParent !== null) ? savedEl : fallbackEl;
    if (target && typeof target.focus === 'function') {
      requestAnimationFrame(() => target.focus());
    }
  },

  toggleModal(modalId, show) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    const wasHidden = modal.classList.contains('hidden');
    if (show && wasHidden) this.rememberFocus(modalId);

    modal.style.display = '';
    modal.classList.toggle('hidden', !show);
    modal.setAttribute('aria-hidden', String(!show));
    if (modalId === 'game-modal') {
      document.body.style.overflow = show ? 'hidden' : '';
      document.body.classList.toggle('game-modal-open', show);
      if (show) {
        if (typeof MobileUI !== 'undefined') MobileUI.closeSidebar();
        this.closeAllDrawers(false);
      }
    }
    if (show && modalId === 'ann-detail-modal') {
      requestAnimationFrame(() => modal.querySelector('button')?.focus());
    }
    if (!show && !wasHidden) {
      this.restoreFocus(modalId);
    }
  },

  _focusHintShown: false,

  toggleFocus() {
    AudioEngine.click();
    const isEntering = document.body.classList.toggle('focus-mode');

    if (isEntering && !this._focusHintShown) {
      this._focusHintShown = true;
      this.showToast('Focus Mode active — press Esc or top-left button to exit', 'info', 2800);
    }

    // Attempt to resize or trigger a window resize event so games adapt
    setTimeout(() => {
      window.dispatchEvent(new Event('resize'));
    }, 300);
  },

  toggleSettings() {
    AudioEngine.click();
    const menu = document.getElementById('settings-menu');
    const container = document.getElementById('settings-container');
    if (!menu || !container) return;

    const isClosed = menu.classList.contains('opacity-0');

    menu.classList.toggle('opacity-0', !isClosed);
    menu.classList.toggle('pointer-events-none', !isClosed);
    menu.classList.toggle('translate-y-4', !isClosed);
    menu.classList.toggle('translate-y-0', isClosed);

    const toggleBtn = container.querySelector('[data-action="toggleSettings"]');
    if (toggleBtn) toggleBtn.setAttribute('aria-expanded', String(isClosed));

    const icon = container.querySelector('[data-action="toggleSettings"] svg, [data-action="toggleSettings"] i');
    if (icon) icon.classList.toggle('rotate-90', isClosed);
  },

  showToast(message, type = 'warning', duration = 3000) {
    const existingToast = document.querySelector('.toast');
    if (existingToast) existingToast.remove();

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
    toast.setAttribute('aria-live', type === 'error' ? 'assertive' : 'polite');
    toast.setAttribute('aria-atomic', 'true');

    const iconMap = {
      warning: 'alert-triangle',
      info: 'info',
      success: 'check-circle',
      error: 'x-circle'
    };

    toast.innerHTML = `
      <i data-lucide="${iconMap[type] || 'info'}" class="w-5 h-5" aria-hidden="true"></i>
      <span>${Utils.escapeHtml(message)}</span>
    `;

    document.body.appendChild(toast);
    Utils.refreshIcons(toast);

    setTimeout(() => toast.classList.add('show'), 10);

    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 300);
    }, duration);
  },

  /**
   * Spatial Expansion Animation: Opens modal from the clicked element's position
   */
  animateModalOpen(element, modalId) {
    const modal = document.getElementById(modalId);
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!modal || !element || reducedMotion) {
      this.toggleModal(modalId, true);
      return;
    }

    if (modal.classList.contains('hidden')) {
      this.rememberFocus(modalId);
    }

    const rect = element.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    modal.style.display = 'block';
    modal.classList.remove('hidden');
    modal.setAttribute('aria-hidden', 'false');
    modal.style.clipPath = `circle(0% at ${centerX}px ${centerY}px)`;
    modal.style.opacity = '0';
    modal.style.transition = 'clip-path 0.5s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.3s ease-out';

    // Force reflow
    modal.offsetHeight;

    modal.style.clipPath = `circle(150% at ${centerX}px ${centerY}px)`;
    modal.style.opacity = '1';

    document.body.style.overflow = 'hidden';
    if (modalId === 'game-modal') {
      document.body.classList.add('game-modal-open');
      if (typeof MobileUI !== 'undefined') MobileUI.closeSidebar();
      this.closeAllDrawers(false);
    }

    setTimeout(() => {
      modal.style.display = '';
      modal.style.clipPath = '';
      modal.style.transition = '';
    }, 600);
  }
};

// --- HERO BANNER ---
const Hero = {
  headings: [
    "Let's start teaching",
    "Ready to inspire?",
    "Make learning fun",
    "Time to teach!",
    "Spark curiosity today",
    "Learning starts here",
    "Build great lessons"
  ],

  updateHeading() {
    const el = document.getElementById('hero-heading');
    if (!el) return;
    const today = new Date().getDate();
    el.textContent = this.headings[today % this.headings.length];
  },

  updateStats() {
    const active = State.games.filter(g => {
      if (g.active === false) return false;
      if (g.pro && !State.isPro()) return false;
      if (g.adminOnly && !State.isAdmin()) return false;
      return true;
    });
    const tools = active.filter(g => g.category === 'tool').length;
    const printables = active.filter(g => g.category === 'printable').length;
    const games = active.filter(g => g.category === 'game').length;
    const workshop = active.filter(g => g.category === 'workshop').length;
    const worlds = active.filter(g => g.category === 'world').length;
    const activities = tools + printables + games + workshop + worlds;
    const pinned = PinnedGames.get().filter(id => {
      const game = State.getGameById(id);
      if (!game) return false;
      if ((game.pro && !State.isPro()) || (game.adminOnly && !State.isAdmin())) return false;
      return true;
    }).length;

    const toolsEl = document.getElementById('stat-tools');
    const printablesEl = document.getElementById('stat-printables');
    const gamesEl = document.getElementById('stat-games');
    const workshopEl = document.getElementById('stat-workshop');
    const worldsEl = document.getElementById('stat-worlds');
    const pinnedEl = document.getElementById('stat-pinned');

    if (toolsEl) toolsEl.textContent = tools;
    if (printablesEl) printablesEl.textContent = printables;
    if (gamesEl) gamesEl.textContent = games;
    if (workshopEl) workshopEl.textContent = workshop;
    if (worldsEl) worldsEl.textContent = worlds;
    if (pinnedEl) pinnedEl.textContent = pinned;

    document.querySelectorAll('[data-stat="tools"]').forEach(el => { el.textContent = tools; });
    document.querySelectorAll('[data-stat="printables"]').forEach(el => { el.textContent = printables; });
    document.querySelectorAll('[data-stat="games"]').forEach(el => { el.textContent = games; });
    document.querySelectorAll('[data-stat="workshop"]').forEach(el => { el.textContent = workshop; });
    document.querySelectorAll('[data-stat="worlds"]').forEach(el => { el.textContent = worlds; });
    document.querySelectorAll('[data-stat="activities"]').forEach(el => { el.textContent = activities; });

    document.querySelectorAll('[data-skill-query]').forEach(el => {
      const q = (el.dataset.skillQuery || '').toLowerCase();
      if (!q) return;
      const count = active.filter(g =>
        g.category !== 'myspace' &&
        g.category !== 'under-construction' &&
        (
          g.title.toLowerCase().includes(q) ||
          g.description.toLowerCase().includes(q) ||
          g.tags?.some(t => t.toLowerCase().includes(q))
        )
      ).length;
      const badge = el.querySelector('[data-skill-count]');
      if (badge) badge.textContent = `${count} ${count === 1 ? 'app' : 'apps'}`;
    });
  },

  updateContinueBtn() {
    const btns = document.querySelectorAll('.continue-btn');
    const recentIds = RecentGames.get();

    if (recentIds.length === 0) {
      btns.forEach(btn => btn.classList.add('hidden'));
      this.renderQuickShelf();
      return;
    }

    const lastGame = State.getGameById(recentIds[0]);
    if (!lastGame) {
      btns.forEach(btn => btn.classList.add('hidden'));
      this.renderQuickShelf();
      return;
    }

    // Privilege check: don't show continue for restricted apps
    if ((lastGame.pro && !State.isPro()) || (lastGame.adminOnly && !State.isAdmin())) {
      btns.forEach(btn => btn.classList.add('hidden'));
      this.renderQuickShelf();
      return;
    }

    btns.forEach(btn => {
      btn.classList.remove('hidden');
      btn.dataset.param = lastGame.id;
      const label = btn.querySelector('.continue-label');
      if (label) label.textContent = `Continue: ${lastGame.title}`;
    });

    this.renderQuickShelf();
  },

  renderQuickShelf() {
    const shelf = document.getElementById('landing-quick-shelf');
    const grid = document.getElementById('landing-quick-shelf-grid');
    if (!shelf || !grid) return;

    const isAllowed = (game) => {
      if (!game || game.active === false) return false;
      if (game.pro && !State.isPro()) return false;
      if (game.adminOnly && !State.isAdmin()) return false;
      return true;
    };

    const pinnedIds = (typeof PinnedGames !== 'undefined' ? PinnedGames.get() : []);
    const recentIds = (typeof RecentGames !== 'undefined' ? RecentGames.get() : []);
    const pinnedSet = new Set(pinnedIds);

    const seen = new Set();
    const items = [];
    for (const id of [...pinnedIds, ...recentIds]) {
      if (seen.has(id)) continue;
      const game = State.getGameById(id);
      if (!isAllowed(game)) continue;
      seen.add(id);
      items.push({ game, isPinned: pinnedSet.has(id) });
      if (items.length >= 8) break;
    }

    if (items.length === 0) {
      shelf.classList.add('hidden');
      grid.innerHTML = '';
      return;
    }

    const validSlots = new Set(['pink', 'orange', 'green', 'blue']);
    const categoryLabels = {
      tool: 'Tool',
      printable: 'Printable',
      game: 'Game',
      workshop: 'Workshop',
      world: 'World',
      myspace: 'My Space'
    };

    grid.innerHTML = items.map(({ game, isPinned }) => {
      const baseColor = String(game.color || 'text-blue').replace('text-', '').split('-')[0];
      const slot = validSlots.has(baseColor) ? baseColor : 'blue';
      const safeId = Utils.escapeHtml(game.id);
      const safeTitle = Utils.escapeHtml(game.title);
      const catLabel = Utils.escapeHtml(categoryLabels[game.category] || 'Activity');
      const iconMarkup = Utils.renderAppIcon(
        game,
        game.iconImage ? 'w-7 h-7 object-contain' : `w-5 h-5 text-${slot}-ink`
      );
      return `
        <button type="button" class="lp-shelf-tile" data-action="openGame" data-param="${safeId}" aria-label="Launch ${safeTitle}">
          <span class="lp-shelf-icon bg-${slot}/15 text-${slot}-ink">${iconMarkup}</span>
          <span class="lp-shelf-body">
            <span class="lp-shelf-title">${safeTitle}</span>
            <span class="lp-shelf-meta">${catLabel}${isPinned ? ' &middot; Pinned' : ' &middot; Recent'}</span>
          </span>
          ${isPinned ? '<span class="lp-shelf-pin" aria-hidden="true"><i data-lucide="pin" class="w-3.5 h-3.5"></i></span>' : ''}
        </button>
      `;
    }).join('');

    shelf.classList.remove('hidden');
    Utils.refreshIcons(shelf);
  },

  surpriseMe(category = null) {
    AudioEngine.click();
    const scoped = ['tool', 'printable', 'game', 'workshop', 'world'].includes(category);
    const active = State.games.filter(g => {
      if (g.active === false) return false;
      if (g.pro && !State.isPro()) return false;
      if (g.adminOnly && !State.isAdmin()) return false;
      if (scoped && g.category !== category) return false;
      return true;
    });
    if (active.length === 0) return;
    const random = active[Math.floor(Math.random() * active.length)];
    GameModal.open(random.id);
  },

  init() {
    this.updateHeading();
    this.updateStats();
    this.updateContinueBtn();
    Announcements.init();
    StorageManager.init();
    HistoryManager.init();
    MostUsedApps.init();
    UserReviewPrompt.init();
  }
};

// --- STORAGE MANAGER ---
const StorageManager = {
  async init() {
    const user = await getUser();
    if (!user) return;

    document.getElementById('storage-badge')?.classList.remove('hidden');
    await this.update();
  },

  async update() {
    try {
      const usage = await getUserStorageUsage();
      this.render(usage);
      
      // Quota check (80%) - skip for sandbox
      if (!usage.isSandbox && usage.percent >= 80) {
        const lastWarned = localStorage.getItem('kk_quota_warned_at');
        const now = Date.now();
        // Warn once every 24h
        if (!lastWarned || (now - parseInt(lastWarned)) > 24 * 60 * 60 * 1000) {
          UI.showToast(`Picture storage is ${usage.percent}% full. Try removing old pictures you no longer need.`, 'warning', 5000);
          localStorage.setItem('kk_quota_warned_at', now.toString());
        }
      }
    } catch (err) {
      console.warn('[StorageManager] Update error:', err);
    }
  },

  render(usage) {
    const textEl = document.getElementById('storage-text');
    const barEl = document.getElementById('storage-bar');
    if (!textEl || !barEl) return;

    if (usage.isSandbox) {
        textEl.textContent = `${usage.percent}% used on this device`;
        barEl.style.width = `${usage.percent}%`;
        barEl.classList.remove('bg-blue', 'bg-orange', 'bg-red-500');
        barEl.classList.add('bg-line-muted');
    } else {
        textEl.textContent = `${usage.percent}% used`;
        barEl.style.width = `${usage.percent}%`;
        
        // Dynamic Color Triage
        barEl.classList.remove('bg-blue', 'bg-orange', 'bg-pink', 'bg-line-muted', 'bg-slate-300', 'bg-green');
        if (usage.percent >= 85) {
          barEl.classList.add('bg-pink');
        } else if (usage.percent >= 60) {
          barEl.classList.add('bg-orange');
        } else {
          barEl.classList.add('bg-green');
        }
    }
  }
};

// --- ONE-TIME USER REVIEW PROMPT (> 15 DISTINCT APPS) ---
const UserReviewPrompt = {
  STORAGE_KEY: 'kk_review_prompt_done',
  MIN_APPS_EXCLUSIVE: 15, // triggers at 16+
  OPEN_DELAY_MS: 2500,
  RATING_LABELS: {
    0: 'Tap a star to rate',
    1: 'Needs work',
    2: 'Fair',
    3: 'Good',
    4: 'Great',
    5: 'Love it!'
  },
  BLOCKING_MODALS: [
    'game-modal',
    'hub-settings-modal',
    'bug-report-modal',
    'ann-detail-modal',
    'display-name-modal',
    'shortcuts-modal',
    'media-manager-modal',
    'confirm-modal',
    'input-popup',
    'universalInputModal'
  ],

  _initialized: false,
  _bound: false,
  _selectedRating: 0,
  _hoveredRating: 0,
  _appsUsedCount: 0,
  _submitting: false,
  _timerId: null,

  _userId: null,
  _status: null, // null | 'submitted' | 'dismissed'
  _openedManually: false,

  _storageKey() {
    return this._userId ? `${this.STORAGE_KEY}_${this._userId}` : this.STORAGE_KEY;
  },

  _getLocalState() {
    try {
      const val = localStorage.getItem(this._storageKey());
      if (val === 'submitted' || val === 'dismissed') return val;
      if (val === '1') return 'done';
      return null;
    } catch (_) {
      return null;
    }
  },

  _isDoneLocally() {
    return this._getLocalState() !== null;
  },

  _markDoneLocally(state = 'dismissed') {
    try {
      const value = state === 'submitted' ? 'submitted' : 'dismissed';
      localStorage.setItem(this._storageKey(), value);
    } catch (_) { /* ignore storage quota */ }
  },

  async _ensureUser() {
    if (typeof isSandbox === 'function' && isSandbox()) return null;
    if (typeof getUser !== 'function') return null;
    const user = await getUser();
    if (!user || user.is_sandbox) return null;
    this._userId = user.id || null;
    return user;
  },

  _syncHeaderButton() {
    const submitted = this._status === 'submitted';
    document.querySelectorAll('.hub-review-btn').forEach((btn) => {
      const label = submitted ? 'Review submitted — Thank you!' : 'Leave a Review';
      btn.setAttribute('title', label);
      btn.setAttribute('aria-label', label);
      const icon = btn.querySelector('svg, i');
      if (icon) {
        icon.classList.toggle('text-orange', submitted);
        icon.classList.toggle('text-ink-muted', !submitted && btn.id === 'hub-review-btn');
        if (icon.tagName && icon.tagName.toLowerCase() === 'svg') {
          icon.setAttribute('fill', submitted ? 'currentColor' : 'none');
        }
      }
      const span = btn.querySelector('span');
      if (span) span.textContent = submitted ? 'Review Sent' : 'Leave a Review';
    });
  },

  _computeAppsUsedCount(cloudCount = 0) {
    const safeCloud = Math.max(0, Number(cloudCount) || 0);
    if (typeof HistoryManager !== 'undefined' && HistoryManager.historyMap.size === 0) {
      HistoryManager.loadLocalHistory?.();
    }
    const localCount = (typeof HistoryManager !== 'undefined' && HistoryManager.historyMap)
      ? HistoryManager.historyMap.size
      : 0;
    return Math.max(safeCloud, localCount);
  },

  _isAnyBlockingModalOpen() {
    return this.BLOCKING_MODALS.some((id) => {
      const el = document.getElementById(id);
      if (!el) return false;
      if (el.classList.contains('hidden')) return false;
      if (el.style && el.style.display === 'none') return false;
      return el.getAttribute('aria-hidden') !== 'true';
    });
  },

  async init() {
    if (this._initialized) return;
    this._initialized = true;
    this._bindEvents();

    if (typeof isSandbox === 'function' && isSandbox()) return;
    if (typeof getMyReviewStatus !== 'function') return;

    try {
      const user = await this._ensureUser();
      if (!user) return;

      const localState = this._getLocalState();
      if (localState === 'submitted' || localState === 'dismissed') {
        this._status = localState;
        this._syncHeaderButton();
        return;
      }
      if (localState === 'done') {
        this._syncHeaderButton();
        return;
      }

      const res = await getMyReviewStatus();
      if (!res || res.status === 'unauthenticated') return;

      if (res.status === 'submitted' || res.status === 'dismissed') {
        this._status = res.status;
        this._markDoneLocally(res.status);
        this._syncHeaderButton();
        return;
      }

      if (typeof HistoryManager !== 'undefined' && HistoryManager._initPromise) {
        await HistoryManager._initPromise.catch(() => {});
      }
      this._appsUsedCount = this._computeAppsUsedCount(res.cloud_apps_count);
      if (this._appsUsedCount <= this.MIN_APPS_EXCLUSIVE) return;

      this._scheduleOpen();
    } catch (err) {
      console.warn('[UserReviewPrompt] Eligibility check failed:', err);
    }
  },

  _scheduleOpen(delayMs = this.OPEN_DELAY_MS, retriesLeft = 3) {
    if (this._timerId) clearTimeout(this._timerId);
    this._timerId = setTimeout(() => {
      this._timerId = null;
      if (this._isDoneLocally()) return;
      if (this._status === 'submitted' || this._status === 'dismissed') return;
      if (this._isAnyBlockingModalOpen()) {
        if (retriesLeft > 0) {
          this._scheduleOpen(10000, retriesLeft - 1);
        }
        return;
      }
      this.open({ manual: false });
    }, delayMs);
  },

  _bindEvents() {
    if (this._bound) return;
    const modal = document.getElementById('user-review-modal');
    if (!modal) return;
    this._bound = true;

    // Focus trap inside modal dialog
    modal.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab' || modal.classList.contains('hidden')) return;
      const focusable = Array.from(modal.querySelectorAll(
        'button:not([disabled]), textarea:not([disabled]), input:not([disabled]), a[href], select:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )).filter((el) => el.offsetParent !== null && !el.closest('[aria-hidden="true"]'));
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first || !modal.contains(document.activeElement)) {
          e.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || !modal.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    });

    const starsWrap = document.getElementById('user-review-stars');
    if (starsWrap) {
      starsWrap.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-star]');
        if (!btn) return;
        this.setRating(Number(btn.dataset.star));
      });

      starsWrap.addEventListener('mouseover', (e) => {
        const btn = e.target.closest('button[data-star]');
        if (!btn) return;
        this._hoveredRating = Number(btn.dataset.star);
        this._renderStars();
      });

      starsWrap.addEventListener('mouseleave', () => {
        this._hoveredRating = 0;
        this._renderStars();
      });

      starsWrap.addEventListener('keydown', (e) => {
        let next = null;
        if (e.key === 'Home') {
          next = 1;
        } else if (e.key === 'End') {
          next = 5;
        } else if (['ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown'].includes(e.key)) {
          const delta = (e.key === 'ArrowRight' || e.key === 'ArrowUp') ? 1 : -1;
          const base = this._selectedRating || (delta > 0 ? 0 : 6);
          next = Math.min(5, Math.max(1, base + delta));
        }
        if (next === null) return;
        e.preventDefault();
        this.setRating(next);
        starsWrap.querySelector(`button[data-star="${next}"]`)?.focus();
      });
    }

    const commentEl = document.getElementById('user-review-comment');
    const countEl = document.getElementById('user-review-char-count');
    if (commentEl && countEl) {
      commentEl.addEventListener('input', () => {
        countEl.textContent = `${commentEl.value.length}/1000`;
      });
    }
  },

  setRating(stars) {
    const val = Math.round(Number(stars));
    if (!Number.isInteger(val) || val < 1 || val > 5) return;
    this._selectedRating = val;
    this._hoveredRating = 0;
    this._setError('');
    this._renderStars();
    if (typeof AudioEngine !== 'undefined' && AudioEngine.click) {
      AudioEngine.click();
    }
    const submitBtn = document.getElementById('user-review-submit');
    if (submitBtn) submitBtn.disabled = false;
  },

  _renderStars() {
    const active = this._hoveredRating || this._selectedRating;
    const tabTarget = this._selectedRating || 1;
    const starsWrap = document.getElementById('user-review-stars');
    if (starsWrap) {
      starsWrap.querySelectorAll('button[data-star]').forEach((btn) => {
        const val = Number(btn.dataset.star);
        const lit = val <= active;
        btn.setAttribute('aria-checked', String(val === this._selectedRating));
        btn.setAttribute('tabindex', val === tabTarget ? '0' : '-1');
        btn.classList.toggle('text-orange', lit);
        btn.classList.toggle('text-ink-muted/40', !lit);
        const svg = btn.querySelector('svg');
        if (svg) {
          svg.setAttribute('fill', lit ? 'currentColor' : 'none');
        }
      });
    }
    const labelEl = document.getElementById('user-review-rating-label');
    if (labelEl) {
      labelEl.textContent = this.RATING_LABELS[active] || this.RATING_LABELS[0];
    }
  },

  _setError(msg) {
    const errEl = document.getElementById('user-review-error');
    if (!errEl) return;
    errEl.textContent = msg || '';
    errEl.classList.toggle('hidden', !msg);
  },

  async openManual() {
    if (typeof MobileUI !== 'undefined') MobileUI.closeSidebar();
    if (typeof AudioEngine !== 'undefined' && AudioEngine.click) {
      AudioEngine.click();
    }

    const user = await this._ensureUser();
    if (!user) {
      UI.showToast('Please sign in to leave a review.', 'warning');
      return;
    }

    if (this._timerId) {
      clearTimeout(this._timerId);
      this._timerId = null;
    }

    if (this._status === null && typeof getMyReviewStatus === 'function') {
      try {
        const res = await getMyReviewStatus();
        if (res?.status === 'submitted' || res?.status === 'dismissed') {
          this._status = res.status;
          this._markDoneLocally(res.status);
          this._syncHeaderButton();
        }
        this._appsUsedCount = Math.max(this._appsUsedCount, this._computeAppsUsedCount(res?.cloud_apps_count));
      } catch (err) {
        console.warn('[UserReviewPrompt] Status check failed:', err);
      }
    } else if (this._appsUsedCount === 0) {
      this._appsUsedCount = this._computeAppsUsedCount(0);
    }

    if (this._status === 'submitted') {
      this._syncHeaderButton();
      UI.showToast("Thanks! You've already submitted your review.", 'info');
      return;
    }

    this.open({ manual: true });
  },

  open({ manual = false } = {}) {
    if (!manual && (this._isDoneLocally() || this._status === 'submitted' || this._status === 'dismissed')) {
      return;
    }
    const modal = document.getElementById('user-review-modal');
    if (!modal || !modal.classList.contains('hidden')) return;

    this._openedManually = manual;
    this._bindEvents();
    this._selectedRating = 0;
    this._hoveredRating = 0;
    this._submitting = false;
    this._setError('');

    const subtitleEl = document.getElementById('user-review-subtitle');
    if (subtitleEl) {
      if (this._appsUsedCount > this.MIN_APPS_EXCLUSIVE) {
        subtitleEl.textContent = `You've used ${this._appsUsedCount} apps — share a quick rating`;
      } else {
        subtitleEl.textContent = 'Share a quick rating for KlassKit';
      }
    }

    const commentEl = document.getElementById('user-review-comment');
    const countEl = document.getElementById('user-review-char-count');
    if (commentEl) commentEl.value = '';
    if (countEl) countEl.textContent = '0/1000';

    const submitBtn = document.getElementById('user-review-submit');
    if (submitBtn) {
      submitBtn.disabled = true;
      const label = submitBtn.querySelector('span');
      if (label) label.textContent = 'Submit Review';
    }

    UI.rememberFocus('user-review-modal');
    modal.classList.remove('hidden');
    modal.setAttribute('aria-hidden', 'false');
    Utils.refreshIcons(modal);
    this._renderStars();

    requestAnimationFrame(() => {
      modal.querySelector('button[data-star="1"]')?.focus();
    });
  },

  async dismiss() {
    if (this._submitting) return;
    if (this._timerId) {
      clearTimeout(this._timerId);
      this._timerId = null;
    }

    const modal = document.getElementById('user-review-modal');
    const wasVisible = !!modal && !modal.classList.contains('hidden');
    if (modal) {
      modal.classList.add('hidden');
      modal.setAttribute('aria-hidden', 'true');
    }
    if (wasVisible) UI.restoreFocus('user-review-modal');

    const alreadyTerminal = this._status === 'submitted' || this._status === 'dismissed';
    if (!alreadyTerminal) {
      this._status = 'dismissed';
      if (!this._userId) {
        await this._ensureUser().catch(() => null);
      }
      this._markDoneLocally('dismissed');
      if (typeof dismissUserReviewPrompt === 'function') {
        try {
          await dismissUserReviewPrompt(this._appsUsedCount);
        } catch (err) {
          console.warn('[UserReviewPrompt] Dismiss sync failed:', err);
        }
      }
    }
    this._openedManually = false;
  },

  async submit() {
    if (this._submitting) return;
    if (this._selectedRating < 1 || this._selectedRating > 5) {
      this._setError('Please pick a star rating from 1 to 5.');
      return;
    }
    if (typeof submitUserReview !== 'function') {
      this._setError('Unable to submit right now. Please try again later.');
      return;
    }

    const commentEl = document.getElementById('user-review-comment');
    const submitBtn = document.getElementById('user-review-submit');
    const labelEl = submitBtn?.querySelector('span');

    this._submitting = true;
    if (this._timerId) {
      clearTimeout(this._timerId);
      this._timerId = null;
    }
    this._setError('');
    if (submitBtn) submitBtn.disabled = true;
    if (labelEl) labelEl.textContent = 'Submitting…';

    try {
      if (!this._userId) {
        await this._ensureUser().catch(() => null);
      }
      const res = await submitUserReview({
        rating: this._selectedRating,
        comment: commentEl ? commentEl.value : '',
        appsUsedCount: this._appsUsedCount
      });

      if (res && res.recorded === false && res.status === 'dismissed') {
        console.warn('[UserReviewPrompt] DB rejected upgrading dismissed row. Re-run supabase/sql/phase18_user_reviews.sql.');
        this._setError('Could not save your review right now. Please try again later.');
        if (submitBtn) submitBtn.disabled = false;
        if (labelEl) labelEl.textContent = 'Submit Review';
        return;
      }

      this._status = 'submitted';
      this._markDoneLocally('submitted');
      this._syncHeaderButton();
      this._openedManually = false;

      const modal = document.getElementById('user-review-modal');
      if (modal) {
        modal.classList.add('hidden');
        modal.setAttribute('aria-hidden', 'true');
      }
      UI.restoreFocus('user-review-modal');
      if (typeof AudioEngine !== 'undefined' && AudioEngine.click) {
        AudioEngine.click();
      }
      const message = (res && res.recorded === false && res.status === 'submitted')
        ? "Thanks! You've already submitted your review."
        : 'Thank you for reviewing KlassKit!';
      UI.showToast(message, res?.recorded === false ? 'info' : 'success');
    } catch (err) {
      console.warn('[UserReviewPrompt] Submit failed:', err);
      this._setError(err?.message || 'Could not save your review. Please try again.');
      if (submitBtn) submitBtn.disabled = false;
      if (labelEl) labelEl.textContent = 'Submit Review';
    } finally {
      this._submitting = false;
    }
  }
};

// --- MOST USED APPS (GLOBAL KLASSKIT SNAPSHOT) ---
const MostUsedApps = {
  maxItems: 10,
  _rows: [],
  _fallbackCaptured: false,
  _fallbackHtml: '',

  isCollapsed() {
    return Storage.get(CONFIG.storageKeys.mostUsedCollapsed, false);
  },

  toggleCollapse() {
    const collapsed = !this.isCollapsed();
    Storage.set(CONFIG.storageKeys.mostUsedCollapsed, collapsed);
    this.renderLibrary();
    AudioEngine.click();
  },

  getVisibleItems(rows = this._rows) {
    if (!Array.isArray(rows)) return [];
    const isPro = State.isPro();
    const isAdmin = State.isAdmin();
    const items = [];
    for (const row of rows) {
      const game = State.getGameById(row?.canonical_tool);
      if (!game) continue;
      if (game.active === false) continue;
      if (game.pro && !isPro) continue;
      if (game.adminOnly && !isAdmin) continue;
      items.push({ game });
      if (items.length >= this.maxItems) break;
    }
    return items;
  },

  buildTilesHtml(items) {
    const validSlots = new Set(['pink', 'orange', 'green', 'blue']);
    return items.map(({ game }, idx) => {
      const baseColor = String(game.color || 'text-blue').replace('text-', '').split('-')[0];
      const slot = validSlots.has(baseColor) ? baseColor : 'blue';
      const rankLabel = `#${idx + 1}`;
      const safeId = Utils.escapeHtml(game.id);
      const safeTitle = Utils.escapeHtml(game.title);
      const iconMarkup = Utils.renderAppIcon(
        game,
        game.iconImage ? 'w-8 h-8 xl:w-9 xl:h-9' : `w-5 h-5 text-${slot}-ink`
      );
      return `
        <div class="lp-used-tile" data-action="openGame" data-param="${safeId}" role="button" tabindex="0"
          aria-label="Launch ${safeTitle} (Rank ${idx + 1})">
          <div class="lp-used-top">
            <div class="lp-used-icon bg-${slot}/15 text-${slot}-ink">
              ${iconMarkup}
            </div>
            <span class="lp-used-size">${rankLabel}</span>
          </div>
          <span class="lp-used-name">${safeTitle}</span>
        </div>
      `;
    }).join('');
  },

  captureFallback() {
    if (this._fallbackCaptured) return;
    const gallery = document.getElementById('landing-featured-gallery');
    if (gallery) {
      this._fallbackHtml = gallery.innerHTML;
      this._fallbackCaptured = true;
    }
  },

  restoreFallback() {
    const card = document.getElementById('landing-featured-card');
    const iconEl = document.getElementById('landing-featured-icon');
    const titleEl = document.getElementById('landing-featured-title');
    const badgeEl = document.getElementById('landing-featured-badge');
    const galleryEl = document.getElementById('landing-featured-gallery');
    if (!card || !galleryEl || !this._fallbackCaptured) return;

    if (iconEl) iconEl.innerHTML = '<i data-lucide="heart" class="w-4 h-4"></i>';
    if (titleEl) titleEl.textContent = 'Teacher Favourites';
    if (badgeEl) badgeEl.textContent = 'Most launched';
    galleryEl.className = 'lp-gallery';
    galleryEl.innerHTML = this._fallbackHtml;
    card.dataset.mode = 'fallback';
    Utils.refreshIcons(card);
  },

  async init({ forceRefresh = false } = {}) {
    this.captureFallback();
    if (typeof getGlobalMostUsedApps !== 'function') return;

    try {
      const rows = await getGlobalMostUsedApps({ limit: 20, forceRefresh });
      this.render(rows);
    } catch (err) {
      console.warn('[MostUsedApps] Failed to load:', err);
      this._rows = [];
      this.restoreFallback();
      this.renderLibrary();
    }
  },

  render(rows = []) {
    this._rows = Array.isArray(rows) ? rows : [];
    const items = this.getVisibleItems(this._rows);

    const card = document.getElementById('landing-featured-card');
    const iconEl = document.getElementById('landing-featured-icon');
    const titleEl = document.getElementById('landing-featured-title');
    const badgeEl = document.getElementById('landing-featured-badge');
    const galleryEl = document.getElementById('landing-featured-gallery');

    if (card && galleryEl) {
      if (items.length === 0) {
        this.restoreFallback();
      } else {
        if (iconEl) iconEl.innerHTML = '<i data-lucide="trophy" class="w-4 h-4"></i>';
        if (titleEl) titleEl.textContent = 'Teacher Favourites';
        if (badgeEl) badgeEl.textContent = 'KlassKit Teacher Favorite';
        galleryEl.className = 'lp-gallery lp-gallery--used';
        card.dataset.mode = 'global-rankings';
        galleryEl.innerHTML = this.buildTilesHtml(items);
        Utils.refreshIcons(card);
      }
    }

    this.renderLibrary(items);
  },

  renderLibrary(precomputedItems = null) {
    const section = document.getElementById('most-used-library-section');
    const list = document.getElementById('most-used-library-list');
    const badge = document.getElementById('most-used-library-badge');
    const toggleBtn = document.getElementById('most-used-toggle-btn');
    if (!section || !list) return;

    const items = Array.isArray(precomputedItems) ? precomputedItems : this.getVisibleItems(this._rows);
    if (items.length === 0) {
      section.classList.add('hidden');
      list.innerHTML = '';
      if (badge) badge.textContent = '0';
      return;
    }

    const collapsed = this.isCollapsed();
    section.classList.remove('hidden');
    if (badge) badge.textContent = String(items.length);
    list.classList.toggle('hidden', collapsed);
    list.innerHTML = collapsed ? '' : this.buildTilesHtml(items);

    if (toggleBtn) {
      toggleBtn.setAttribute('aria-expanded', String(!collapsed));
      toggleBtn.innerHTML = `<i data-lucide="${collapsed ? 'chevron-down' : 'chevron-up'}" class="w-4 h-4"></i>`;
    }

    Utils.refreshIcons(section);
  }
};

// --- ANNOUNCEMENTS ---
const Announcements = {
  list: [],

  TYPE_STYLES: {
    info:    { icon: 'info',           text: 'text-blue-ink',   bg: 'bg-blue',   on: 'text-on-blue',   iconBox: 'bg-on-blue/15 border-on-blue/30',     softBox: 'bg-blue/10 text-blue-ink border-blue/20' },
    update:  { icon: 'sparkles',       text: 'text-green-ink',  bg: 'bg-green',  on: 'text-on-green',  iconBox: 'bg-on-green/15 border-on-green/30',   softBox: 'bg-green/10 text-green-ink border-green/20' },
    feature: { icon: 'sparkles',       text: 'text-green-ink',  bg: 'bg-green',  on: 'text-on-green',  iconBox: 'bg-on-green/15 border-on-green/30',   softBox: 'bg-green/10 text-green-ink border-green/20' },
    alert:   { icon: 'alert-triangle', text: 'text-orange-ink', bg: 'bg-orange', on: 'text-on-orange', iconBox: 'bg-on-orange/15 border-on-orange/30', softBox: 'bg-orange/10 text-orange-ink border-orange/20' },
    warning: { icon: 'alert-triangle', text: 'text-pink-ink',   bg: 'bg-pink',   on: 'text-on-pink',   iconBox: 'bg-on-pink/15 border-on-pink/30',     softBox: 'bg-pink/10 text-pink-ink border-pink/20' }
  },

  async init() {
    await this.fetch();
    this.render();
    this.renderPanel();
    this.checkNew();
  },

  async fetch() {
    try {
      const { data, error } = await db
        .from('announcements')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(3);

      if (error) throw error;
      this.list = data || [];
    } catch (err) {
      console.warn('[Announcements] Fetch error:', err);
      this.list = [];
    }
  },

  render() {
    const container = document.getElementById('announcement-board');
    if (!container) return;

    if (this.list.length === 0) {
      container.classList.add('hidden');
      return;
    }

    container.classList.remove('hidden');
    
    // Check for unread
    const lastRead = Storage.get(CONFIG.storageKeys.lastReadAnn, 0);
    const latestTime = new Date(this.list[0].created_at).getTime();
    const hasNew = latestTime > lastRead;

    const badge = document.getElementById('ann-new-badge');
    const headerBadge = document.getElementById('header-ann-badge');
    if (badge) badge.classList.toggle('hidden', !hasNew);
    if (headerBadge) headerBadge.classList.toggle('hidden', !hasNew);

    const listEl = document.getElementById('ann-items-list');
    if (!listEl) return;

    listEl.innerHTML = this.list.map((ann, i) => {
      const date = new Date(ann.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
      const style = this.TYPE_STYLES[ann.type] || this.TYPE_STYLES.info;
      const safeId = Utils.escapeHtml(ann.id);
      const safeType = Utils.escapeHtml(ann.type);
      const safeTitle = Utils.escapeHtml(ann.title);

      return `
        <div data-action="viewAnnouncement" data-param="${safeId}" role="button" tabindex="0"
          class="ann-card bg-card p-4 rounded-xl border-2 border-line shadow-sm hover:border-blue dark:hover:border-blue transition-all cursor-pointer group animate-pop-in" 
          style="animation-delay: ${i * 0.1}s">
          
          <div class="flex items-start justify-between mb-2">
            <div class="flex items-center gap-2">
              <div class="w-7 h-7 rounded-lg ${style.softBox} flex items-center justify-center border-2">
                <i data-lucide="${style.icon}" class="w-3.5 h-3.5" aria-hidden="true"></i>
              </div>
              <div>
                <span class="text-[9px] font-black ${style.text} uppercase tracking-widest">${safeType}</span>
                <div class="text-[9px] font-bold text-ink-muted uppercase tracking-widest">${date}</div>
              </div>
            </div>
            <i data-lucide="chevron-right" class="w-4 h-4 text-ink-muted opacity-50 group-hover:text-blue-ink group-hover:opacity-100 transition-all" aria-hidden="true"></i>
          </div>
          
          <h4 class="text-base font-heading font-black text-ink mb-1.5 leading-tight group-hover:text-blue-ink transition-colors">${safeTitle}</h4>
          <p class="text-xs text-ink-muted leading-relaxed font-body font-semibold line-clamp-2">${this.formatText(ann.content).replace(/<br>/g, ' ')}</p>
        </div>
      `;
    }).join('');

    Utils.refreshIcons(listEl);
  },

  markAsRead() {
    if (this.list.length > 0) {
      const latestTime = this.list[0].created_at;
      const latestTimestamp = new Date(latestTime).getTime();
      
      // Update Local Storage (this triggers the existing Hub Cloud Sync automatically)
      Storage.set(CONFIG.storageKeys.lastReadAnn, latestTimestamp);
      
      const badge = document.getElementById('ann-new-badge');
      const headerBadge = document.getElementById('header-ann-badge');
      if (badge) badge.classList.add('hidden');
      if (headerBadge) headerBadge.classList.add('hidden');
      this.renderPanel();
    }
  },

  checkNew() {
    if (this.list.length > 0) {
      const lastRead = Storage.get(CONFIG.storageKeys.lastReadAnn, 0);
      const latestTime = new Date(this.list[0].created_at).getTime();
      if (latestTime > lastRead) {
        UI.showToast(`New announcement: ${this.list[0].title}`, 'info', 5000);
      }
    }
  },

  renderPanel() {
    const listEl = document.getElementById('panel-ann-list');
    if (!listEl) return;

    if (this.list.length === 0) {
      listEl.innerHTML = `
        <div class="text-center py-12 text-ink-muted font-bold">
          <i data-lucide="bell-off" class="w-12 h-12 mx-auto mb-3 opacity-30" aria-hidden="true"></i>
          <p>No notifications yet.</p>
        </div>
      `;
      Utils.refreshIcons(listEl);
      return;
    }

    const lastRead = Storage.get(CONFIG.storageKeys.lastReadAnn, 0);

    listEl.innerHTML = this.list.map((ann, i) => {
      const date = new Date(ann.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
      const style = this.TYPE_STYLES[ann.type] || this.TYPE_STYLES.info;
      const isUnread = new Date(ann.created_at).getTime() > lastRead;
      const statusIcon = isUnread ? 'mail' : 'mail-open';
      const statusColor = isUnread ? 'text-blue-ink' : 'text-ink-muted';
      const safeId = Utils.escapeHtml(ann.id);
      const safeType = Utils.escapeHtml(ann.type);
      const safeTitle = Utils.escapeHtml(ann.title);

      return `
        <div data-action="viewAnnouncement" data-param="${safeId}" role="button" tabindex="0"
          class="p-5 bg-card rounded-2xl border-2 border-line hover:border-blue dark:hover:border-blue transition-all cursor-pointer group animate-pop-in relative overflow-hidden shadow-sm hover:shadow-md"
          style="animation-delay: ${i * 0.05}s">
          
          ${isUnread ? '<div class="absolute top-0 right-0 w-3 h-3 bg-blue rounded-bl-lg"></div>' : ''}
          
          <div class="flex items-start justify-between mb-3">
            <div class="flex items-center gap-2">
              <i data-lucide="${statusIcon}" class="w-4 h-4 ${statusColor}" aria-hidden="true"></i>
              <span class="text-[10px] font-black uppercase tracking-widest ${style.text}">${safeType}</span>
            </div>
            <span class="text-[10px] font-bold text-ink-muted uppercase tracking-widest">${date}</span>
          </div>
          
          <h4 class="text-lg font-heading font-black text-ink mb-2 group-hover:text-blue-ink transition-colors leading-tight">${safeTitle}</h4>
          <p class="text-sm text-ink-muted leading-relaxed font-semibold line-clamp-2">${this.formatText(ann.content).replace(/<br>/g, ' ')}</p>
          
          <div class="mt-4 flex items-center gap-1 text-[10px] font-black text-blue-ink uppercase tracking-widest opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity">
            <span>Read More</span>
            <i data-lucide="chevron-right" class="w-3 h-3" aria-hidden="true"></i>
          </div>
        </div>
      `;
    }).join('');
    Utils.refreshIcons(listEl);
  },

  viewDetail(annId) {
    const ann = this.list.find(a => String(a.id) === String(annId));
    if (!ann) return;

    AudioEngine.click();
    
    // Populate Modal
    const titleEl = document.getElementById('ann-detail-title');
    const typeEl = document.getElementById('ann-detail-type');
    const dateEl = document.getElementById('ann-detail-date');
    const contentEl = document.getElementById('ann-detail-content');
    const iconBgEl = document.getElementById('ann-detail-icon-bg');
    const headerEl = document.getElementById('ann-detail-header');
    
    if (titleEl) titleEl.textContent = ann.title;
    if (typeEl) typeEl.textContent = ann.type;
    if (dateEl) dateEl.textContent = new Date(ann.created_at).toLocaleDateString(undefined, { 
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' 
    });
    if (contentEl) contentEl.innerHTML = this.formatText(ann.content);
    
    const config = this.TYPE_STYLES[ann.type] || this.TYPE_STYLES.info;
    
    if (iconBgEl) {
      iconBgEl.className = `w-10 h-10 sm:w-12 sm:h-12 ${config.iconBox} rounded-xl border-2 flex items-center justify-center`;
      iconBgEl.innerHTML = `<i id="ann-detail-icon" data-lucide="${config.icon}" class="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true"></i>`;
    }
    if (headerEl) {
      headerEl.className = headerEl.className
        .replace(/\bbg-(blue|green|orange|pink)\b/g, config.bg)
        .replace(/\btext-on-(blue|green|orange|pink)\b/g, config.on);
    }
    
    Utils.refreshIcons(headerEl);
    UI.toggleModal('ann-detail-modal', true);
  },

  closeDetail() {
    AudioEngine.click();
    UI.toggleModal('ann-detail-modal', false);
  },

  togglePanel(show = null, restoreFocus = true) {
    const panel = document.getElementById('notification-panel');
    if (!panel) return;

    const isVisible = !panel.classList.contains('translate-x-full');
    const targetShow = show !== null ? show : !isVisible;
    if (show === null || targetShow !== isVisible) AudioEngine.click();

    if (targetShow) {
      if (!isVisible) UI.rememberFocus('notification-panel');
      if (typeof HistoryManager !== 'undefined') HistoryManager.togglePanel(false, false);
      if (typeof MobileUI !== 'undefined') MobileUI.closeSidebar();
      panel.classList.remove('translate-x-full');
      panel.setAttribute('aria-hidden', 'false');
      requestAnimationFrame(() => panel.querySelector('[aria-label="Close Notifications"]')?.focus());
    } else {
      panel.classList.add('translate-x-full');
      panel.setAttribute('aria-hidden', 'true');
      if (isVisible && restoreFocus) UI.restoreFocus('notification-panel');
    }
    UI.syncDrawerBackdrop();
  },

  toggleBoard() {
    this.togglePanel();
  },

  formatText(text) {
    if (!text) return '';
    return Utils.escapeHtml(text)
      .replace(/\*\*(.*?)\*\*/g, '<strong class="font-extrabold text-ink">$1</strong>')
      .replace(/\*(.*?)\*/g, '<em class="italic">$1</em>')
      .replace(/\n/g, '<br>');
  }
};

// --- RECENT GAMES ---
const RecentGames = {
  get() { return Storage.get(CONFIG.storageKeys.recent, []); },
  isCollapsed() { return Storage.get(CONFIG.storageKeys.recentCollapsed, false); },

  toggleCollapse() {
    const collapsed = !this.isCollapsed();
    Storage.set(CONFIG.storageKeys.recentCollapsed, collapsed);
    this.render();
    AudioEngine.click();
  },

  add(gameId) {
    let recent = this.get().filter(id => id !== gameId);
    recent.unshift(gameId);
    Storage.set(CONFIG.storageKeys.recent, recent.slice(0, CONFIG.maxRecentGames));
    this.render();
    Hero.updateContinueBtn();
  },

  clear() {
    Storage.remove(CONFIG.storageKeys.recent);
    this.render();
    Hero.updateContinueBtn();
    AudioEngine.click();
  },

  render() {
    const recentIds = this.get();
    const container = document.getElementById("recent-list");
    const section = document.getElementById("recent-section");
    const toggleBtn = document.getElementById("recent-toggle-btn");
    if (!container || !section) return;

    const showRecent = window.HubSettings ? window.HubSettings.get('showRecent') !== false : true;
    const collapsed = this.isCollapsed();

    // Filter visible recent games based on privileges
    const visibleGames = recentIds
      .map(id => State.getGameById(id))
      .filter(game => {
        if (!game) return false;
        if ((game.pro && !State.isPro()) || (game.adminOnly && !State.isAdmin())) return false;
        return true;
      });

    section.classList.toggle('hidden', !showRecent || visibleGames.length === 0);

    if (toggleBtn) {
      toggleBtn.setAttribute('aria-expanded', String(!collapsed));
      toggleBtn.setAttribute('aria-controls', 'recent-list');
      toggleBtn.innerHTML = `<i data-lucide="${collapsed ? 'chevron-down' : 'chevron-up'}" class="w-4 h-4" aria-hidden="true"></i>`;
      Utils.refreshIcons(toggleBtn);
    }

    if (!showRecent || visibleGames.length === 0) return;

    container.classList.toggle('hidden', collapsed);
    if (collapsed) return;

    container.innerHTML = visibleGames.map(game => {
      const safeId = Utils.escapeHtml(game.id);
      const safeTitle = Utils.escapeHtml(game.title);
      return `
        <button data-action="openGame" data-param="${safeId}"
          class="recent-pill bg-card flex items-center gap-2 px-2 py-1.5 rounded-xl shrink-0 min-w-[120px] group hover:bg-surface-muted border-2 border-line shadow-hard-sm animate-pop-in"
          aria-label="Resume ${safeTitle}">
          <div class="${game.iconImage ? 'w-9 h-9 xl:w-10 xl:h-10 p-0.5' : 'w-9 h-9'} rounded-lg ${Utils.getColorClass(game.color)} flex items-center justify-center text-white border-2 border-line shadow-sm overflow-hidden">
            ${Utils.renderAppIcon(game, game.iconImage ? 'w-8 h-8 xl:w-9 xl:h-9' : 'w-5 h-5')}
          </div>
          <div class="text-left">
            <div class="text-[10px] font-black text-ink truncate w-20 leading-tight">${safeTitle}</div>
            <div class="text-[8px] text-ink-muted font-black uppercase tracking-tighter">RESUME</div>
          </div>
        </button>
      `;
    }).join('');
    Utils.refreshIcons(container);
  }
};

// --- HISTORY MANAGER ---
const HistoryManager = {
  historyMap: new Map(), // gameId -> timestamp string
  searchTerm: '',
  _initPromise: null,

  init() {
    if (this._initPromise) return this._initPromise;
    this.loadLocalHistory();
    // Only backfill from legacy user_progress rows once if kk_tab_history isn't in klasskit_hub yet
    if (localStorage.getItem(CONFIG.storageKeys.tabHistory) === null) {
      this._initPromise = this.syncWithCloud();
    } else {
      this._initPromise = Promise.resolve();
    }
    return this._initPromise;
  },

  loadLocalHistory() {
    const local = Storage.get(CONFIG.storageKeys.tabHistory, {});
    this.historyMap = new Map(Object.entries(local));
  },

  saveLocalHistory() {
    Storage.set(CONFIG.storageKeys.tabHistory, Object.fromEntries(this.historyMap));
  },

  async syncWithCloud() {
    if (typeof isSandbox === 'function' && isSandbox()) return;
    const user = await (typeof getUser === 'function' ? getUser() : null);
    if (!user || user.is_sandbox) return;

    try {
      const { data, error } = await db
        .from('user_progress')
        .select('tool_key, updated_at')
        .eq('user_id', user.id);

      if (error) {
        console.warn('[HistoryManager] Cloud backfill error:', error);
        return;
      }

      if (data) {
        data.forEach(row => {
          const game = State.getGameById(row.tool_key);
          const cloudTime = row.updated_at;
          if (game && cloudTime && new Date(cloudTime).getFullYear() > 1970) {
            const existingTime = this.historyMap.get(row.tool_key);
            if (!existingTime || new Date(cloudTime) > new Date(existingTime)) {
              this.historyMap.set(row.tool_key, cloudTime);
            }
          }
        });
      }

      // Always persist kk_tab_history (even if empty {}) into klasskit_hub so future boots skip this query
      this.saveLocalHistory();
    } catch (e) {
      console.warn('[HistoryManager] Backfill failed:', e);
    }
  },

  async trackTabOpen(gameId) {
    const game = State.getGameById(gameId);
    if (!game) return;

    const now = new Date().toISOString();
    this.historyMap.set(gameId, now);
    this.saveLocalHistory();
  },

  openUI() {
    AudioEngine.click();
    this.searchTerm = '';
    const searchInput = document.getElementById('history-search');
    if (searchInput) searchInput.value = '';
    this.loadLocalHistory();
    this.render();
    this.togglePanel(true);
  },

  togglePanel(show, restoreFocus = true) {
    const panel = document.getElementById('history-panel');
    if (!panel) return;

    const isVisible = !panel.classList.contains('translate-x-full');
    if (show === undefined) {
      show = !isVisible;
    }

    if (show) {
      if (!isVisible) UI.rememberFocus('history-panel');
      if (typeof Announcements !== 'undefined') Announcements.togglePanel(false, false);
      if (typeof MobileUI !== 'undefined') MobileUI.closeSidebar();
      panel.classList.remove('translate-x-full');
      panel.setAttribute('aria-hidden', 'false');
      this.render();
      requestAnimationFrame(() => document.getElementById('history-search')?.focus());
    } else {
      panel.classList.add('translate-x-full');
      panel.setAttribute('aria-hidden', 'true');
      if (isVisible && restoreFocus) UI.restoreFocus('history-panel');
    }
    UI.syncDrawerBackdrop();
  },

  async clearHistory() {
    const confirmed = await showConfirmModal('Are you sure you want to clear your tab history?', {
      title: 'Clear History?',
      confirmText: 'Clear',
      cancelText: 'Keep',
      icon: 'rotate-ccw',
      iconColor: 'red'
    });
    if (!confirmed) return;
    AudioEngine.click();

    this.historyMap.clear();
    this.saveLocalHistory();

    this.render();
    UI.showToast('Tab history cleared', 'success');
  },

  formatTimeAgo(dateStr) {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now - date;
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHour = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHour / 24);

    if (diffSec < 60) return 'Just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    if (diffHour < 24) return `${diffHour}h ago`;
    if (diffDay === 1) return 'Yesterday';
    if (diffDay < 7) return `${diffDay}d ago`;
    return date.toLocaleDateString();
  },

  render() {
    const container = document.getElementById('panel-history-list');
    const searchInput = document.getElementById('history-search');
    if (!container) return;

    this.searchTerm = (searchInput?.value || '').toLowerCase().trim();

    // Convert map to array and filter/sort
    const historyItems = [];
    this.historyMap.forEach((timeStr, gameId) => {
      if (new Date(timeStr).getFullYear() <= 1970) return;

      const game = State.getGameById(gameId);
      if (game) {
        historyItems.push({ game, timeStr, timeMs: new Date(timeStr).getTime() });
      }
    });

    historyItems.sort((a, b) => b.timeMs - a.timeMs);

    const filtered = historyItems.filter(({ game }) => {
      // Privilege check: skip restricted apps
      if ((game.pro && !State.isPro()) || (game.adminOnly && !State.isAdmin())) return false;
      if (!this.searchTerm) return true;
      return game.title.toLowerCase().includes(this.searchTerm) ||
             game.category.toLowerCase().includes(this.searchTerm) ||
             (game.description || '').toLowerCase().includes(this.searchTerm);
    });

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="text-center py-12 text-ink-muted font-bold">
          <i data-lucide="history" class="w-12 h-12 mx-auto mb-3 opacity-30" aria-hidden="true"></i>
          <p>${this.searchTerm ? 'No matching history found' : 'No tab history yet'}</p>
        </div>
      `;
      Utils.refreshIcons(container);
      return;
    }

    container.innerHTML = filtered.map(({ game, timeStr }) => {
      const safeId = Utils.escapeHtml(game.id);
      const safeTitle = Utils.escapeHtml(game.title);
      const safeCat = Utils.escapeHtml(game.category);
      return `
      <div class="card p-3 flex items-center justify-between gap-3 bg-card border-2 border-line rounded-xl shadow-hard-sm hover:translate-y-[-2px] transition-all group cursor-pointer"
           role="button" tabindex="0" data-game-id="${safeId}" aria-label="Open ${safeTitle} (${this.formatTimeAgo(timeStr)})"
           onclick="HistoryManager.togglePanel(false, false); GameModal.open('${safeId}')">
        <div class="flex items-center gap-3 min-w-0">
          <div class="w-11 h-11 rounded-xl ${Utils.getColorClass(game.color)} flex items-center justify-center text-white border-2 border-line shadow-sm shrink-0 group-hover:scale-110 transition-transform overflow-hidden">
            ${Utils.renderAppIcon(game, game.iconImage ? 'w-9 h-9 xl:w-10 xl:h-10' : 'w-6 h-6')}
          </div>
          <div class="min-w-0 text-left">
            <div class="flex items-center gap-1.5">
              <h4 class="font-heading font-bold text-sm text-ink truncate group-hover:text-blue-ink transition-colors">${safeTitle}</h4>
              ${game.pro ? '<span class="pro-badge px-1.5 py-0.5 bg-pink text-[8px] font-black text-on-pink rounded shadow-sm shrink-0">PRO</span>' : ''}
              ${game.new ? '<span class="new-badge px-1.5 py-0.5 bg-green text-[8px] font-black text-on-green rounded shadow-sm shrink-0">NEW</span>' : ''}
            </div>
            <p class="text-[10px] font-bold text-ink-muted uppercase tracking-wider">${safeCat}</p>
          </div>
        </div>
        <div class="shrink-0 text-right">
          <span class="badge bg-surface-muted text-ink-muted border-none text-[10px] font-bold py-1 px-2">
            ${this.formatTimeAgo(timeStr)}
          </span>
        </div>
      </div>
    `;
    }).join('');

    Utils.refreshIcons(container);
  }
};

// --- PINNED GAMES ---
const PinnedGames = {
  _set: null,

  invalidate() {
    this._set = null;
  },

  get() {
    const pinned = Storage.get(CONFIG.storageKeys.pinned, []);
    return Array.isArray(pinned) ? pinned : [];
  },

  _getSet() {
    if (!this._set) {
      this._set = new Set(this.get());
    }
    return this._set;
  },

  isPinned(gameId) {
    return this._getSet().has(gameId);
  },

  toggle(gameId) {
    let pinned = this.get();
    const isPinned = this._getSet().has(gameId);

    if (isPinned) {
      pinned = pinned.filter(id => id !== gameId);
    } else {
      pinned = [gameId, ...pinned];
    }

    this._set = new Set(pinned);
    Storage.set(CONFIG.storageKeys.pinned, pinned);
    this.render();
    if (typeof Hero !== 'undefined' && Hero.renderQuickShelf) Hero.renderQuickShelf();
    ViewManager.renderAllGrids(); // Refresh library grids to update pin icons
    AudioEngine.click();
    return !isPinned;
  },

  render() {
    const pinnedIds = this.get();
    const container = document.getElementById("pinned-list");
    const section = document.getElementById("pinned-section");
    const badge = document.getElementById("pinned-count-badge");

    if (!container || !section) return;

    // Filter visible pinned games based on privileges
    const visibleGames = pinnedIds
      .map(id => State.getGameById(id))
      .filter(game => {
        if (!game) return false;
        if ((game.pro && !State.isPro()) || (game.adminOnly && !State.isAdmin())) return false;
        return true;
      });

    section.classList.toggle('hidden', visibleGames.length === 0);
    if (badge) badge.textContent = visibleGames.length;

    if (visibleGames.length === 0) return;

    const categoryLabels = { tool: 'Tool', printable: 'Printable', game: 'Game', workshop: 'Workshop', world: 'World', myspace: 'My Space', 'under-construction': 'In Progress' };

    container.innerHTML = visibleGames.map(game => {
      const catLabel = Utils.escapeHtml(categoryLabels[game.category] || game.category);
      const safeId = Utils.escapeHtml(game.id);
      const safeTitle = Utils.escapeHtml(game.title);
      return `
        <article class="pinned-card group relative bg-card hover:-translate-y-1 active:translate-y-[2px] active:shadow-none cursor-pointer transition-all duration-200 animate-pop-in overflow-hidden"
          data-action="openGame" data-param="${safeId}" role="button" tabindex="0" aria-label="Open ${safeTitle}">
          <div class="flex items-center gap-3 p-3">
            <div class="w-11 h-11 rounded-xl ${Utils.getColorClass(game.color)} flex items-center justify-center text-white border-2 border-line shadow-sm shrink-0 overflow-hidden">
              ${Utils.renderAppIcon(game, game.iconImage ? 'w-9 h-9 xl:w-10 xl:h-10' : 'w-6 h-6')}
            </div>
            <div class="flex-1 min-w-0">
              <div class="flex items-center gap-1.5 min-w-0">
                <div class="text-sm font-black text-ink truncate leading-tight">${safeTitle}</div>
                ${game.pro ? '<span class="pro-badge px-1.5 py-0.5 bg-pink text-[8px] font-black text-on-pink rounded shadow-sm shrink-0">PRO</span>' : ''}
                ${game.new ? '<span class="new-badge px-1.5 py-0.5 bg-green text-[8px] font-black text-on-green rounded shadow-sm shrink-0">NEW</span>' : ''}
              </div>
              <div class="text-[10px] text-ink-muted font-bold uppercase tracking-wider truncate">${catLabel}</div>
            </div>
            <button data-action="togglePin" data-param="${safeId}" class="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/30 hover:text-red-500 text-ink-muted transition-all opacity-80 md:opacity-0 md:group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 shrink-0" title="Unpin" aria-label="Unpin ${safeTitle}">
              <i data-lucide="pin-off" class="w-3.5 h-3.5" aria-hidden="true"></i>
            </button>
          </div>
        </article>
      `;
    }).join('');
    Utils.refreshIcons(container);
  }
};

// Stats module removed


