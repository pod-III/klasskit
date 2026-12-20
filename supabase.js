/**
 * KlassKit – Supabase Auth Helper
 * --------------------------------
 * Loads the Supabase JS v2 client (imported via CDN in <head>)
 * and exposes a thin convenience API for auth.
 */

// ── Config ────────────────────────────────────────────────────────────────
const SUPABASE_URL = 'https://mkarfktuvtllaxpunwtb.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_5Fd483qrg6bEFa_T1oNyLg_gymEgi4P';

const _createSupabaseClient = (typeof supabase !== 'undefined' && typeof supabase.createClient === 'function')
  ? supabase.createClient
  : null;
const db = _createSupabaseClient ? _createSupabaseClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
if (typeof window !== 'undefined') window.db = db

/* ── STORAGE ISOLATION & SANDBOX VAULT ── */
const CLOUD_IDB_PREFIX = 'kk_cloud_';
const SANDBOX_VAULT_DB = 'KlassKit_SandboxVault';
const SANDBOX_VAULT_STORE = 'vault';
const CLOUD_IDB_REGISTRY_KEY = 'kk_cloud_idb_registry';
const KNOWN_APP_IDB_NAMES = [
  'PosterStudioDB', 'PresentationDB', 'KlassKit_Resources', 'KlassKitRevealDB',
  'KlassKitMemoryDB_V3', 'KlassKitMemoryDB_V2', 'KKThisOrThatDB', 'MemoryBlockKlassKitDB_V2',
  'FlashcardDB', 'MysteryBoxDB', 'WordSearchDB', 'WordSortDB', 'CrosswordDB', 'HangmanDB',
  'BingoDB', 'KlassKitBingoDB', 'CardMakerDB', 'LessonExtractorDB_v3',
  'KlassKit_ImageWorkshop_DB', 'KlassKit_Editor_Images', 'klasskit_puzzle_db',
  'klasskit_dice_maker_db', 'klasskit_worksheet_db', 'PaperGrassDB',
  'klasskit-domino-maker', 'KlassKitReportsDB', 'klasskit_mediaplayer_db',
  'klasskit-whiteboard-optimized', 'TaskAssignerDB', 'KlassKitTracerDB',
  'ElimGridDB_v3', 'MysteryDeckDB_v3', 'ClassTallyDB', 'LessonNotesDB',
  'spell_sets_db', 'SecretCodeDB', 'ArcaneVTT_DB', 'UndercoverLibrary', 'WordAnimatorDB',
  'PDFStudioDB'
];

const _nativeIdbOpen = (typeof window !== 'undefined' && typeof IDBFactory !== 'undefined' && IDBFactory.prototype)
  ? (window.__kkNativeIdbOpen || IDBFactory.prototype.open)
  : null;
const _nativeIdbDelete = (typeof window !== 'undefined' && typeof IDBFactory !== 'undefined' && IDBFactory.prototype)
  ? (window.__kkNativeIdbDelete || IDBFactory.prototype.deleteDatabase)
  : null;

function shouldPrefixIdb(name) {
  if (typeof name !== 'string' || name.length === 0) return false;
  if (name === SANDBOX_VAULT_DB || name.startsWith(CLOUD_IDB_PREFIX)) return false;
  try {
    return localStorage.getItem('kk_mode') !== 'sandbox';
  } catch (_) {
    return false;
  }
}

function recordCloudIdbName(prefixedName) {
  try {
    const raw = localStorage.getItem(CLOUD_IDB_REGISTRY_KEY);
    const list = raw ? JSON.parse(raw) : [];
    if (Array.isArray(list) && !list.includes(prefixedName)) {
      list.push(prefixedName);
      localStorage.setItem(CLOUD_IDB_REGISTRY_KEY, JSON.stringify(list));
    }
  } catch (_) { /* ignore storage quota/serialization issues */ }
}

if (typeof window !== 'undefined' && _nativeIdbOpen && _nativeIdbDelete && !window.__kkIdbPatched) {
  window.__kkNativeIdbOpen = _nativeIdbOpen;
  window.__kkNativeIdbDelete = _nativeIdbDelete;
  window.__kkIdbPatched = true;

  IDBFactory.prototype.open = function (name, ...args) {
    let targetName = name;
    if (shouldPrefixIdb(name)) {
      targetName = CLOUD_IDB_PREFIX + name;
      recordCloudIdbName(targetName);
    }
    return args.length > 0
      ? _nativeIdbOpen.call(this, targetName, ...args)
      : _nativeIdbOpen.call(this, targetName);
  };

  IDBFactory.prototype.deleteDatabase = function (name, ...args) {
    const targetName = shouldPrefixIdb(name) ? (CLOUD_IDB_PREFIX + name) : name;
    return args.length > 0
      ? _nativeIdbDelete.call(this, targetName, ...args)
      : _nativeIdbDelete.call(this, targetName);
  };
}

const DEVICE_PREF_EXACT_KEYS = new Set([
  'theme', 'klasskit-theme', 'klasskit_theme', 'klasskit_colorTheme',
  'klasskit_reduceMotion', 'fcd_theme', 'quiz_block_theme', 'kk_dark',
  'soundMuted', 'timetools_muted', 'kk_mute', 'mb_audio',
  'dnd_sb_master_vol', 'dnd_sb_sfx_mute', 'multispin_isMuted',
  'obsOrientation', 'obsColWidths'
]);

const SYSTEM_STORAGE_EXACT_KEYS = new Set([
  'kk_mode', 'kk_storage_owner', 'kk_current_user_id', 'kk_cloud_idb_registry',
  'after_login', 'klasskit_pending_display_name', 'migrated_to_cloud',
  'kk_schedule_migrated_to_cloud', 'kk_quota_warned_at'
]);

function isDevicePreferenceKey(key) {
  if (typeof key !== 'string') return false;
  if (DEVICE_PREF_EXACT_KEYS.has(key)) return true;
  return key.startsWith('theme_') || key.startsWith('sound_') || key.endsWith('_zoom');
}

function isSystemStorageKey(key) {
  if (typeof key !== 'string') return false;
  return SYSTEM_STORAGE_EXACT_KEYS.has(key) || key.startsWith('sb-');
}

function isAppDataKey(key) {
  return !isDevicePreferenceKey(key) && !isSystemStorageKey(key);
}

// Backward-compatible localStorage migration from legacy internal keys (FNV-1a hashed)
const LEGACY_LS_KEY_MAP = {
  'a1c26bf9': 'kk_quiz_block_v3',
  '4829b613': 'kk_stopbus_v3',
  '504a00ed': 'kk_mute',
  'c45827f8': 'kk_dark',
  '0cd2fdab': 'kk_role_speak_state',
  '64cba882': 'kk_legacy_bingo_title',
  'c8b1b25d': 'kk_legacy_bingo_words',
  'ecb9c3c2': 'kk_wordbank',
  'd50039d8': 'kk_dictionary_categories',
  'd450780a': 'kk_legacy_lesson_notes',
  '86d7aae0': 'kk_legacy_last_active_note',
  'c572c64a': 'kk_rapid_library_v1',
  'cdcbccfc': 'kk_rapid_slides_v4',
  '47fb3d62': 'kk_rapid_meta_v1',
  '760f0b3c': 'kk_rapid_text',
  '17865a6d': 'kk_randomizer_words',
  '0f215e0a': 'kk_randomizer_results',
  'cb58be77': 'kk_randomizer_format',
  '8db8ebd4': 'kk_teampicker_appmode',
  '9cf40b15': 'kk_teampicker_state',
  '0236fcd0': 'kk_legacy_teampicker_names',
  'bc819273': 'kk-neo-messenger-data-v2.3',
  '6c68db09': 'kk_blitz_data_v2',
  'b975d151': 'kk_blitz_time',
  '43fd0a34': 'kk_legacy_students',
  '44ee966d': 'kk_tracker_v2_students',
  '1a7d3be5': 'kk_poster_wordSets',
};
const LEGACY_SCORE_PREFIX_HASH = '841acf03';

function _fnv1aStorageKey(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function resolveMigratedStorageKey(key) {
  if (!key || typeof key !== 'string') return key;
  const h = _fnv1aStorageKey(key);
  if (Object.prototype.hasOwnProperty.call(LEGACY_LS_KEY_MAP, h)) {
    return LEGACY_LS_KEY_MAP[h];
  }
  const scoreIdx = key.indexOf('_v2_scores_');
  if (scoreIdx > 0 && _fnv1aStorageKey(key.slice(0, scoreIdx)) === LEGACY_SCORE_PREFIX_HASH) {
    return 'kk_tracker_v2_scores_' + key.slice(scoreIdx + '_v2_scores_'.length);
  }
  return key;
}

function migrateLegacyLocalStorageKeys() {
  try {
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k) keys.push(k);
    }
    for (const oldKey of keys) {
      const newKey = resolveMigratedStorageKey(oldKey);
      if (newKey && newKey !== oldKey) {
        if (localStorage.getItem(newKey) === null) {
          const val = localStorage.getItem(oldKey);
          if (val !== null) {
            localStorage.setItem(newKey, val);
          }
        }
        localStorage.removeItem(oldKey);
      }
    }
  } catch (err) {
    console.warn('[StorageMigration] Failed:', err);
  }
}

migrateLegacyLocalStorageKeys();

function hasSupabaseAuthTokens() {
  try {
    return Object.keys(localStorage).some(k => k.startsWith('sb-') && k.includes('auth-token'));
  } catch (_) {
    return false;
  }
}

function extractAppLocalStorageEntries() {
  const entries = {};
  try {
    for (const key of Object.keys(localStorage)) {
      if (isAppDataKey(key)) {
        entries[key] = localStorage.getItem(key);
      }
    }
  } catch (_) { /* ignore */ }
  return entries;
}

function clearAppLocalStorageEntries() {
  try {
    const keys = Object.keys(localStorage);
    for (const key of keys) {
      if (
        isAppDataKey(key) ||
        key === 'migrated_to_cloud' ||
        key === 'kk_schedule_migrated_to_cloud' ||
        key === 'kk_quota_warned_at' ||
        key === CLOUD_IDB_REGISTRY_KEY
      ) {
        localStorage.removeItem(key);
      }
    }
  } catch (_) { /* ignore */ }
}

function clearSupabaseAuthTokens() {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('sb-')) {
        localStorage.removeItem(key);
      }
    }
  } catch (_) { /* ignore */ }
}

function _openSandboxVault() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined' || !_nativeIdbOpen) {
      return reject(new Error('Device storage is unavailable in this browser'));
    }
    try {
      const req = _nativeIdbOpen.call(indexedDB, SANDBOX_VAULT_DB, 1);
      req.onupgradeneeded = (e) => {
        const vaultDb = e.target.result;
        if (!vaultDb.objectStoreNames.contains(SANDBOX_VAULT_STORE)) {
          vaultDb.createObjectStore(SANDBOX_VAULT_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('Vault open failed'));
    } catch (err) {
      reject(err);
    }
  });
}

async function saveSandboxVaultSnapshot(entries) {
  let vaultDb = null;
  try {
    vaultDb = await _openSandboxVault();
    await new Promise((resolve, reject) => {
      const tx = vaultDb.transaction(SANDBOX_VAULT_STORE, 'readwrite');
      tx.objectStore(SANDBOX_VAULT_STORE).put({
        entries: entries || {},
        savedAt: Date.now()
      }, 'snapshot');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Vault write failed'));
    });
  } catch (err) {
    console.warn('[SandboxVault] Failed to save snapshot:', err);
  } finally {
    try { if (vaultDb) vaultDb.close(); } catch (_) {}
  }
}

async function readSandboxVaultSnapshot() {
  let vaultDb = null;
  try {
    vaultDb = await _openSandboxVault();
    return await new Promise((resolve, reject) => {
      const tx = vaultDb.transaction(SANDBOX_VAULT_STORE, 'readonly');
      const req = tx.objectStore(SANDBOX_VAULT_STORE).get('snapshot');
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error || new Error('Vault read failed'));
    });
  } catch (err) {
    console.warn('[SandboxVault] Failed to read snapshot:', err);
    return null;
  } finally {
    try { if (vaultDb) vaultDb.close(); } catch (_) {}
  }
}

async function restoreSandboxVaultSnapshot() {
  const snapshot = await readSandboxVaultSnapshot();
  if (!snapshot || !snapshot.entries || typeof snapshot.entries !== 'object') return;
  for (const [key, val] of Object.entries(snapshot.entries)) {
    const targetKey = resolveMigratedStorageKey(key);
    if (targetKey !== key && Object.prototype.hasOwnProperty.call(snapshot.entries, targetKey)) {
      continue;
    }
    if (isAppDataKey(targetKey) && val !== null && val !== undefined) {
      try {
        localStorage.setItem(targetKey, val);
      } catch (err) {
        console.warn('[SandboxVault] Failed to restore key:', targetKey, err);
      }
    }
  }
}

async function getSandboxImportState() {
  let vaultDb = null;
  try {
    vaultDb = await _openSandboxVault();
    const state = await new Promise((resolve, reject) => {
      const tx = vaultDb.transaction(SANDBOX_VAULT_STORE, 'readonly');
      const req = tx.objectStore(SANDBOX_VAULT_STORE).get('importState');
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error || new Error('Import state read failed'));
    });
    return state && typeof state === 'object' ? state : { handledUsers: {} };
  } catch (err) {
    console.warn('[SandboxVault] Failed to read importState:', err);
    return { handledUsers: {} };
  } finally {
    try { if (vaultDb) vaultDb.close(); } catch (_) {}
  }
}

async function setSandboxImportState(userId, status) {
  if (!userId) return;
  let vaultDb = null;
  try {
    const current = await getSandboxImportState();
    const handledUsers = { ...(current.handledUsers || {}) };
    handledUsers[userId] = { status, updatedAt: Date.now() };
    vaultDb = await _openSandboxVault();
    await new Promise((resolve, reject) => {
      const tx = vaultDb.transaction(SANDBOX_VAULT_STORE, 'readwrite');
      tx.objectStore(SANDBOX_VAULT_STORE).put({ handledUsers }, 'importState');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Import state write failed'));
    });
  } catch (err) {
    console.warn('[SandboxVault] Failed to save importState:', err);
  } finally {
    try { if (vaultDb) vaultDb.close(); } catch (_) {}
  }
}

async function clearCloudIndexedDBs() {
  if (typeof indexedDB === 'undefined' || !_nativeIdbDelete) return;

  const targets = new Set(KNOWN_APP_IDB_NAMES.map(name => CLOUD_IDB_PREFIX + name));

  try {
    const raw = localStorage.getItem(CLOUD_IDB_REGISTRY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const name of parsed) {
          if (typeof name === 'string' && name.startsWith(CLOUD_IDB_PREFIX)) {
            targets.add(name);
          }
        }
      }
    }
  } catch (_) { /* ignore malformed registry */ }

  if (typeof indexedDB.databases === 'function') {
    try {
      const dbs = await indexedDB.databases();
      for (const dbInfo of dbs || []) {
        if (dbInfo && typeof dbInfo.name === 'string' && dbInfo.name.startsWith(CLOUD_IDB_PREFIX)) {
          targets.add(dbInfo.name);
        }
      }
    } catch (_) { /* ignore browsers without full databases() support */ }
  }

  await Promise.all(Array.from(targets).map(dbName => new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(finish, 1500);
    try {
      const req = _nativeIdbDelete.call(indexedDB, dbName);
      req.onsuccess = finish;
      req.onerror = finish;
      req.onblocked = () => {
        // Wait briefly for closing iframes to release locks; timer bounds the wait.
      };
    } catch (_) {
      finish();
    }
  })));
}

async function teardownOpenAppIframes() {
  try {
    if (window.HubStorage && typeof window.HubStorage.cancelPendingCloudSave === 'function') {
      window.HubStorage.cancelPendingCloudSave();
    }
  } catch (_) {}

  try {
    if (window.TabManager && typeof window.TabManager.teardownAllIframes === 'function') {
      window.TabManager.teardownAllIframes();
    }
  } catch (_) {}

  try {
    const tabArea = document.getElementById('tab-content-area');
    if (tabArea) {
      tabArea.querySelectorAll('iframe').forEach((iframe) => {
        try { iframe.src = 'about:blank'; } catch (_) {}
        try { iframe.remove(); } catch (_) {}
      });
    }
  } catch (_) {}

  await new Promise(resolve => setTimeout(resolve, 60));
}

let _prepareCloudPromise = null;
let _prepareCloudUserId = null;

async function prepareCloudSession(user) {
  if (!user || !user.id || user.is_sandbox) return;

  if (_prepareCloudPromise && _prepareCloudUserId === user.id) {
    return _prepareCloudPromise;
  }

  _prepareCloudUserId = user.id;
  _prepareCloudPromise = (async () => {
    const owner = localStorage.getItem('kk_storage_owner');
    const legacyUserId = localStorage.getItem('kk_current_user_id');

    if (owner === `cloud:${user.id}`) {
      localStorage.setItem('kk_mode', 'cloud');
      localStorage.setItem('kk_current_user_id', user.id);
      return;
    }

    const isOwnedBySandbox = owner === 'sandbox' || (!owner && !legacyUserId);
    const isSameLegacyCloudUser = !owner && legacyUserId === user.id;

    if (isOwnedBySandbox) {
      const entries = extractAppLocalStorageEntries();
      if (owner === 'sandbox' || Object.keys(entries).length > 0) {
        await saveSandboxVaultSnapshot(entries);
      }
      clearAppLocalStorageEntries();
      await clearCloudIndexedDBs();
    } else if (!isSameLegacyCloudUser) {
      // Live localStorage belonged to a different cloud account; wipe without touching SandboxVault.
      clearAppLocalStorageEntries();
      await clearCloudIndexedDBs();
    }

    localStorage.setItem('kk_mode', 'cloud');
    localStorage.setItem('kk_storage_owner', `cloud:${user.id}`);
    localStorage.setItem('kk_current_user_id', user.id);
  })();

  try {
    await _prepareCloudPromise;
  } finally {
    _prepareCloudPromise = null;
    _prepareCloudUserId = null;
  }
}

let _teardownCloudPromise = null;

async function teardownCloudSession({ redirectUrl = null, skipAuthSignOut = false } = {}) {
  if (_teardownCloudPromise) {
    await _teardownCloudPromise;
    if (redirectUrl) {
      localStorage.removeItem('kk_mode');
      location.href = redirectUrl;
    }
    return;
  }

  _teardownCloudPromise = (async () => {
    await teardownOpenAppIframes();

    if (!skipAuthSignOut) {
      try {
        await db.auth.signOut({ scope: 'local' });
      } catch (err) {
        console.warn('[Auth] Local signOut error:', err);
      }
      clearSupabaseAuthTokens();
    }

    clearAppLocalStorageEntries();
    _resetProfileCache();
    _clearSignedUrlCache();
    localStorage.removeItem('kk_current_user_id');
    localStorage.removeItem('kk_storage_owner');
    localStorage.removeItem('migrated_to_cloud');
    localStorage.removeItem('kk_schedule_migrated_to_cloud');
    localStorage.removeItem(CLOUD_IDB_REGISTRY_KEY);

    await clearCloudIndexedDBs();
    await restoreSandboxVaultSnapshot();
    localStorage.setItem('kk_storage_owner', 'sandbox');

    if (redirectUrl) {
      localStorage.removeItem('kk_mode');
      location.href = redirectUrl;
    }
  })();

  try {
    await _teardownCloudPromise;
  } finally {
    _teardownCloudPromise = null;
  }
}

async function exitSandboxMode(redirectUrl = '/index.html') {
  await saveSandboxVaultSnapshot(extractAppLocalStorageEntries());
  localStorage.setItem('kk_storage_owner', 'sandbox');
  localStorage.removeItem('kk_mode');
  if (redirectUrl) {
    location.href = redirectUrl;
  }
}

/* ── MODE HELPERS ── */
function isSandbox() {
  return localStorage.getItem('kk_mode') === 'sandbox';
}

async function getUser() {
  if (isSandbox()) {
    return { id: 'sandbox_user', is_sandbox: true, email: 'sandbox@local' };
  }
  if (!db || !db.auth) return null;
  const { data: { session } } = await db.auth.getSession()
  return session?.user ?? null
}

async function getCloudUser() {
  if (isSandbox()) return null;
  const user = await getUser();
  return (user && !user.is_sandbox) ? user : null;
}

const PROFILE_CACHE_TTL_MS = 5 * 60 * 1000;
let _profileCache = { userId: null, data: null, fetchedAt: 0 };
let _profileInFlight = { userId: null, promise: null };

function _resetProfileCache() {
  _profileCache = { userId: null, data: null, fetchedAt: 0 };
  _profileInFlight = { userId: null, promise: null };
}

async function getUserProfile(forceRefresh = false) {
  const user = await getUser();
  if (!user) {
    _resetProfileCache();
    return null;
  }
  if (user.is_sandbox) return { role: 'teacher', display_name: 'Guest Teacher' };

  const now = Date.now();
  if (
    !forceRefresh &&
    _profileCache.userId === user.id &&
    _profileCache.data &&
    (now - _profileCache.fetchedAt) < PROFILE_CACHE_TTL_MS
  ) {
    return _profileCache.data;
  }

  if (!forceRefresh && _profileInFlight.userId === user.id && _profileInFlight.promise) {
    return await _profileInFlight.promise;
  }

  const fetchPromise = (async () => {
    const { data: profile, error } = await db
      .from('profiles')
      .select('role, display_name')
      .eq('id', user.id)
      .maybeSingle();

    if (error) {
      console.error('[Profile] Fetch error:', error);
      return null;
    }

    if (profile) {
      _profileCache = { userId: user.id, data: profile, fetchedAt: Date.now() };
    }
    return profile;
  })();

  _profileInFlight = { userId: user.id, promise: fetchPromise };
  try {
    return await fetchPromise;
  } finally {
    if (_profileInFlight.promise === fetchPromise) {
      _profileInFlight = { userId: null, promise: null };
    }
  }
}

async function ensureSandboxStorageClean() {
  const owner = localStorage.getItem('kk_storage_owner');
  if (
    (owner && owner.startsWith('cloud:')) ||
    localStorage.getItem('kk_current_user_id') ||
    hasSupabaseAuthTokens()
  ) {
    console.warn('[Auth] Cloud session or cache detected in Sandbox mode. Cleaning up and restoring Sandbox...');
    await teardownCloudSession({ redirectUrl: null });
    localStorage.setItem('kk_mode', 'sandbox');
    localStorage.setItem('kk_storage_owner', 'sandbox');
  } else if (!owner) {
    localStorage.setItem('kk_storage_owner', 'sandbox');
  }
}

/* ── ROUTE CLASSIFICATION & RETURN-TO HELPERS ── */
function isPrivateRoute(pathname) {
  const p = (pathname || (typeof location !== 'undefined' ? location.pathname : '') || '/').toLowerCase();
  return (
    p === '/admin' || p.startsWith('/admin/') ||
    p === '/apps/my-space' || p.startsWith('/apps/my-space/')
  );
}

function isPublicRoute(pathname) {
  return !isPrivateRoute(pathname);
}

function isPublicAppRoute(pathname) {
  const p = (pathname || (typeof location !== 'undefined' ? location.pathname : '') || '/').toLowerCase();
  return (
    p.startsWith('/apps/games/') ||
    p.startsWith('/apps/tools/') ||
    p.startsWith('/apps/printables/') ||
    p.startsWith('/apps/workshop/')
  );
}

function getLoginUrlWithReturnTo(customUrl) {
  const target = (typeof window !== 'undefined' && window !== window.top) ? window.top : window;
  const returnPath = customUrl || (target.location.pathname + target.location.search + target.location.hash);
  return '/login.html?returnTo=' + encodeURIComponent(returnPath);
}

function redirectToLoginWithReturnTo() {
  const target = (typeof window !== 'undefined' && window !== window.top) ? window.top : window;
  try {
    target.localStorage.setItem('after_login', target.location.href);
  } catch (_) {}
  target.location.href = getLoginUrlWithReturnTo(target.location.pathname + target.location.search + target.location.hash);
}

async function promptSignInForCloud(featureName = 'cloud sync') {
  const message = `Sign in to your KlassKit account to use ${featureName} and save your work to the cloud. You'll return right back here after signing in.`;
  let confirmed = false;

  if (typeof showConfirmModal === 'function') {
    confirmed = await showConfirmModal(message, {
      title: 'Sign In to Save to Cloud',
      confirmText: 'Sign In',
      cancelText: 'Stay as Guest',
      icon: 'cloud',
      iconColor: 'blue'
    });
  } else if (typeof document !== 'undefined' && document.body) {
    confirmed = await new Promise((resolve) => {
      const existing = document.getElementById('kk-cloud-auth-prompt');
      if (existing) existing.remove();

      const overlay = document.createElement('div');
      overlay.id = 'kk-cloud-auth-prompt';
      overlay.style.cssText = [
        'position:fixed', 'inset:0', 'z-index:10050',
        'background:rgba(15,23,42,0.55)', 'backdrop-filter:blur(4px)',
        'display:flex', 'align-items:center', 'justify-content:center', 'padding:16px',
        'font-family:Nunito,system-ui,sans-serif'
      ].join(';');

      const card = document.createElement('div');
      const isDark = document.documentElement.classList.contains('dark');
      card.style.cssText = [
        `background:${isDark ? '#1e293b' : '#ffffff'}`,
        `color:${isDark ? '#f8fafc' : '#1e293b'}`,
        `border:3px solid ${isDark ? '#475569' : '#1e293b'}`,
        'border-radius:20px', 'max-width:400px', 'width:100%', 'padding:22px',
        `box-shadow:6px 6px 0 ${isDark ? '#020617' : '#1e293b'}`
      ].join(';');

      card.innerHTML = `
        <h3 style="margin:0 0 8px;font-family:Fredoka,system-ui,sans-serif;font-size:18px;font-weight:700;">Sign In to Save to Cloud</h3>
        <p style="margin:0 0 18px;font-size:13px;line-height:1.5;opacity:0.85;"></p>
        <div style="display:flex;gap:10px;justify-content:flex-end;">
          <button type="button" data-kk-prompt="cancel" style="padding:8px 14px;border-radius:12px;border:2px solid currentColor;background:transparent;color:inherit;font-weight:800;font-size:12px;cursor:pointer;">Stay as Guest</button>
          <button type="button" data-kk-prompt="confirm" style="padding:8px 16px;border-radius:12px;border:2px solid #1e293b;background:#1ea7fd;color:#ffffff;font-weight:800;font-size:12px;cursor:pointer;">Sign In</button>
        </div>
      `;
      card.querySelector('p').textContent = message;

      const finish = (val) => {
        overlay.remove();
        resolve(val);
      };
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) finish(false);
      });
      card.querySelector('[data-kk-prompt="cancel"]').addEventListener('click', () => finish(false));
      card.querySelector('[data-kk-prompt="confirm"]').addEventListener('click', () => finish(true));

      overlay.appendChild(card);
      document.body.appendChild(overlay);
    });
  }

  if (confirmed) {
    redirectToLoginWithReturnTo();
  }
  return confirmed;
}

async function requireAuth() {
  if (isSandbox()) {
    await ensureSandboxStorageClean();
    if (typeof renderStandaloneNavBar === 'function') renderStandaloneNavBar();
    console.log("[Auth] Sandbox Mode Active. Bypassing Auth.");
    return { id: 'sandbox_user', is_sandbox: true };
  }
  const user = await getUser()
  if (!user) {
    const owner = localStorage.getItem('kk_storage_owner');
    if ((owner && owner.startsWith('cloud:')) || localStorage.getItem('kk_current_user_id')) {
      console.warn('[Auth] Session expired with cached cloud data. Cleaning up cloud cache...');
      await teardownCloudSession({ redirectUrl: null, skipAuthSignOut: true });
    }
    if (isPublicRoute()) {
      localStorage.setItem('kk_mode', 'sandbox');
      await ensureSandboxStorageClean();
      if (typeof renderStandaloneNavBar === 'function') renderStandaloneNavBar();
      console.log("[Auth] Public route without session: Auto-initializing Sandbox Mode.");
      return { id: 'sandbox_user', is_sandbox: true };
    }
    redirectToLoginWithReturnTo();
    return new Promise(() => { })
  }

  await prepareCloudSession(user)
  if (typeof renderStandaloneNavBar === 'function') renderStandaloneNavBar();

  console.log("auth success");
  return user
}

async function requireAdmin() {
  if (isSandbox()) {
    location.href = '/hub.html';
    return new Promise(() => { });
  }
  const user = await getUser()
  if (!user) {
    const owner = localStorage.getItem('kk_storage_owner');
    if ((owner && owner.startsWith('cloud:')) || localStorage.getItem('kk_current_user_id')) {
      await teardownCloudSession({ redirectUrl: null, skipAuthSignOut: true });
    }
    redirectToLoginWithReturnTo();
    return new Promise(() => { })
  }

  await prepareCloudSession(user)

  const { data: profile, error } = await db
    .from('profiles')
    .select('role, display_name')
    .eq('id', user.id)
    .maybeSingle()

  if (error) console.error('[AdminGuard] Profile lookup error:', error)

  if (profile?.role !== 'admin') {
    console.warn('[AdminGuard] Access Denied.')
    location.href = '/api/unauthorized.html'
    return new Promise(() => { })
  }

  return { user, profile }
}

async function requirePro() {
  if (isSandbox()) {
    await ensureSandboxStorageClean();
    if (typeof renderStandaloneNavBar === 'function') renderStandaloneNavBar();
    return { id: 'sandbox_user', is_sandbox: true };
  }
  const user = await getUser()
  if (!user) {
    const owner = localStorage.getItem('kk_storage_owner');
    if ((owner && owner.startsWith('cloud:')) || localStorage.getItem('kk_current_user_id')) {
      await teardownCloudSession({ redirectUrl: null, skipAuthSignOut: true });
    }
    if (isPublicRoute()) {
      localStorage.setItem('kk_mode', 'sandbox');
      await ensureSandboxStorageClean();
      if (typeof renderStandaloneNavBar === 'function') renderStandaloneNavBar();
      return { id: 'sandbox_user', is_sandbox: true };
    }
    redirectToLoginWithReturnTo();
    return new Promise(() => { })
  }

  await prepareCloudSession(user)
  if (typeof renderStandaloneNavBar === 'function') renderStandaloneNavBar();

  const profile = await getUserProfile()

  if (profile?.role !== 'admin' && profile?.role !== 'pro') {
    console.warn('[ProGuard] Access Denied. User requires Pro tier.')
    location.href = '/api/unauthorized.html'
    return new Promise(() => { })
  }

  return { user, profile }
}

async function signUp(email, pass, displayName) {
  const confirmationUrl = 'https://klasskit.fun/api/confirmation.html';
  return db.auth.signUp({
    email,
    password: pass,
    options: {
      data: { display_name: displayName },
      emailRedirectTo: confirmationUrl
    }
  })
}

async function signIn(email, pass) {
  return db.auth.signInWithPassword({ email, password: pass })
}

async function signOut() {
  if (isSandbox()) {
    await exitSandboxMode('/index.html');
    return;
  }
  await teardownCloudSession({ redirectUrl: '/index.html' });
}

async function switchMode() {
  if (isSandbox()) {
    await exitSandboxMode('/index.html');
    return;
  }
  if (typeof showConfirmModal === 'function') {
    const confirmed = await showConfirmModal(
      'Switching accounts will sign you out and clear saved cloud copies from this browser. Your work stays safe in the cloud.',
      {
        title: 'Switch Account?',
        confirmText: 'Sign Out & Switch',
        cancelText: 'Cancel',
        icon: 'log-out',
        iconColor: 'orange'
      }
    );
    if (!confirmed) return;
  }
  await teardownCloudSession({ redirectUrl: '/index.html' });
}

function clearLocalCache() {
  console.log('[Auth] Clearing local cache...');
  clearAppLocalStorageEntries();
  localStorage.removeItem('kk_current_user_id');
  localStorage.removeItem('kk_storage_owner');
}

function isValidUuid(str) {
  return typeof str === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);
}

const _SIGNED_MEDIA_TOKEN_RE = /(https:\/\/[^"'\s<>\\]*\/storage\/v1\/object\/sign\/klasskit-media\/[^"'?\s<>\\]+)\?token=[^"'\s<>\\]+/g;

function stripSignedMediaTokens(str) {
  if (typeof str !== 'string' || !str.includes('/storage/v1/object/sign/klasskit-media/') || !str.includes('?token=')) {
    return str;
  }
  return str.replace(_SIGNED_MEDIA_TOKEN_RE, '$1');
}
window.stripSignedMediaTokens = stripSignedMediaTokens;

function sanitizeCloudPayload(data) {
  if (!data) return data
  const clean = JSON.parse(JSON.stringify(data))

  const traverse = (obj) => {
    for (const key in obj) {
      const val = obj[key]

      if (typeof val === 'string') {
        const cleanedVal = stripSignedMediaTokens(val)
        const isDataUrl = cleanedVal.startsWith('data:')
        const isTooLong = cleanedVal.length > 10000

        if (isDataUrl || isTooLong) {
          obj[key] = `[STRIPPED_FOR_CLOUD_SECURITY: ${isDataUrl ? 'Media' : 'LargePayload'}]`
        } else if (cleanedVal !== val) {
          obj[key] = cleanedVal
        }
      } else if (typeof val === 'object' && val !== null) {
        traverse(val)
      }
    }
  }

  traverse(clean)
  return clean
}

async function sendPasswordReset(email) {
  if (isSandbox()) return { error: "Password reset isn't available in Guest Mode." };

  const resetUrl = 'https://klasskit.fun/api/reset-password.html';

  return await db.auth.resetPasswordForEmail(email, {
    redirectTo: resetUrl,
  });
}

async function updatePassword(newPassword) {
  if (isSandbox()) return { success: true };
  
  const { data, error } = await db.auth.updateUser({
    password: newPassword
  });
  
  return { data, error };
}

/* ── DATA HELPERS ── */
async function saveProgress(toolKey, data) {
  if (data === null || data === undefined) {
    if (isSandbox()) {
      localStorage.removeItem(`prog_${toolKey}`)
      return
    }
    if (toolKey === 'my-class') {
      localStorage.removeItem(`prog_${toolKey}`)
      return
    }
    const user = await getUser()
    if (!user) {
      localStorage.removeItem(`prog_${toolKey}`)
      return
    }
    const { error } = await db.from('user_progress')
      .delete()
      .eq('user_id', user.id)
      .eq('tool_key', toolKey)
    if (error) {
      console.error(`[SaveProgress] Failed to delete ${toolKey}:`, error)
      return
    }
    localStorage.removeItem(`prog_${toolKey}`)
    return
  }

  localStorage.setItem(`prog_${toolKey}`, JSON.stringify(data))

  if (isSandbox()) return;
  
  // My Class is handled by its own dedicated table (myspace_my_class)
  if (toolKey === 'my-class') return;

  const user = await getUser()
  if (!user) return

  const sanitizedData = sanitizeCloudPayload(data)

  if (
    toolKey !== 'klasskit_hub' &&
    toolKey !== 'hub' &&
    sanitizedData &&
    typeof sanitizedData === 'object' &&
    !Array.isArray(sanitizedData) &&
    Object.keys(sanitizedData).length === 0
  ) {
    return
  }

  const { error } = await db.from('user_progress').upsert(
    {
      user_id: user.id,
      tool_key: toolKey,
      data: sanitizedData,
      updated_at: new Date().toISOString()
    },
    { onConflict: 'user_id,tool_key' }
  )
  if (error) {
    console.error(`[SaveProgress] Failed to save ${toolKey}:`, error)
  }
}

async function loadProgress(toolKey) {
  if (isSandbox()) {
    const local = localStorage.getItem(`prog_${toolKey}`);
    return local ? JSON.parse(local) : null;
  }

  const user = await getUser()
  if (user) {
    // FIX: Explicitly filter by user_id to prevent admin query crashes
    const { data, error } = await db.from('user_progress')
      .select('data')
      .eq('tool_key', toolKey)
      .eq('user_id', user.id)
      .maybeSingle()

    if (error) {
      console.error('[Load] DB Error:', error)
    }

    if (data) {
      localStorage.setItem(`prog_${toolKey}`, JSON.stringify(data.data))
      return data.data
    }
  }

  const local = localStorage.getItem(`prog_${toolKey}`)
  return local ? JSON.parse(local) : null
}

/* ── D&D TOOL HELPERS (tools_dnd table) ── */
async function saveDndSave(toolType, name, stateData, id = null) {
  const localId = id || `local_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

  if (isSandbox()) {
    localStorage.setItem(`dnd_${toolType}_${localId}`, JSON.stringify({ id: localId, name, state_data: stateData, tool_type: toolType }));
    return { id: localId, success: true };
  }

  const user = await getUser();
  if (!user) {
    localStorage.setItem(`dnd_${toolType}_${localId}`, JSON.stringify({ id: localId, name, state_data: stateData, tool_type: toolType }));
    return { id: localId, success: true };
  }

  const sanitizedData = sanitizeCloudPayload(stateData);

  if (id && isValidUuid(id)) {
    const { data, error } = await db.from('tools_dnd')
      .update({ name, state_data: sanitizedData, last_used: new Date().toISOString() })
      .eq('id', id)
      .eq('user_id', user.id)
      .select()
      .single();
    if (error) {
      console.error('[SaveDnd] Update failed:', error);
      return { error };
    }
    return { id: data.id, success: true };
  } else {
    const { data, error } = await db.from('tools_dnd')
      .insert({ user_id: user.id, tool_type: toolType, name, state_data: sanitizedData })
      .select()
      .single();
    if (error) {
      console.error('[SaveDnd] Insert failed:', error);
      return { error };
    }
    return { id: data.id, success: true };
  }
}

async function loadDndSaves(toolType) {
  const loadLocal = () => {
    const saves = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(`dnd_${toolType}_`)) {
        try {
          const item = JSON.parse(localStorage.getItem(key));
          if (item) saves.push(item);
        } catch (_) { /* ignore malformed entries */ }
      }
    }
    return saves;
  };

  if (isSandbox()) return loadLocal();

  const user = await getUser();
  if (user) {
    const { data, error } = await db.from('tools_dnd')
      .select('id, name, state_data, created_at, last_used')
      .eq('user_id', user.id)
      .eq('tool_type', toolType)
      .order('last_used', { ascending: false });

    if (error) {
      console.error('[LoadDnd] Error:', error);
      return [];
    }
    return data || [];
  }

  return loadLocal();
}

async function deleteDndSave(id) {
  if (isSandbox()) {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (key && key.startsWith('dnd_')) {
        try {
          const item = JSON.parse(localStorage.getItem(key) || '{}');
          if (item.id === id) localStorage.removeItem(key);
        } catch (_) {}
      }
    }
    return { success: true };
  }

  const user = await getUser();
  if (!user) return { success: false, error: 'No user' };

  const { error } = await db.from('tools_dnd')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) {
    console.error('[DeleteDnd] Error:', error);
    return { error };
  }
  return { success: true };
}

async function checkUserActivity() {
  const user = await getUser();
  if (!user || user.is_sandbox) {
    return { hasActivity: false, hasMySpace: false };
  }

  const { data, error } = await db
    .from('user_progress')
    .select('tool_key')
    .eq('user_id', user.id);

  if (error) {
    console.error('[Activity] Error checking database:', error);
    return { hasActivity: false, hasMySpace: false };
  }

  if (!data || data.length === 0) {
    return { hasActivity: false, hasMySpace: false };
  }

  const mySpaceKeys = [
    'klasskit_tasks',
    'schedule_events',
    'schedule_class_admin',
    'schedule_class_units',
    'admin_tracker_data',
    'my-class'
  ];

  const hasMySpace = data.some(row => mySpaceKeys.includes(row.tool_key));
  const hasActivity = data.length > 0;

  return { hasActivity, hasMySpace };
}

async function updateDisplayName(displayName) {
  if (isSandbox()) return { success: true };
  const user = await getUser()
  if (!user) return { error: 'Not logged in' }

  const { error: authError } = await db.auth.updateUser({
    data: { display_name: displayName }
  })
  if (authError) return { error: authError.message }

  // FIX: Strictly limit the update payload to only the display_name
  const { error: dbError } = await db
    .from('profiles')
    .update({ display_name: displayName })
    .eq('id', user.id)

  if (dbError) return { error: dbError.message }

  if (_profileCache.userId === user.id && _profileCache.data) {
    _profileCache.data = { ..._profileCache.data, display_name: displayName };
  }

  return { success: true }
}

async function migrateLocalToCloud() {
  /* deprecated: handled by checkAndOfferSandboxImport */
}

function _isNonEmptySandboxJson(raw, extraEmptyValues = []) {
  if (raw === null || raw === undefined) return false;
  const trimmed = String(raw).trim();
  if (!trimmed || trimmed === 'null' || trimmed === 'undefined' || trimmed === '[]' || trimmed === '{}') {
    return false;
  }
  if (extraEmptyValues.includes(trimmed)) return false;
  try {
    const parsed = JSON.parse(trimmed);
    if (Array.isArray(parsed)) return parsed.length > 0;
    if (parsed && typeof parsed === 'object') {
      if (parsed.classes && typeof parsed.classes === 'object' && Object.keys(parsed).length === 1) {
        return Object.keys(parsed.classes).length > 0;
      }
      return Object.keys(parsed).length > 0;
    }
    return Boolean(parsed);
  } catch (_) {
    return true;
  }
}

function hasMigratableSandboxData(entries) {
  if (!entries || typeof entries !== 'object') return false;

  for (const [key, raw] of Object.entries(entries)) {
    if (key.startsWith('prog_') && key !== 'prog_my-class') {
      if (_isNonEmptySandboxJson(raw)) return true;
    }
  }

  if (_isNonEmptySandboxJson(entries.pinnedGameIds)) return true;
  if (_isNonEmptySandboxJson(entries.favoriteGames)) return true;

  return false;
}

async function isCloudAccountEmpty(userId) {
  if (!userId) return false;
  try {
    const checks = await Promise.all([
      db.from('user_progress').select('id').eq('user_id', userId).neq('tool_key', 'klasskit_hub').limit(1),
      db.from('notes').select('id').eq('user_id', userId).limit(1),
      db.from('myspace_events').select('id').eq('user_id', userId).limit(1),
      db.from('myspace_tasks').select('id').eq('user_id', userId).limit(1),
      db.from('myspace_my_class').select('id').eq('user_id', userId).limit(1),
      db.from('myspace_clock').select('id').eq('user_id', userId).limit(1),
      db.from('tools_cardmaker').select('id').eq('user_id', userId).limit(1),
      db.from('tools_puzzlemaker').select('id').eq('user_id', userId).limit(1),
      db.from('tools_worksheetmaker').select('id').eq('user_id', userId).limit(1),
      db.from('tools_dnd').select('id').eq('user_id', userId).limit(1),
      db.from('vtt_maps').select('id').eq('user_id', userId).limit(1),
      db.from('vtt_campaigns').select('id').eq('user_id', userId).limit(1),
      db.from('workshop_lessonparser').select('id').eq('user_id', userId).limit(1),
      db.from('spreadsheets').select('id').eq('user_id', userId).limit(1)
    ]);

    for (const res of checks) {
      if (res.error) {
        console.warn('[SandboxImport] Cloud emptiness check failed:', res.error);
        return false;
      }
      if (Array.isArray(res.data) && res.data.length > 0) {
        return false;
      }
    }
    return true;
  } catch (err) {
    console.warn('[SandboxImport] Cloud emptiness check error:', err);
    return false;
  }
}

async function importSandboxVaultToCloud(user) {
  if (!user || !user.id || user.is_sandbox) return false;
  const snapshot = await readSandboxVaultSnapshot();
  if (!snapshot || !snapshot.entries) return false;

  const entries = snapshot.entries;

  for (const [key, raw] of Object.entries(entries)) {
    if (key.startsWith('prog_') && key !== 'prog_my-class' && raw !== null && raw !== undefined) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed !== null && parsed !== undefined) {
          const toolKey = key.slice('prog_'.length);
          await saveProgress(toolKey, parsed);
        }
      } catch (err) {
        console.warn('[SandboxImport] Failed to import progress key:', key, err);
      }
    }
  }

  const hubImportKeys = [
    'pinnedGameIds',
    'favoriteGames',
    'recentGameIds',
    'openTabs',
    'tabGroups',
    'klasskit_viewMode',
    'klasskit_librarySort',
    'klasskit_defaultHome',
    'klasskit_showRecent',
    'klasskit_autoExpandGroup'
  ];
  const hubState = {};
  for (const key of hubImportKeys) {
    const raw = entries[key];
    if (raw !== null && raw !== undefined) {
      try {
        localStorage.setItem(key, raw);
      } catch (_) {}
      try {
        hubState[key] = JSON.parse(raw);
      } catch (_) {
        hubState[key] = raw;
      }
    }
  }

  if (Object.keys(hubState).length > 0) {
    await saveProgress('klasskit_hub', hubState);
  }

  await setSandboxImportState(user.id, 'imported');
  return true;
}

async function checkAndOfferSandboxImport() {
  if (isSandbox()) return false;
  const user = await getUser();
  if (!user || user.is_sandbox) return false;

  const importState = await getSandboxImportState();
  if (importState?.handledUsers?.[user.id]) return false;

  const snapshot = await readSandboxVaultSnapshot();
  if (!snapshot || !snapshot.entries || !hasMigratableSandboxData(snapshot.entries)) {
    return false;
  }

  const empty = await isCloudAccountEmpty(user.id);
  if (!empty) return false;

  if (typeof showConfirmModal !== 'function') return false;

  const confirmed = await showConfirmModal(
    'Your Cloud account is empty, and you have saved Guest Mode activities on this device. Would you like to copy them to your Cloud account? Your local copy will stay safe.',
    {
      title: 'Move Your Guest Work to Your Account?',
      confirmText: 'Save to Cloud',
      cancelText: 'Start Fresh',
      icon: 'cloud-upload',
      iconColor: 'blue'
    }
  );

  if (confirmed) {
    return await importSandboxVaultToCloud(user);
  } else {
    await setSandboxImportState(user.id, 'dismissed');
    return false;
  }
}

/* ── STORAGE HELPERS ── */
const STORAGE_CONFIG = {
  bucket: 'klasskit-media',
  freeLimit: 2621440,  // 2.5 MB (normal 'user' tier)
  proLimit: 26214400,  // 25 MB ('pro' / 'admin' tier)
  defaultLimit: 2621440,
  quality: 0.8
};

function getTierStorageLimit(role) {
  return (role === 'pro' || role === 'admin') ? STORAGE_CONFIG.proLimit : STORAGE_CONFIG.freeLimit;
}

const _mediaHashCache = new Map();
const _mediaIdPathCache = new Map();

async function _hashBlob(blob) {
  if (!blob) return null;
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.digest === 'function') {
    const buf = await blob.arrayBuffer();
    const digest = await crypto.subtle.digest('SHA-256', buf);
    const bytes = new Uint8Array(digest);
    let hex = '';
    for (let i = 0; i < bytes.length; i++) {
      hex += bytes[i].toString(16).padStart(2, '0');
    }
    return hex;
  }
  return null;
}

function _generateUuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function extractMediaId(urlOrRef) {
  if (!urlOrRef || typeof urlOrRef !== 'string') return null;
  const trimmed = urlOrRef.trim();
  if (trimmed.startsWith('kkmedia://')) {
    const id = trimmed.slice('kkmedia://'.length).split(/[?#]/)[0];
    return isValidUuid(id) ? id : null;
  }
  const storagePath = _extractStoragePath(trimmed);
  if (storagePath) {
    const parts = storagePath.split('/');
    if (parts.length === 2) {
      const base = parts[1].replace(/\.[^/.]+$/, '');
      if (isValidUuid(base)) return base;
    }
  }
  return null;
}

/**
 * Compresses an image file client-side to WebP format using browser-image-compression.
 */
async function compressImage(file) {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') return file;

  const options = {
    maxSizeMB: 0.2, // 200KB
    maxWidthOrHeight: 800,
    useWebWorker: true,
    fileType: 'image/webp'
  };

  try {
    if (typeof imageCompression === 'undefined') {
      console.warn('[Storage] browser-image-compression not loaded. Falling back to original.');
      return file;
    }
    return await imageCompression(file, options);
  } catch (error) {
    console.error('[Storage] Compression failed:', error);
    return file;
  }
}

/**
 * Returns user storage usage: { used, limit, percent }
 */
async function getUserStorageUsage() {
  const user = await getUser();
  if (!user || user.is_sandbox) {
    if (navigator.storage && navigator.storage.estimate) {
      try {
        const estimate = await navigator.storage.estimate();
        const used = estimate.usage || 0;
        const limit = STORAGE_CONFIG.freeLimit;
        const percent = Math.min(100, Math.round((used / limit) * 100));
        return { used, limit, percent, isSandbox: true };
      } catch (e) { }
    }
    return { used: 0, limit: STORAGE_CONFIG.freeLimit, percent: 0, isSandbox: true };
  }

  const { data, error } = await db
    .from('storage_quotas')
    .select('storage_usage, storage_limit')
    .eq('user_id', user.id)
    .maybeSingle();

  let fallbackLimit = STORAGE_CONFIG.freeLimit;
  if (!data?.storage_limit && typeof getProfile === 'function') {
    try {
      const profile = await getProfile();
      fallbackLimit = getTierStorageLimit(profile?.role);
    } catch (_) {}
  }

  if (error || !data) {
    if (error) console.error('[Storage] Usage lookup error:', error);
    return { used: 0, limit: fallbackLimit, percent: 0 };
  }

  const used = data.storage_usage || 0;
  const limit = data.storage_limit || fallbackLimit;
  const percent = Math.min(100, Math.round((used / limit) * 100));

  return { used, limit, percent };
}

/**
 * Fetches KlassKit's global top apps snapshot ranked by total DB save size.
 * Returns [] if the RPC is unavailable or the snapshot table is empty.
 * Uses a short sessionStorage cache (15 min) since rankings update periodically.
 */
async function getGlobalMostUsedApps({ limit = 12, forceRefresh = false } = {}) {
  if (!db) return [];

  const cacheKey = 'kk_global_most_used_apps';
  if (!forceRefresh) {
    try {
      const cached = JSON.parse(sessionStorage.getItem(cacheKey) || 'null');
      if (cached && (Date.now() - cached.ts) < 15 * 60 * 1000 && Array.isArray(cached.rows)) {
        return cached.rows.slice(0, limit);
      }
    } catch (_) { /* ignore malformed cache */ }
  }

  const { data, error } = await db.rpc('get_global_most_used_apps', { p_limit: limit });
  if (error) {
    console.warn('[MostUsedApps] Global RPC lookup failed:', error);
    return [];
  }

  const rows = Array.isArray(data) ? data : [];
  try {
    sessionStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), rows }));
  } catch (_) { /* ignore sessionStorage quota */ }
  return rows;
}

/**
 * Checks whether the signed-in user has already submitted/dismissed the
 * one-time review pop-up, plus how many distinct cloud apps they have saved data in.
 */
async function getMyReviewStatus() {
  if (!db || isSandbox()) return null;
  const user = await getUser();
  if (!user || user.is_sandbox) return null;

  const { data, error } = await db.rpc('get_my_review_status');
  if (error) throw error;
  return data || { status: null, cloud_apps_count: 0 };
}

/**
 * Submits a one-time 1-5 star review with optional comment for the signed-in user.
 */
async function submitUserReview({ rating, comment = '', appsUsedCount = 0 } = {}) {
  if (isSandbox()) throw new Error('Please sign in to submit a review.');
  if (!db) throw new Error('Database client is unavailable.');

  const numericRating = Math.round(Number(rating));
  if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
    throw new Error('Please select a rating from 1 to 5 stars.');
  }

  const trimmedComment = typeof comment === 'string' ? comment.trim().slice(0, 1000) : '';
  const safeCount = Math.max(0, Math.floor(Number(appsUsedCount) || 0));

  const { data, error } = await db.rpc('submit_user_review', {
    p_rating: numericRating,
    p_comment: trimmedComment || null,
    p_apps_used_count: safeCount
  });
  if (error) throw error;
  return data;
}

/**
 * Permanently dismisses the one-time review pop-up for the signed-in user.
 */
async function dismissUserReviewPrompt(appsUsedCount = 0) {
  if (!db || isSandbox()) return null;
  const user = await getUser();
  if (!user || user.is_sandbox) return null;

  const safeCount = Math.max(0, Math.floor(Number(appsUsedCount) || 0));
  const { data, error } = await db.rpc('dismiss_user_review_prompt', {
    p_apps_used_count: safeCount
  });
  if (error) throw error;
  return data;
}

/**
 * Admin-only: lists all submitted reviews and prompt dismissals.
 */
async function adminListUserReviews() {
  if (!db) throw new Error('Database client is unavailable.');
  const { data, error } = await db.rpc('admin_list_user_reviews');
  if (error) throw error;
  return Array.isArray(data) ? data : [];
}

async function _signSinglePath(filePath) {
  const cached = _getCachedSignedUrl(filePath);
  if (cached) return cached;
  const { data, error } = await db.storage
    .from(STORAGE_CONFIG.bucket)
    .createSignedUrl(filePath, SIGNED_URL_TTL_SEC);
  if (error) throw error;
  if (data?.signedUrl) {
    _cacheSignedUrl(filePath, data.signedUrl);
  }
  return data.signedUrl;
}

/**
 * Uploads a media file with compression, content-hash deduplication, flat per-user
 * ID storage ({user_id}/{media_id}.webp), and quota checks.
 * Returns metadata: { id, ref, path, url, deduplicated, sizeBytes }.
 */
async function uploadMediaWithMeta(file, toolId = 'klasskit', setId = null) {
  if (isSandbox()) throw new Error('Cloud picture storage requires signing in.');

  const user = await getUser();
  if (!user || user.is_sandbox) throw new Error('Please sign in first');

  // 1. Compress first so identical images in different formats/names hash identically
  const compressedFile = await compressImage(file);
  const fileSize = compressedFile.size;
  const contentType = compressedFile.type || 'image/webp';
  const ext = contentType === 'image/svg+xml' ? 'svg' : 'webp';

  // 2. Check in-memory and DB deduplication by SHA-256 content hash
  const contentHash = await _hashBlob(compressedFile);
  const cacheKey = contentHash ? `${user.id}:${contentHash}` : null;

  if (cacheKey && _mediaHashCache.has(cacheKey)) {
    const cached = _mediaHashCache.get(cacheKey);
    const url = await _signSinglePath(cached.storagePath);
    return {
      id: cached.id,
      ref: `kkmedia://${cached.id}`,
      path: cached.storagePath,
      url,
      deduplicated: true,
      sizeBytes: cached.sizeBytes
    };
  }

  if (contentHash) {
    try {
      const { data: existing, error: lookupError } = await db
        .from('user_media')
        .select('id, storage_path, size_bytes, original_name')
        .eq('user_id', user.id)
        .eq('content_hash', contentHash)
        .maybeSingle();

      if (!lookupError && existing?.storage_path) {
        _mediaHashCache.set(cacheKey, {
          id: existing.id,
          storagePath: existing.storage_path,
          sizeBytes: existing.size_bytes,
          originalName: existing.original_name
        });
        _mediaIdPathCache.set(existing.id, existing.storage_path);
        const url = await _signSinglePath(existing.storage_path);
        return {
          id: existing.id,
          ref: `kkmedia://${existing.id}`,
          path: existing.storage_path,
          url,
          deduplicated: true,
          sizeBytes: existing.size_bytes
        };
      }
    } catch (_) {
      // Fall through if user_media table hasn't been migrated yet
    }
  }

  // 3. Check quota (only for genuinely new, non-deduplicated images)
  const usage = await getUserStorageUsage();
  if (usage.used + fileSize > usage.limit) {
    const limitMb = (usage.limit / (1024 * 1024)).toFixed(usage.limit % (1024 * 1024) === 0 ? 0 : 1);
    throw new Error(`Your picture storage is full (${limitMb} MB limit). Reuse or remove old pictures in Picture Library.`);
  }

  // 4. Upload to flat per-user folder: {user.id}/{mediaId}.{ext}
  const mediaId = _generateUuid();
  const filePath = `${user.id}/${mediaId}.${ext}`;
  const originalName = (file.name || `${mediaId}.${ext}`).slice(0, 255);

  const { error: uploadError } = await db.storage
    .from(STORAGE_CONFIG.bucket)
    .upload(filePath, compressedFile, {
      contentType,
      upsert: false
    });

  if (uploadError) {
    if (uploadError.message?.toLowerCase().includes('storage quota exceeded')) {
      throw new Error('Your picture storage is full');
    }
    throw uploadError;
  }

  // 5. Register in public.user_media (handle concurrent duplicate race cleanly)
  let finalId = mediaId;
  let finalPath = filePath;
  let deduplicated = false;

  if (contentHash) {
    const { error: insertError } = await db
      .from('user_media')
      .insert({
        id: mediaId,
        user_id: user.id,
        content_hash: contentHash,
        storage_path: filePath,
        original_name: originalName,
        mime_type: contentType,
        size_bytes: fileSize
      });

    if (insertError) {
      if (insertError.code === '23505') {
        // Concurrent upload of the same hash won; remove our redundant object and reuse theirs
        try { await db.storage.from(STORAGE_CONFIG.bucket).remove([filePath]); } catch (_) {}
        const { data: winner } = await db
          .from('user_media')
          .select('id, storage_path, size_bytes, original_name')
          .eq('user_id', user.id)
          .eq('content_hash', contentHash)
          .maybeSingle();
        if (winner?.storage_path) {
          finalId = winner.id;
          finalPath = winner.storage_path;
          deduplicated = true;
        }
      } else {
        console.warn('[Storage] user_media insert warning:', insertError.message);
      }
    }
  }

  if (cacheKey) {
    _mediaHashCache.set(cacheKey, {
      id: finalId,
      storagePath: finalPath,
      sizeBytes: fileSize,
      originalName
    });
  }
  _mediaIdPathCache.set(finalId, finalPath);

  const url = await _signSinglePath(finalPath);
  return {
    id: finalId,
    ref: `kkmedia://${finalId}`,
    path: finalPath,
    url,
    deduplicated,
    sizeBytes: fileSize
  };
}

/**
 * Backwards-compatible wrapper returning the signed URL directly.
 */
async function uploadMedia(file, toolId, setId = null) {
  const result = await uploadMediaWithMeta(file, toolId, setId);
  return result.url;
}

/**
 * Copies a file within the private bucket.
 */
async function copyMedia(fromPath, toPath) {
  if (isSandbox()) return;
  const { error } = await db.storage
    .from(STORAGE_CONFIG.bucket)
    .copy(fromPath, toPath);
  if (error) throw error;
}

const SIGNED_URL_TTL_SEC = 3600;
const SIGNED_URL_CACHE_MS = 50 * 60 * 1000;
const _signedUrlCache = new Map();
let _pendingSignQueue = [];
let _pendingSignTimer = null;

function _extractStoragePath(url) {
  if (!url || typeof url !== 'string' || !url.includes(STORAGE_CONFIG.bucket)) return null;
  const parts = url.split(STORAGE_CONFIG.bucket + '/');
  if (parts.length < 2 || !parts[1]) return null;
  const rawPath = parts[1].split('?')[0];
  try {
    return decodeURIComponent(rawPath);
  } catch (_) {
    return rawPath;
  }
}

function _cacheSignedUrl(filePath, signedUrl) {
  if (!filePath || !signedUrl) return;
  _signedUrlCache.set(filePath, {
    signedUrl,
    expiresAt: Date.now() + SIGNED_URL_CACHE_MS
  });
}

function _getCachedSignedUrl(filePath) {
  const entry = _signedUrlCache.get(filePath);
  if (!entry) return null;
  if (Date.now() >= entry.expiresAt) {
    _signedUrlCache.delete(filePath);
    return null;
  }
  return entry.signedUrl;
}

function _invalidateSignedUrlCache(pathOrPrefix) {
  if (!pathOrPrefix) return;
  if (pathOrPrefix.endsWith('/')) {
    for (const key of _signedUrlCache.keys()) {
      if (key.startsWith(pathOrPrefix)) {
        _signedUrlCache.delete(key);
      }
    }
  } else {
    _signedUrlCache.delete(pathOrPrefix);
  }
}

function _clearSignedUrlCache() {
  _signedUrlCache.clear();
}

const _legacyPathAliasCache = new Map();

async function _resolveLegacyPathAliases(legacyPaths) {
  const uncached = legacyPaths.filter(p => p && !_legacyPathAliasCache.has(p));
  if (uncached.length > 0 && !isSandbox()) {
    try {
      const { data, error } = await db
        .from('user_media')
        .select('storage_path, legacy_paths')
        .overlaps('legacy_paths', uncached);
      if (!error && Array.isArray(data)) {
        for (const row of data) {
          for (const lp of row.legacy_paths || []) {
            if (lp && row.storage_path) _legacyPathAliasCache.set(lp, row.storage_path);
          }
        }
      }
    } catch (_) {}
  }
  const map = new Map();
  for (const p of legacyPaths) {
    if (_legacyPathAliasCache.has(p)) map.set(p, _legacyPathAliasCache.get(p));
  }
  return map;
}

async function _signStoragePathsBatch(paths) {
  const resolvedMap = new Map();
  const missing = [];
  const seen = new Set();

  for (const filePath of paths) {
    if (!filePath || seen.has(filePath)) continue;
    seen.add(filePath);
    const effectivePath = _legacyPathAliasCache.get(filePath) || filePath;
    const cached = _getCachedSignedUrl(effectivePath);
    if (cached) {
      resolvedMap.set(filePath, cached);
    } else {
      missing.push(filePath);
    }
  }

  const failedLegacy = [];
  const CHUNK_SIZE = 100;
  for (let i = 0; i < missing.length; i += CHUNK_SIZE) {
    const chunk = missing.slice(i, i + CHUNK_SIZE);
    const effectiveChunk = chunk.map(p => _legacyPathAliasCache.get(p) || p);
    try {
      const { data, error } = await db.storage
        .from(STORAGE_CONFIG.bucket)
        .createSignedUrls(effectiveChunk, SIGNED_URL_TTL_SEC);

      if (error) {
        console.error('[Storage] Batch URL resolution failed:', error);
        continue;
      }

      if (Array.isArray(data)) {
        data.forEach((item, idx) => {
          const origPath = chunk[idx];
          const itemPath = item?.path || effectiveChunk[idx];
          if (item && !item.error && item.signedUrl && itemPath) {
            _cacheSignedUrl(itemPath, item.signedUrl);
            resolvedMap.set(origPath, item.signedUrl);
          } else if (origPath && origPath.split('/').length > 2 && !_legacyPathAliasCache.has(origPath)) {
            failedLegacy.push(origPath);
          }
        });
      }
    } catch (e) {
      console.error('[Storage] Batch URL resolution error:', e);
    }
  }

  // Fallback for migrated legacy nested paths (user_id/toolId/... -> user_id/uuid.webp)
  if (failedLegacy.length > 0) {
    const aliasMap = await _resolveLegacyPathAliases(failedLegacy);
    const newTargets = Array.from(new Set(aliasMap.values()));
    if (newTargets.length > 0) {
      const targetSigned = await _signStoragePathsBatch(newTargets);
      for (const [origPath, newPath] of aliasMap.entries()) {
        const signed = targetSigned.get(newPath);
        if (signed) resolvedMap.set(origPath, signed);
      }
    }
  }

  return resolvedMap;
}

async function _flushSignedUrlQueue() {
  _pendingSignTimer = null;
  const queue = _pendingSignQueue;
  _pendingSignQueue = [];
  if (queue.length === 0) return;

  const uniquePaths = Array.from(new Set(queue.map(item => item.filePath)));
  const resolvedMap = await _signStoragePathsBatch(uniquePaths);

  for (const item of queue) {
    item.resolve(resolvedMap.get(item.filePath) || item.url);
  }
}

async function _resolveMediaIdsToPaths(ids) {
  const missing = ids.filter(id => id && !_mediaIdPathCache.has(id));
  if (missing.length > 0 && !isSandbox()) {
    try {
      const { data, error } = await db
        .from('user_media')
        .select('id, storage_path')
        .in('id', missing);
      if (!error && Array.isArray(data)) {
        for (const row of data) {
          if (row.id && row.storage_path) {
            _mediaIdPathCache.set(row.id, row.storage_path);
          }
        }
      }
    } catch (_) {}
  }
  const map = new Map();
  for (const id of ids) {
    if (id && _mediaIdPathCache.has(id)) {
      map.set(id, _mediaIdPathCache.get(id));
    }
  }
  return map;
}

/**
 * Resolves an array of media URLs or kkmedia://<id> refs in batched createSignedUrls calls (cached for 50 min).
 */
async function resolveMediaUrls(urls) {
  if (!Array.isArray(urls) || urls.length === 0) return [];
  const unresolvedIds = [];
  const extracted = urls.map(url => {
    const filePath = _extractStoragePath(url);
    const mediaId = !filePath && typeof url === 'string' && url.trim().startsWith('kkmedia://')
      ? extractMediaId(url)
      : null;
    if (mediaId && !_mediaIdPathCache.has(mediaId)) unresolvedIds.push(mediaId);
    return { url, filePath, mediaId };
  });

  if (unresolvedIds.length > 0) {
    await _resolveMediaIdsToPaths(Array.from(new Set(unresolvedIds)));
  }

  const paths = [];
  const items = extracted.map(({ url, filePath, mediaId }) => {
    const resolvedPath = filePath || (mediaId ? _mediaIdPathCache.get(mediaId) : null);
    if (resolvedPath) paths.push(resolvedPath);
    return { url, resolvedPath };
  });

  if (paths.length === 0) return urls.slice();

  const resolvedMap = await _signStoragePathsBatch(paths);
  return items.map(({ url, resolvedPath }) => {
    if (!resolvedPath) return url;
    return resolvedMap.get(resolvedPath) || url;
  });
}

/**
 * Resolves a stored media URL or kkmedia://<id> ref to a signed URL if it belongs to our private bucket.
 * Coalesces same-tick concurrent calls into batched createSignedUrls requests and caches results.
 */
async function resolveMediaUrl(url) {
  let filePath = _extractStoragePath(url);
  if (!filePath && typeof url === 'string' && url.trim().startsWith('kkmedia://')) {
    const mediaId = extractMediaId(url);
    if (!mediaId) return url;
    if (_mediaIdPathCache.has(mediaId)) {
      filePath = _mediaIdPathCache.get(mediaId);
    } else {
      const resolved = await _resolveMediaIdsToPaths([mediaId]);
      filePath = resolved.get(mediaId) || null;
    }
  }
  if (!filePath) return url;

  const cached = _getCachedSignedUrl(filePath);
  if (cached) return cached;

  return new Promise(resolve => {
    _pendingSignQueue.push({ filePath, url, resolve });
    if (!_pendingSignTimer) {
      _pendingSignTimer = setTimeout(_flushSignedUrlQueue, 0);
    }
  });
}

function _evictMediaCachesForPath(filePath) {
  if (!filePath) return;
  _invalidateSignedUrlCache(filePath);
  for (const [k, v] of _mediaHashCache.entries()) {
    if (v?.storagePath === filePath) _mediaHashCache.delete(k);
  }
  for (const [id, p] of _mediaIdPathCache.entries()) {
    if (p === filePath) _mediaIdPathCache.delete(id);
  }
}

/**
 * Deletes a media file; DB trigger sync_storage_on_delete() updates storage_quotas atomically.
 * Also removes any matching public.user_media registry entry.
 */
async function deleteMedia(filePath) {
  if (isSandbox()) return;

  const user = await getUser();
  if (!user || user.is_sandbox) return;

  const { error } = await db.storage.from(STORAGE_CONFIG.bucket).remove([filePath]);
  if (error) {
    if (error.message?.includes('sync_storage_on_delete') || error.message?.includes('schema mismatch')) {
      const fix = new Error(
        'Account setup couldn\'t finish removing this picture due to a site configuration issue. Please contact your KlassKit administrator.'
      );
      fix.cause = error;
      throw fix;
    }
    throw error;
  }

  try {
    await db.from('user_media').delete().eq('user_id', user.id).eq('storage_path', filePath);
  } catch (_) {}

  _evictMediaCachesForPath(filePath);
  return { success: true };
}

/**
 * Helper to delete media file from its Supabase URL or kkmedia://<id> ref.
 */
async function deleteMediaFromUrl(url) {
  let path = _extractStoragePath(url);
  if (!path && typeof url === 'string' && url.trim().startsWith('kkmedia://')) {
    const mediaId = extractMediaId(url);
    if (mediaId) {
      const resolved = await _resolveMediaIdsToPaths([mediaId]);
      path = resolved.get(mediaId) || null;
    }
  }
  if (!path) return;
  try {
    await deleteMedia(path);
  } catch (e) {
    console.warn('[Storage] URL-based deletion failed:', e);
  }
}

/**
 * Deletes all files inside a storage folder; DB triggers update storage_quotas atomically.
 */
async function deleteFolder(folderPath) {
  if (isSandbox()) return;
  const user = await getUser();
  if (!user || user.is_sandbox) return;

  try {
    // 1. List files in folder
    const { data: items, error: listError } = await db.storage
      .from(STORAGE_CONFIG.bucket)
      .list(folderPath, { limit: 1000 });

    if (listError || !items || items.length === 0) return;

    const files = items.filter(f => f.id !== null && f.name !== '.emptyFolderPlaceholder');
    if (files.length === 0) return;

    // 2. Remove in chunks of 100
    const totalSize = files.reduce((sum, f) => sum + (f.metadata?.size || 0), 0);
    const filePaths = files.map(f => `${folderPath}/${f.name}`);

    const CHUNK_SIZE = 100;
    for (let i = 0; i < filePaths.length; i += CHUNK_SIZE) {
      const chunk = filePaths.slice(i, i + CHUNK_SIZE);
      const { error: delError } = await db.storage
        .from(STORAGE_CONFIG.bucket)
        .remove(chunk);
      if (delError) throw delError;
    }

    const prefix = folderPath.endsWith('/') ? folderPath : `${folderPath}/`;
    _invalidateSignedUrlCache(prefix);
    return { success: true, freed: totalSize };
  } catch (e) {
    console.error('[Storage] Folder deletion failed:', e);
    throw e;
  }
}

/**
 * Lists all cloud media files for the signed-in user via single indexed SQL RPC.
 * Returns null if the RPC hasn't been deployed yet so callers can fall back cleanly.
 */
async function listUserMediaFiles() {
  if (isSandbox()) return [];
  const user = await getCloudUser();
  if (!user) return [];

  const { data, error } = await db.rpc('user_list_my_media');
  if (error) {
    if (
      error.code === '42883' ||
      error.code === 'PGRST202' ||
      error.message?.includes('user_list_my_media')
    ) {
      return null;
    }
    throw error;
  }

  return (data || []).map(row => {
    if (row.media_id && row.full_path) {
      _mediaIdPathCache.set(row.media_id, row.full_path);
      if (row.content_hash) {
        _mediaHashCache.set(`${user.id}:${row.content_hash}`, {
          id: row.media_id,
          storagePath: row.full_path,
          sizeBytes: Number(row.size_bytes) || 0,
          originalName: row.original_name || row.file_name
        });
      }
    }
    return {
      mediaId: row.media_id || null,
      contentHash: row.content_hash || null,
      originalName: row.original_name || row.file_name,
      name: row.file_name,
      fullPath: row.full_path,
      created_at: row.created_at,
      updated_at: row.updated_at,
      metadata: { size: Number(row.size_bytes) || 0 }
    };
  });
}

/**
 * Batch-deletes media files and cleans up matching public.user_media rows + caches.
 */
async function deleteMediaFiles(filePaths) {
  if (isSandbox() || !Array.isArray(filePaths) || filePaths.length === 0) return { success: true };
  const user = await getCloudUser();
  if (!user) return { success: false };

  const CHUNK_SIZE = 100;
  for (let i = 0; i < filePaths.length; i += CHUNK_SIZE) {
    const chunk = filePaths.slice(i, i + CHUNK_SIZE);
    const { error } = await db.storage.from(STORAGE_CONFIG.bucket).remove(chunk);
    if (error) throw error;
    try {
      await db.from('user_media').delete().eq('user_id', user.id).in('storage_path', chunk);
    } catch (_) {}
    chunk.forEach(_evictMediaCachesForPath);
  }
  return { success: true };
}

/**
 * Migrates legacy nested app-folder files ({user_id}/{toolId}/...) into the flat
 * per-user ID registry ({user_id}/{media_id}.webp), deduplicating by SHA-256 and
 * recording legacy_paths so existing saved sets continue to resolve.
 */
async function migrateLegacyMedia({ onProgress } = {}) {
  if (isSandbox()) return { migrated: 0, deduplicated: 0, freedBytes: 0, failed: 0 };
  const user = await getCloudUser();
  if (!user) throw new Error('Please sign in first');

  const allFiles = await listUserMediaFiles();
  if (!Array.isArray(allFiles)) return { migrated: 0, deduplicated: 0, freedBytes: 0, failed: 0 };

  const legacyFiles = allFiles.filter(f => !f.mediaId && f.fullPath && f.fullPath.split('/').length > 2);
  let migrated = 0;
  let deduplicated = 0;
  let freedBytes = 0;
  let failed = 0;

  for (let i = 0; i < legacyFiles.length; i++) {
    const item = legacyFiles[i];
    if (typeof onProgress === 'function') {
      onProgress({ current: i + 1, total: legacyFiles.length, name: item.name });
    }
    try {
      const signedUrl = await _signSinglePath(item.fullPath);
      const resp = await fetch(signedUrl);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const blob = await resp.blob();
      const contentHash = await _hashBlob(blob);
      if (!contentHash) throw new Error('Hashing unavailable');

      const { data: existing } = await db
        .from('user_media')
        .select('id, storage_path, legacy_paths, size_bytes')
        .eq('user_id', user.id)
        .eq('content_hash', contentHash)
        .maybeSingle();

      if (existing?.id) {
        const nextLegacy = Array.from(new Set([...(existing.legacy_paths || []), item.fullPath]));
        await db.from('user_media').update({ legacy_paths: nextLegacy }).eq('id', existing.id);
        await db.storage.from(STORAGE_CONFIG.bucket).remove([item.fullPath]);
        _evictMediaCachesForPath(item.fullPath);
        _legacyPathAliasCache.set(item.fullPath, existing.storage_path);
        deduplicated++;
        freedBytes += Number(item.metadata?.size || blob.size || 0);
      } else {
        const mediaId = _generateUuid();
        const ext = (blob.type === 'image/svg+xml' || item.name?.endsWith('.svg')) ? 'svg' : 'webp';
        const flatPath = `${user.id}/${mediaId}.${ext}`;
        const { error: upErr } = await db.storage
          .from(STORAGE_CONFIG.bucket)
          .upload(flatPath, blob, { contentType: blob.type || 'image/webp', upsert: false });
        if (upErr) throw upErr;

        const { error: insErr } = await db.from('user_media').insert({
          id: mediaId,
          user_id: user.id,
          content_hash: contentHash,
          storage_path: flatPath,
          original_name: item.name || `${mediaId}.${ext}`,
          mime_type: blob.type || 'image/webp',
          size_bytes: blob.size || Number(item.metadata?.size) || 0,
          legacy_paths: [item.fullPath]
        });
        if (insErr) throw insErr;

        await db.storage.from(STORAGE_CONFIG.bucket).remove([item.fullPath]);
        _evictMediaCachesForPath(item.fullPath);
        _legacyPathAliasCache.set(item.fullPath, flatPath);
        _mediaIdPathCache.set(mediaId, flatPath);
        migrated++;
      }
    } catch (err) {
      console.warn('[Storage] Legacy migration failed for', item.fullPath, err);
      failed++;
    }
  }

  try { await recalculateUserStorage(user.id); } catch (_) {}
  return { migrated, deduplicated, freedBytes, failed };
}

/**
 * Resolves raw bucket object paths to signed URLs using chunked batches and 50-min cache.
 */
async function signStoragePaths(filePaths) {
  if (isSandbox() || !Array.isArray(filePaths) || filePaths.length === 0) return {};
  const resolvedMap = await _signStoragePathsBatch(filePaths);
  return Object.fromEntries(resolvedMap);
}

/**
 * Reconciles total storage usage for the current user (or target user for admins)
 * directly on Postgres via RPC, avoiding recursive storage.list() browser walks.
 */
async function recalculateUserStorage(userId) {
  if (isSandbox()) return { used: 0, limit: STORAGE_CONFIG.defaultLimit, fileCount: 0 };

  const currentUser = await getCloudUser();
  if (!currentUser) return { used: 0, limit: STORAGE_CONFIG.defaultLimit, fileCount: 0 };

  try {
    const isTargetingOtherUser = Boolean(userId && userId !== currentUser.id);
    const { data, error } = isTargetingOtherUser
      ? await db.rpc('admin_reconcile_storage_quotas', { p_user_id: userId })
      : await db.rpc('user_reconcile_my_storage');

    if (error) throw error;

    return {
      used: Number(data?.used ?? data?.storage_usage) || 0,
      limit: Number(data?.limit) || STORAGE_CONFIG.defaultLimit,
      fileCount: Number(data?.file_count) || 0
    };
  } catch (err) {
    console.error(`[Storage] Recalculate failed for ${userId || currentUser.id}:`, err);
    throw err;
  }
}

/**
 * Deletes all cloud media files for a user; DB triggers update storage_quotas atomically.
 */
async function clearUserStorage(userId) {
  if (isSandbox()) return { deletedCount: 0 };

  const filePaths = [];

  async function walk(path) {
    const { data: items, error } = await db.storage.from(STORAGE_CONFIG.bucket).list(path, { limit: 1000 });
    if (error) {
      if (error.message?.includes('not found')) return;
      throw error;
    }

    for (const item of items || []) {
      if (item.id === null) {
        await walk(`${path}/${item.name}`);
      } else {
        filePaths.push(`${path}/${item.name}`);
      }
    }
  }

  try {
    await walk(userId);

    if (filePaths.length > 0) {
      const CHUNK_SIZE = 100;
      for (let i = 0; i < filePaths.length; i += CHUNK_SIZE) {
        const chunk = filePaths.slice(i, i + CHUNK_SIZE);
        const { error: removeError } = await db.storage
          .from(STORAGE_CONFIG.bucket)
          .remove(chunk);
        if (removeError) throw removeError;
      }
    }

    _invalidateSignedUrlCache(`${userId}/`);
    return { deletedCount: filePaths.length };
  } catch (err) {
    console.error(`[Storage] Clear storage failed for ${userId}:`, err);
    throw err;
  }
}

/**
 * Replaces an existing media file (overwrites).
 */
async function replaceMedia(oldPath, newFile, activityId) {
  if (oldPath) await deleteMedia(oldPath).catch(() => {});
  return await uploadMedia(newFile, activityId);
}

/* ── VTT HELPERS (vtt_maps, vtt_walls, vtt_tokens, vtt_token_library, vtt_campaigns) ── */

// ── Campaigns ──────────────────────────────────────────────────────────────

async function vttLoadCampaigns() {
  if (isSandbox()) {
    const raw = localStorage.getItem('vtt_campaigns');
    return raw ? JSON.parse(raw) : [];
  }
  const user = await getUser();
  if (!user) return [];
  const { data, error } = await db.from('vtt_campaigns')
    .select('id, name, created_at')
    .eq('user_id', user.id)
    .order('created_at', { ascending: true });
  if (error) { console.error('[VTT] loadCampaigns:', error); return []; }
  return data || [];
}

async function vttSaveCampaign(campaign) {
  if (isSandbox()) {
    const all = JSON.parse(localStorage.getItem('vtt_campaigns') || '[]');
    const idx = all.findIndex(c => c.id === campaign.id);
    if (idx >= 0) all[idx] = campaign; else all.push(campaign);
    localStorage.setItem('vtt_campaigns', JSON.stringify(all));
    return { id: campaign.id, success: true };
  }
  const user = await getUser();
  if (!user) return { error: 'Please sign in first' };
  if (campaign.id && isValidUuid(campaign.id)) {
    const { error } = await db.from('vtt_campaigns')
      .update({ name: campaign.name })
      .eq('id', campaign.id).eq('user_id', user.id);
    if (error) { console.error('[VTT] saveCampaign update:', error); return { error }; }
    return { id: campaign.id, success: true };
  }
  const { data, error } = await db.from('vtt_campaigns')
    .insert({ user_id: user.id, name: campaign.name })
    .select('id').single();
  if (error) { console.error('[VTT] saveCampaign insert:', error); return { error }; }
  return { id: data.id, success: true };
}

async function vttDeleteCampaign(id) {
  if (isSandbox()) {
    const all = JSON.parse(localStorage.getItem('vtt_campaigns') || '[]');
    localStorage.setItem('vtt_campaigns', JSON.stringify(all.filter(c => c.id !== id)));
    return { success: true };
  }
  const user = await getUser();
  if (!user) return { error: 'Please sign in first' };
  const { error } = await db.from('vtt_campaigns').delete().eq('id', id).eq('user_id', user.id);
  if (error) { console.error('[VTT] deleteCampaign:', error); return { error }; }
  return { success: true };
}

// ── Maps ───────────────────────────────────────────────────────────────────

async function vttLoadMaps(campaignId = null) {
  if (isSandbox()) {
    const raw = localStorage.getItem('vtt_maps');
    const all = raw ? JSON.parse(raw) : [];
    return campaignId ? all.filter(m => m.campaign_id === campaignId) : all;
  }
  const user = await getUser();
  if (!user) return [];
  let query = db.from('vtt_maps')
    .select('id, name, campaign_id, grid_cols, grid_rows, grid_size, grid_metres_per_square, is_grid_visible, los_enabled, los_dark_map, los_view_distance, image_url, updated_at')
    .eq('user_id', user.id)
    .order('updated_at', { ascending: false });
  if (campaignId) query = query.eq('campaign_id', campaignId);
  const { data, error } = await query;
  if (error) { console.error('[VTT] loadMaps:', error); return []; }
  return data || [];
}

async function vttSaveMap(map) {
  const { id, name, campaign_id, grid_cols, grid_rows, grid_size, grid_metres_per_square,
    is_grid_visible, los_enabled, los_dark_map, los_view_distance, image_url, image_path } = map;

  if (isSandbox()) {
    const all = JSON.parse(localStorage.getItem('vtt_maps') || '[]');
    const idx = all.findIndex(m => m.id === id);
    const entry = { ...map };
    if (idx >= 0) all[idx] = entry; else all.push(entry);
    localStorage.setItem('vtt_maps', JSON.stringify(all));
    return { id, success: true };
  }
  const user = await getUser();
  if (!user) return { error: 'Please sign in first' };

  const payload = { name, campaign_id: campaign_id || null, grid_cols, grid_rows, grid_size,
    grid_metres_per_square, is_grid_visible, los_enabled, los_dark_map, los_view_distance,
    image_url: stripSignedMediaTokens(image_url), image_path };

  if (id && isValidUuid(id)) {
    const { error } = await db.from('vtt_maps').update(payload).eq('id', id).eq('user_id', user.id);
    if (error) { console.error('[VTT] saveMap update:', error); return { error }; }
    return { id, success: true };
  }
  const { data, error } = await db.from('vtt_maps')
    .insert({ user_id: user.id, ...payload }).select('id').single();
  if (error) { console.error('[VTT] saveMap insert:', error); return { error }; }
  return { id: data.id, success: true };
}

async function vttDeleteMap(id) {
  if (isSandbox()) {
    const all = JSON.parse(localStorage.getItem('vtt_maps') || '[]');
    localStorage.setItem('vtt_maps', JSON.stringify(all.filter(m => m.id !== id)));
    return { success: true };
  }
  const user = await getUser();
  if (!user) return { error: 'Please sign in first' };
  const { error } = await db.from('vtt_maps').delete().eq('id', id).eq('user_id', user.id);
  if (error) { console.error('[VTT] deleteMap:', error); return { error }; }
  return { success: true };
}

// ── Walls ──────────────────────────────────────────────────────────────────
// One row per map in vtt_wall_data; segments stored as a JSONB array.

async function vttLoadWalls(mapId) {
  if (isSandbox()) {
    const raw = localStorage.getItem(`vtt_wall_data_${mapId}`);
    return raw ? JSON.parse(raw) : { walls: [], openings: [] };
  }
  const user = await getUser();
  if (!user) return { walls: [], openings: [] };
  const { data, error } = await db.from('vtt_wall_data')
    .select('segments')
    .eq('map_id', mapId).eq('user_id', user.id)
    .maybeSingle();
  if (error) { console.error('[VTT] loadWalls:', error); return { walls: [], openings: [] }; }
  return data?.segments || { walls: [], openings: [] };
}

function _roundCoords(w) {
  return {
    ...w,
    x1: Math.round(w.x1 * 100) / 100,
    y1: Math.round(w.y1 * 100) / 100,
    x2: Math.round(w.x2 * 100) / 100,
    y2: Math.round(w.y2 * 100) / 100,
  };
}

async function vttSaveWalls(mapId, payload) {
  const segments = {
    walls:    (payload.walls    || []).map(_roundCoords),
    openings: (payload.openings || []).map(_roundCoords),
  };
  if (isSandbox()) {
    localStorage.setItem(`vtt_wall_data_${mapId}`, JSON.stringify(segments));
    return { success: true };
  }
  const user = await getUser();
  if (!user) return { error: 'Please sign in first' };
  const { error } = await db.from('vtt_wall_data')
    .upsert({ map_id: mapId, user_id: user.id, segments }, { onConflict: 'map_id' });
  if (error) { console.error('[VTT] saveWalls:', error); return { error }; }
  return { success: true };
}

// ── Tokens (placed on map) ─────────────────────────────────────────────────

async function vttLoadTokens(mapId) {
  if (isSandbox()) {
    const raw = localStorage.getItem(`vtt_tokens_${mapId}`);
    return raw ? JSON.parse(raw) : [];
  }
  const user = await getUser();
  if (!user) return [];
  const { data, error } = await db.from('vtt_tokens')
    .select('id, name, image_url, x, y, size, is_pc')
    .eq('map_id', mapId).eq('user_id', user.id);
  if (error) { console.error('[VTT] loadTokens:', error); return []; }
  return data || [];
}

function _generateUuidV4() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : ((r & 0x3) | 0x8)).toString(16);
  });
}

async function vttSaveTokens(mapId, tokens) {
  if (isSandbox()) {
    localStorage.setItem(`vtt_tokens_${mapId}`, JSON.stringify(tokens));
    return { success: true };
  }
  const user = await getUser();
  if (!user || user.is_sandbox) return { error: 'Please sign in first' };

  if (!Array.isArray(tokens) || tokens.length === 0) {
    const { error } = await db.from('vtt_tokens')
      .delete()
      .eq('map_id', mapId)
      .eq('user_id', user.id);
    if (error) { console.error('[VTT] saveTokens delete:', error); return { error }; }
    return { success: true };
  }

  // Upsert all current tokens first so a network/validation failure never destroys existing data
  const rows = tokens.map(t => ({
    id: isValidUuid(t.id) ? t.id : _generateUuidV4(),
    map_id: mapId,
    user_id: user.id,
    name: t.name || '',
    image_url: stripSignedMediaTokens(t.imageUrl || t.image_url || null),
    x: t.x ?? null,
    y: t.y ?? null,
    size: t.size || 1,
    is_pc: t.isPC !== false
  }));

  const { error: upsertErr } = await db.from('vtt_tokens')
    .upsert(rows, { onConflict: 'id' });
  if (upsertErr) { console.error('[VTT] saveTokens upsert:', upsertErr); return { error: upsertErr }; }

  // Prune any tokens removed from this map
  const keptIds = new Set(rows.map(r => r.id));
  const { data: existing, error: listErr } = await db.from('vtt_tokens')
    .select('id')
    .eq('map_id', mapId)
    .eq('user_id', user.id);
  if (listErr) { console.error('[VTT] saveTokens prune list:', listErr); return { error: listErr }; }

  const staleIds = (existing || []).map(r => r.id).filter(id => !keptIds.has(id));
  const CHUNK_SIZE = 100;
  for (let i = 0; i < staleIds.length; i += CHUNK_SIZE) {
    const chunk = staleIds.slice(i, i + CHUNK_SIZE);
    const { error: delErr } = await db.from('vtt_tokens')
      .delete()
      .eq('map_id', mapId)
      .eq('user_id', user.id)
      .in('id', chunk);
    if (delErr) { console.error('[VTT] saveTokens prune delete:', delErr); return { error: delErr }; }
  }

  return { success: true };
}

// ── Token Library ──────────────────────────────────────────────────────────

async function vttLoadTokenLibrary() {
  if (isSandbox()) {
    const raw = localStorage.getItem('vtt_token_library');
    return raw ? JSON.parse(raw) : [];
  }
  const user = await getUser();
  if (!user) return [];
  const { data, error } = await db.from('vtt_token_library')
    .select('id, name, image_url, created_at')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });
  if (error) { console.error('[VTT] loadTokenLibrary:', error); return []; }
  return data || [];
}

async function vttSaveTokenLibraryEntry(entry) {
  if (isSandbox()) {
    const all = JSON.parse(localStorage.getItem('vtt_token_library') || '[]');
    all.unshift(entry);
    localStorage.setItem('vtt_token_library', JSON.stringify(all));
    return { id: entry.id, success: true };
  }
  const user = await getUser();
  if (!user) return { error: 'Please sign in first' };
  const { data, error } = await db.from('vtt_token_library')
    .insert({ user_id: user.id, name: entry.name, image_url: stripSignedMediaTokens(entry.image_url), image_path: entry.image_path })
    .select('id').single();
  if (error) { console.error('[VTT] saveTokenLibraryEntry:', error); return { error }; }
  return { id: data.id, success: true };
}

async function vttDeleteTokenLibraryEntry(id) {
  if (isSandbox()) {
    const all = JSON.parse(localStorage.getItem('vtt_token_library') || '[]');
    localStorage.setItem('vtt_token_library', JSON.stringify(all.filter(e => e.id !== id)));
    return { success: true };
  }
  const user = await getUser();
  if (!user) return { error: 'Please sign in first' };
  const { error } = await db.from('vtt_token_library').delete().eq('id', id).eq('user_id', user.id);
  if (error) { console.error('[VTT] deleteTokenLibraryEntry:', error); return { error }; }
  return { success: true };
}

/* ── STANDALONE PUBLIC APP NAVIGATION BAR (SEO / PRODUCT-LED FUNNEL) ── */
function renderStandaloneNavBar() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.self !== window.top) return;
  if (!isPublicAppRoute()) return;
  const params = new URLSearchParams(window.location.search);
  if (params.has('player') || params.has('student')) return;
  try {
    if (sessionStorage.getItem('kk_standalone_bar_dismissed') === '1') return;
  } catch (_) {}

  if (!document.body) {
    document.addEventListener('DOMContentLoaded', renderStandaloneNavBar, { once: true });
    return;
  }

  const existing = document.getElementById('kk-standalone-bar');
  if (existing) {
    const sandboxActive = isSandbox();
    const authLink = existing.querySelector('[data-kk-standalone-auth]');
    const sepEl = existing.querySelector('.kk-sb-sep');
    if (sepEl) sepEl.style.display = sandboxActive ? 'inline' : 'none';
    if (authLink) {
      authLink.style.display = sandboxActive ? 'inline-flex' : 'none';
      authLink.href = getLoginUrlWithReturnTo();
    }
    return;
  }

  if (!document.getElementById('kk-standalone-bar-style')) {
    const style = document.createElement('style');
    style.id = 'kk-standalone-bar-style';
    style.textContent = `
      #kk-standalone-bar {
        position: fixed;
        bottom: 10px;
        right: 12px;
        z-index: 9990;
        display: inline-flex;
        align-items: center;
        gap: 8px;
        max-width: calc(100vw - 24px);
        padding: 5px 10px;
        border-radius: 9999px;
        border: 2px solid var(--border-primary, #1e293b);
        background: var(--bg-card, rgba(255, 255, 255, 0.94));
        color: var(--text-primary, #1e293b);
        box-shadow: 3px 3px 0 var(--shadow-color, rgba(30, 41, 59, 0.25));
        font-family: 'Nunito', system-ui, -apple-system, sans-serif;
        font-size: 11px;
        font-weight: 800;
        line-height: 1.2;
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
      }
      html.dark #kk-standalone-bar {
        background: var(--bg-card, rgba(15, 23, 42, 0.92));
        color: var(--text-primary, #f8fafc);
        border-color: var(--border-primary, #475569);
      }
      #kk-standalone-bar a {
        color: inherit;
        text-decoration: none;
        display: inline-flex;
        align-items: center;
        gap: 5px;
        white-space: nowrap;
      }
      #kk-standalone-bar a:hover {
        text-decoration: underline;
      }
      #kk-standalone-bar .kk-sb-dot {
        width: 7px;
        height: 7px;
        border-radius: 9999px;
        background: var(--color-blue, #1ea7fd);
        flex-shrink: 0;
      }
      #kk-standalone-bar .kk-sb-label-short { display: none; }
      @media (max-width: 639px) {
        #kk-standalone-bar .kk-sb-label-full { display: none; }
        #kk-standalone-bar .kk-sb-label-short { display: inline; }
      }
      #kk-standalone-bar .kk-sb-sep {
        opacity: 0.35;
        user-select: none;
      }
      #kk-standalone-bar .kk-sb-auth {
        color: var(--color-blue, #1ea7fd);
      }
      #kk-standalone-bar .kk-sb-close {
        background: transparent;
        border: none;
        color: inherit;
        opacity: 0.6;
        cursor: pointer;
        padding: 0 2px;
        font-size: 14px;
        line-height: 1;
      }
      #kk-standalone-bar .kk-sb-close:hover { opacity: 1; }
      @media print {
        #kk-standalone-bar { display: none !important; }
      }
    `;
    document.head.appendChild(style);
  }

  const bar = document.createElement('nav');
  bar.id = 'kk-standalone-bar';
  bar.className = 'no-print print:hidden';
  bar.setAttribute('aria-label', 'KlassKit Navigation');

  const hubLink = document.createElement('a');
  hubLink.href = '/hub.html';
  hubLink.title = 'Open KlassKit Activity Hub';
  hubLink.innerHTML = '<span class="kk-sb-dot" aria-hidden="true"></span><span class="kk-sb-label-full">More Free English Teaching Tools on KlassKit</span><span class="kk-sb-label-short">KlassKit Hub</span>';

  const sep = document.createElement('span');
  sep.className = 'kk-sb-sep';
  sep.setAttribute('aria-hidden', 'true');
  sep.textContent = '·';
  sep.style.display = isSandbox() ? 'inline' : 'none';

  const authLink = document.createElement('a');
  authLink.className = 'kk-sb-auth';
  authLink.setAttribute('data-kk-standalone-auth', '1');
  authLink.href = getLoginUrlWithReturnTo();
  authLink.textContent = 'Guest Mode · Sign in to save';
  authLink.style.display = isSandbox() ? 'inline-flex' : 'none';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'kk-sb-close';
  closeBtn.setAttribute('aria-label', 'Dismiss KlassKit bar');
  closeBtn.title = 'Dismiss';
  closeBtn.textContent = '×';
  closeBtn.addEventListener('click', () => {
    try { sessionStorage.setItem('kk_standalone_bar_dismissed', '1'); } catch (_) {}
    bar.remove();
  });

  bar.appendChild(hubLink);
  bar.appendChild(sep);
  bar.appendChild(authLink);
  bar.appendChild(closeBtn);
  document.body.appendChild(bar);
}

if (typeof window !== 'undefined') {
  window.isPrivateRoute = isPrivateRoute;
  window.isPublicRoute = isPublicRoute;
  window.isPublicAppRoute = isPublicAppRoute;
  window.getLoginUrlWithReturnTo = getLoginUrlWithReturnTo;
  window.promptSignInForCloud = promptSignInForCloud;
  window.renderStandaloneNavBar = renderStandaloneNavBar;
  window.getMyReviewStatus = getMyReviewStatus;
  window.submitUserReview = submitUserReview;
  window.dismissUserReviewPrompt = dismissUserReviewPrompt;
  window.adminListUserReviews = adminListUserReviews;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', renderStandaloneNavBar, { once: true });
  } else {
    renderStandaloneNavBar();
  }
}

