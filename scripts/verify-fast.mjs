#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const EXEMPT_GUARDS = new Set([]);

function listFiles(dir, ext) {
  const full = path.join(root, dir);
  if (!fs.existsSync(full)) return [];
  return fs
    .readdirSync(full, { withFileTypes: true })
    .filter((d) => d.isFile() && d.name.endsWith(ext))
    .map((d) => path.join(dir, d.name));
}

const jsTargets = [
  ...listFiles('js/hub', '.js'),
  ...listFiles('admin/js', '.js'),
  ...listFiles('components', '.js'),
  ...listFiles('tests', '.spec.js'),
  ...listFiles('scripts', '.mjs'),
  ...(fs.existsSync(path.join(root, 'apps/games/quizblock/script.js'))
    ? ['apps/games/quizblock/script.js']
    : []),
];

let failed = false;

// 1. JS syntax check
let syntaxErrors = 0;
for (const file of jsTargets) {
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
  } catch (err) {
    syntaxErrors++;
    failed = true;
    console.error(`[syntax] FAIL ${file}\n${err.stderr?.toString() || err.message}`);
  }
}
if (syntaxErrors === 0) {
  console.log(`[syntax] OK (${jsTargets.length} files)`);
}

// 2. games.json validity
try {
  const data = JSON.parse(fs.readFileSync(path.join(root, 'games.json'), 'utf8'));
  const count = Array.isArray(data) ? data.length : (data.games?.length ?? 0);
  console.log(`[catalog] OK (${count} entries in games.json)`);
} catch (err) {
  failed = true;
  console.error(`[catalog] FAIL games.json: ${err.message}`);
}

// 3. Auth guards check
try {
  const out = execFileSync('python3', ['scratch/check_guards.py'], { encoding: 'utf8' });
  const unguarded = out
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter((s) => s && !EXEMPT_GUARDS.has(s));
  if (unguarded.length > 0) {
    failed = true;
    console.error(`[guards] FAIL unguarded HTML:\n  ${unguarded.join('\n  ')}`);
  } else {
    console.log(EXEMPT_GUARDS.size ? `[guards] OK (${EXEMPT_GUARDS.size} known exemption${EXEMPT_GUARDS.size === 1 ? '' : 's'})` : '[guards] OK');
  }
} catch (err) {
  failed = true;
  console.error(`[guards] FAIL: ${err.message}`);
}

process.exit(failed ? 1 : 0);
