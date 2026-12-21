#!/usr/bin/env node
/**
 * Read-only meta-file drift auditor for KlassKit.
 * Checks games.json, README.md, package*.json, sw.js, manifest.json,
 * index.html, hub.html, sitemap.xml, docs/COMPONENT-APIS.md, and scripts/build-seo.mjs.
 *
 * Usage:
 *   node .agents/skills/chore/scripts/audit-meta.mjs [--strict]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(scriptDir, '../../../..');
const strict = process.argv.includes('--strict');

const VALID_CATEGORIES = new Set([
  'printable',
  'tool',
  'game',
  'workshop',
  'world',
  'myspace',
  'under-construction',
]);

const findings = { fail: [], warn: [], ok: [] };

function ok(section, msg) {
  findings.ok.push(`[${section}] ${msg}`);
}
function warn(section, msg) {
  findings.warn.push(`[${section}] ${msg}`);
}
function fail(section, msg) {
  findings.fail.push(`[${section}] ${msg}`);
}

function readText(rel) {
  const full = path.join(root, rel);
  return fs.existsSync(full) ? fs.readFileSync(full, 'utf8') : null;
}

function readJson(rel) {
  const raw = readText(rel);
  if (raw === null) return null;
  return JSON.parse(raw);
}

function getLocalDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function walkFiles(dir, predicate, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, predicate, out);
    } else if (predicate(full, entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function listDirFiles(relDir, ext) {
  const full = path.join(root, relDir);
  if (!fs.existsSync(full)) return [];
  return fs
    .readdirSync(full, { withFileTypes: true })
    .filter((d) => d.isFile() && (!ext || d.name.endsWith(ext)))
    .map((d) => d.name)
    .sort();
}

function isPublicAppEntry(app) {
  if (!app || app.active === false) return false;
  if (app.category === 'myspace' || app.category === 'under-construction') return false;
  const relPath = String(app.path || '').replace(/^\.\//, '');
  if (!relPath) return false;
  if (
    relPath.startsWith('apps/my-space/') ||
    relPath.startsWith('admin/') ||
    relPath.includes('/editor') ||
    relPath.includes('/pages/')
  ) {
    return false;
  }
  return fs.existsSync(path.join(root, relPath));
}

// ---------- 1. Load core files ----------
let catalog;
try {
  catalog = readJson('games.json');
  if (!catalog || !Array.isArray(catalog.games)) {
    throw new Error('games.json is missing or games array is invalid');
  }
} catch (err) {
  fail('catalog', `Cannot parse games.json: ${err.message}`);
  printReport();
  process.exit(1);
}

const pkg = readJson('package.json');
const pkgLock = readJson('package-lock.json');
const sw = readText('sw.js');
const readme = readText('README.md');
const manifest = readJson('manifest.json');
const indexHtml = readText('index.html');
const hubHtml = readText('hub.html');
const sitemapXml = readText('sitemap.xml');
const compApis = readText('docs/COMPONENT-APIS.md');
const buildSeo = readText('scripts/build-seo.mjs');

// ---------- 2. Versions ----------
const versions = {};
if (catalog.version) versions['games.json'] = catalog.version;
if (pkg?.version) versions['package.json'] = pkg.version;
if (pkgLock?.version) versions['package-lock.json'] = pkgLock.version;
if (pkgLock?.packages?.['']?.version) {
  versions['package-lock.json (packages[""])'] = pkgLock.packages[''].version;
}
if (sw) {
  const m = sw.match(/CACHE_NAME\s*=\s*['"]klasskit-v(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)['"]/);
  if (m) versions['sw.js'] = m[1];
  else warn('version', 'sw.js CACHE_NAME constant not found.');
}
if (readme) {
  const badge = readme.match(/version-(\d+\.\d+\.\d+)-blue/);
  if (badge) versions['README.md (badge)'] = badge[1];
  const footer = readme.match(/\*Current Version:\s*(\d+\.\d+\.\d+)/);
  if (footer) versions['README.md (footer)'] = footer[1];
}

const uniqueVersions = [...new Set(Object.values(versions))];
if (uniqueVersions.length === 1) {
  ok('version', `All files aligned at v${uniqueVersions[0]}`);
} else {
  const summary = Object.entries(versions)
    .map(([k, v]) => `${k}=${v}`)
    .join(', ');
  fail('version', `Version mismatch across files: ${summary}`);
}

// ---------- 3. Catalog integrity ----------
const counts = {
  printable: 0,
  tool: 0,
  game: 0,
  workshop: 0,
  world: 0,
  myspace: 0,
  'under-construction': 0,
};
const seenIds = new Set();
const dupIds = [];
const missingPaths = [];
const badCategories = [];
const missingFields = [];
const registeredDirs = new Set();
const registeredPaths = new Set();

for (const entry of catalog.games) {
  const id = entry?.id || '(missing-id)';
  if (!entry?.id || !entry?.title || !entry?.category || !entry?.path || !entry?.description) {
    missingFields.push(id);
  }
  if (entry?.id) {
    if (seenIds.has(entry.id)) dupIds.push(entry.id);
    seenIds.add(entry.id);
  }
  if (!VALID_CATEGORIES.has(entry?.category)) {
    badCategories.push(`${id}: ${entry?.category}`);
  } else {
    counts[entry.category] += 1;
  }
  if (!entry?.guide?.short || !Array.isArray(entry?.guide?.steps) || entry.guide.steps.length === 0) {
    warn('catalog', `Entry "${id}" is missing guide.short or guide.steps.`);
  }
  if (entry?.path) {
    const rel = entry.path.replace(/^\.\//, '');
    registeredPaths.add(rel);
    registeredDirs.add(path.posix.dirname(rel));
    if (!fs.existsSync(path.join(root, rel))) {
      missingPaths.push(`${id} -> ${entry.path}`);
    }
  }
}

if (dupIds.length) fail('catalog', `Duplicate IDs: ${dupIds.join(', ')}`);
if (missingFields.length) fail('catalog', `Entries missing core fields: ${missingFields.join(', ')}`);
if (badCategories.length) fail('catalog', `Invalid categories: ${badCategories.join(', ')}`);
if (missingPaths.length) fail('catalog', `Missing entry paths on disk: ${missingPaths.join(', ')}`);

const activeCount = catalog.games.filter((g) => g?.active && g.category !== 'under-construction').length;
const nonWipCount = catalog.games.filter((g) => g?.category !== 'under-construction').length;
const wipCount = counts['under-construction'];
const totalEntries = catalog.games.length;
const proCount = catalog.games.filter((g) => g?.pro === true).length;

if (catalog.metadata?.totalGames !== activeCount) {
  fail(
    'catalog',
    `metadata.totalGames is ${catalog.metadata?.totalGames}, expected ${activeCount} (active non-WIP count).`
  );
} else {
  ok('catalog', `metadata.totalGames=${activeCount} (${totalEntries} total, ${wipCount} WIP, ${proCount} pro)`);
}

if (activeCount !== nonWipCount) {
  warn(
    'catalog',
    `${nonWipCount - activeCount} inactive non-WIP entry(ies) exist; bump.js counts active-only (${activeCount}) while tests/core/catalog.spec.js counts non-WIP (${nonWipCount}).`
  );
}

// Check lastUpdated
const today = getLocalDateString();
if (catalog.lastUpdated !== today) {
  warn('catalog', `games.json lastUpdated is "${catalog.lastUpdated}" (today is ${today}).`);
} else {
  ok('catalog', `games.json lastUpdated is current (${today})`);
}

// Check unregistered top-level app dirs: apps/<category>/<slug>/index.html
const appCatDirs = ['printables', 'tools', 'games', 'workshop', 'worlds', 'my-space', 'wip'];
const orphans = [];
for (const catDir of appCatDirs) {
  const fullCat = path.join(root, 'apps', catDir);
  if (!fs.existsSync(fullCat)) continue;
  for (const sub of fs.readdirSync(fullCat, { withFileTypes: true })) {
    if (!sub.isDirectory() || sub.name === 'shared' || sub.name.startsWith('.')) continue;
    const relIndex = `apps/${catDir}/${sub.name}/index.html`;
    if (fs.existsSync(path.join(root, relIndex)) && !registeredPaths.has(relIndex)) {
      // Skip if another entry already points inside this folder
      const dirPrefix = `apps/${catDir}/${sub.name}/`;
      const covered = [...registeredPaths].some((p) => p.startsWith(dirPrefix));
      if (!covered) orphans.push(relIndex);
    }
  }
}
if (orphans.length) {
  warn('catalog', `Unregistered app directories on disk: ${orphans.join(', ')}`);
} else {
  ok('catalog', 'No unregistered app directories found under apps/');
}

// ---------- 4. Live app feature counts (for README prose) ----------
const appFeatureCounts = {
  sets: 0,
  bulkImport: 0,
  studentView: 0,
  printCss: 0,
};

for (const entry of catalog.games) {
  if (!entry?.path) continue;
  const dir = path.dirname(path.join(root, entry.path.replace(/^\.\//, '')));
  if (!fs.existsSync(dir)) continue;
  const files = walkFiles(dir, (_f, name) => /\.(html|js)$/.test(name));
  let hasSets = false;
  let hasBulk = false;
  let hasPlayer = false;
  let hasPrintCss = false;
  for (const file of files) {
    const src = fs.readFileSync(file, 'utf8');
    if (src.includes('sets-library.js')) hasSets = true;
    if (src.includes('bulk-import-modal.js')) hasBulk = true;
    if (src.includes('BroadcastChannel') || src.includes('player-ready') || src.includes('?player')) {
      hasPlayer = true;
    }
    if (src.includes('klasskit-print.css')) hasPrintCss = true;
  }
  if (hasSets) appFeatureCounts.sets += 1;
  if (hasBulk) appFeatureCounts.bulkImport += 1;
  if (hasPlayer) appFeatureCounts.studentView += 1;
  if (entry.category === 'printable' && hasPrintCss) appFeatureCounts.printCss += 1;
}

// ---------- 5. README.md checks ----------
if (!readme) {
  fail('readme', 'README.md not found.');
} else {
  const hasBegin = readme.includes('<!-- BEGIN GENERATED LIBRARY: npm run docs:build -->');
  const hasEnd = readme.includes('<!-- END GENERATED LIBRARY -->');
  if (!hasBegin || !hasEnd) {
    fail('readme', 'Missing generated library markers for npm run docs:build.');
  }

  const checkCountRegex = (label, regex, expected, isHard = false) => {
    const m = readme.match(regex);
    if (!m) {
      warn('readme', `Could not find anchor for "${label}".`);
      return;
    }
    const found = Number(m[1]);
    if (found !== expected) {
      const msg = `"${label}" says ${found}, actual is ${expected}.`;
      if (isHard) fail('readme', msg);
      else warn('readme', msg);
    }
  };

  checkCountRegex('badge active count', /activities-(\d+)%20Active-green/, activeCount);
  checkCountRegex('intro active count', /ecosystem of\s+(\d+)\s+active interactive/, activeCount);
  checkCountRegex('TOC library count', /The KlassKit Library \((\d+) Active Modules\)/, activeCount);
  checkCountRegex('library intro active', /organizes\s+\*\*(\d+)\s+active modules\*\*/, activeCount);
  checkCountRegex('tree apps/ active', /# Self-contained activity modules \((\d+) active\)/, activeCount);
  checkCountRegex('tree games.json total', /Central catalog registry \((\d+) entries,/, totalEntries);
  checkCountRegex('tree games.json active', /Central catalog registry \(\d+ entries,\s+(\d+) active\)/, activeCount);

  checkCountRegex('heading Printables', /### 🖨️ Printables \((\d+)\)/, counts.printable);
  checkCountRegex('heading Tools', /### 🧰 Teaching Tools \((\d+)\)/, counts.tool);
  checkCountRegex('heading Games', /### 🎮 Classroom Games \((\d+)\)/, counts.game);
  checkCountRegex('heading Workshop', /### 🛠️ Classroom Workshop \((\d+)\)/, counts.workshop);
  checkCountRegex('heading Worlds', /### 🌍 Worlds \((\d+)\)/, counts.world);
  checkCountRegex('heading My Space', /### 🏡 My Space \((\d+)/, counts.myspace);
  checkCountRegex('heading WIP', /### 🚧 Work in Progress \((\d+)\)/, wipCount);

  checkCountRegex('tree printables/', /├── printables\/[^\n]*\((\d+)\)/, counts.printable);
  checkCountRegex('tree tools/', /├── tools\/[^\n]*\((\d+)\)/, counts.tool);
  checkCountRegex('tree games/', /├── games\/[^\n]*\((\d+)\)/, counts.game);
  checkCountRegex('tree workshop/', /├── workshop\/[^\n]*\((\d+)\)/, counts.workshop);
  checkCountRegex('tree worlds/', /├── worlds\/[^\n]*\((\d+)\)/, counts.world);
  checkCountRegex('tree my-space/', /[├└]── my-space\/[^\n]*\((\d+), Pro\/Admin\)/, counts.myspace);

  checkCountRegex('Pro-Gated Modules heading', /Role-Based Access & Pro-Gated Modules \((\d+)\)/, proCount);
  checkCountRegex('My Library prose count', /sets-library\.js`\)[^\n]*across \*\*(\d+) apps\*\*/, appFeatureCounts.sets);
  checkCountRegex('Bulk Import prose count', /bulk-import-modal\.js`\)[^\n]*across \*\*(\d+) apps\*\*/, appFeatureCounts.bulkImport);
  checkCountRegex('Student View prose count', /Dual-Window Student View[^\n]*across \*\*(\d+) apps\*\*/, appFeatureCounts.studentView);
  checkCountRegex('Student View heading count', /Dual-Window Student View \(`BroadcastChannel`, (\d+) Apps\)/, appFeatureCounts.studentView);
  checkCountRegex('A4 Print Identity prose count', /klasskit-print\.css`\)[^\n]*across \*\*(\d+) printables\*\*/, appFeatureCounts.printCss);

  // tests/ spec file count
  const specFiles = walkFiles(path.join(root, 'tests'), (_f, name) => name.endsWith('.spec.js'));
  checkCountRegex('tree tests/ spec count', /tests\/\s+# Playwright E2E specs \((\d+) files/, specFiles.length);

  // Check README tree mentions for components/ and scripts/
  const compFiles = listDirFiles('components', '.js').map((n) => n.replace(/\.js$/, ''));
  const compLine = readme.match(/├── components\/[^\n]*/)?.[0] || '';
  const missingCompsInReadme = compFiles.filter((name) => !compLine.includes(name));
  if (missingCompsInReadme.length) {
    warn('readme', `README tree components/ line omits: ${missingCompsInReadme.join(', ')}`);
  }

  const scriptFiles = listDirFiles('scripts', '.mjs');
  const scriptLine = readme.match(/├── scripts\/[^\n]*/)?.[0] || '';
  const missingScriptsInReadme = scriptFiles.filter((name) => !scriptLine.includes(name));
  if (missingScriptsInReadme.length) {
    warn('readme', `README tree scripts/ line omits: ${missingScriptsInReadme.join(', ')}`);
  }

  const docFiles = listDirFiles('docs', '.md');
  const docLine = readme.match(/├── docs\/[^\n]*/)?.[0] || '';
  const missingDocsInReadme = docFiles.filter((name) => name !== 'REMEDIATION-PLAN.md' && !docLine.includes(name));
  if (missingDocsInReadme.length) {
    warn('readme', `README tree docs/ line omits: ${missingDocsInReadme.join(', ')}`);
  }
}

// ---------- 6. Component APIs doc ----------
const componentJsFiles = listDirFiles('components', '.js');
if (!compApis) {
  warn('docs', 'docs/COMPONENT-APIS.md not found.');
} else {
  const undocumented = componentJsFiles.filter((name) => !compApis.includes(`components/${name}`));
  if (undocumented.length) {
    warn('docs', `docs/COMPONENT-APIS.md missing: ${undocumented.join(', ')}`);
  } else {
    ok('docs', `docs/COMPONENT-APIS.md covers all ${componentJsFiles.length} components/*.js files`);
  }
}

// ---------- 7. Service Worker precache ----------
if (!sw) {
  warn('sw', 'sw.js not found.');
} else {
  const blockMatch = sw.match(/PRE_CACHE_ASSETS\s*=\s*\[([\s\S]*?)\]/);
  if (!blockMatch) {
    warn('sw', 'Could not parse PRE_CACHE_ASSETS array in sw.js.');
  } else {
    const assets = [...blockMatch[1].matchAll(/['"]([^'"]+)['"]/g)].map((m) => m[1]);
    const assetSet = new Set(assets);
    const brokenAssets = assets.filter((a) => {
      if (a === './') return false;
      const rel = a.replace(/^\.\//, '');
      return !fs.existsSync(path.join(root, rel));
    });
    if (brokenAssets.length) {
      fail('sw', `PRE_CACHE_ASSETS contains missing files: ${brokenAssets.join(', ')}`);
    } else {
      ok('sw', `All ${assets.length} PRE_CACHE_ASSETS exist on disk`);
    }

    const coreDirs = [
      { dir: 'components', ext: '.js' },
      { dir: 'admin/js', ext: '.js' },
      { dir: 'js/hub', ext: '.js' },
      { dir: 'css', ext: '.css', skip: new Set(['tailwind.input.css']) },
    ];
    const uncached = [];
    for (const { dir, ext, skip } of coreDirs) {
      for (const name of listDirFiles(dir, ext)) {
        if (skip?.has(name)) continue;
        const key = `./${dir}/${name}`;
        if (!assetSet.has(key)) uncached.push(key);
      }
    }
    if (uncached.length) {
      warn('sw', `Core files not listed in PRE_CACHE_ASSETS: ${uncached.join(', ')}`);
    }
  }
}

// ---------- 8. SEO & public marketing counts ----------
const publicAppUrls = new Set(
  catalog.games.filter(isPublicAppEntry).map((g) => g.path.replace(/^\.\//, ''))
);
const expectedSitemapCount = publicAppUrls.size + 2; // / and /hub.html

if (!sitemapXml) {
  fail('seo', 'sitemap.xml not found.');
} else {
  const actualUrls = [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  if (actualUrls.length !== expectedSitemapCount) {
    warn(
      'seo',
      `sitemap.xml has ${actualUrls.length} URLs, expected ${expectedSitemapCount} (run npm run seo:build).`
    );
  } else {
    ok('seo', `sitemap.xml URL count matches (${actualUrls.length})`);
  }
}

const checkPlusCount = (label, content) => {
  if (!content) return;
  const nums = [...new Set([...content.matchAll(/\b(\d+)\+/g)].map((m) => Number(m[1])))];
  const low = nums.filter((n) => n >= 50 && activeCount - n >= 10);
  if (low.length) {
    warn(
      'marketing',
      `${label} claims "${low.map((n) => `${n}+`).join(', ')}" while activeCount is ${activeCount}.`
    );
  }
};
checkPlusCount('manifest.json', manifest ? JSON.stringify(manifest) : null);
checkPlusCount('index.html', indexHtml);
checkPlusCount('hub.html', hubHtml);
checkPlusCount('scripts/build-seo.mjs', buildSeo);

// ---------- 9. Print report ----------
function printReport() {
  console.log('=== KlassKit Meta Audit ===');
  if (findings.fail.length) {
    console.log(`\nFAIL (${findings.fail.length}):`);
    for (const line of findings.fail) console.log(`  - ${line}`);
  }
  if (findings.warn.length) {
    console.log(`\nWARN (${findings.warn.length}):`);
    for (const line of findings.warn) console.log(`  - ${line}`);
  }
  if (findings.ok.length) {
    console.log(`\nOK (${findings.ok.length}):`);
    for (const line of findings.ok) console.log(`  - ${line}`);
  }
  console.log(
    `\nSummary: ${findings.fail.length} fail, ${findings.warn.length} warn, ${findings.ok.length} ok.`
  );
}

printReport();
if (findings.fail.length > 0 || (strict && findings.warn.length > 0)) {
  process.exit(1);
}
