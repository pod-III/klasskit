#!/usr/bin/env node
/**
 * Regenerates the README library tables from games.json.
 * Also syncs the TOC/tree/library counts so they cannot drift.
 *
 * Usage: npm run docs:build
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readmePath = path.join(root, 'README.md');
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'games.json'), 'utf8'));
const games = catalog.games;

const BEGIN = '<!-- BEGIN GENERATED LIBRARY: npm run docs:build -->';
const END = '<!-- END GENERATED LIBRARY -->';

const CATEGORIES = [
  {
    key: 'printable',
    heading: '🖨️ Printables',
    label: 'Printable',
    intro: '*Ready-to-print A4 worksheets, handouts, flashcards, and classroom board puzzles.*'
  },
  {
    key: 'tool',
    heading: '🧰 Teaching Tools',
    label: 'Tool',
    intro: '*Essential utilities for real-time classroom management, sound monitoring, and live instruction.*'
  },
  {
    key: 'game',
    heading: '🎮 Classroom Games',
    label: 'Game',
    intro: '*High-engagement battles, team challenges, and language games.*'
  },
  {
    key: 'workshop',
    heading: '🛠️ Classroom Workshop',
    label: 'Tool',
    intro: '*Utilities for prepping texts, visuals, PDFs, and lesson materials.*'
  },
  {
    key: 'world',
    heading: '🌍 Worlds',
    label: 'World',
    intro: '*Interactive 2D and 3D rooms, houses, and town maps for prepositions, directions, and speaking.*'
  },
  {
    key: 'myspace',
    heading: '🏡 My Space',
    label: 'App',
    intro: '*Personal teacher workspace for planning, tasks, schedules, and student records.*',
    suffix: ' — Pro / Admin'
  },
  {
    key: 'under-construction',
    heading: '🚧 Work in Progress',
    label: 'Module',
    intro: '*Prototypes under active development — usable in class, but still changing.*',
    emptyIntro: '*No active WIP prototypes at this time.*'
  }
];

// README-only blurbs that are richer than the one-line catalog descriptions.
const DESCRIPTION_OVERRIDES = {
  'card-maker':
    'Flashcard generator; smaller grids move overflow cards to additional pages, and replacing cards or removing pictures requires confirmation. Removing pictures from a workspace leaves saved-set images intact.',
  'roar-snore':
    'Classroom Sound Monitor (2D): Quiet Beast, Roar Battle, Voice Gauge & Bouncy Lab',
  'roar-snore-3d':
    '3D Classroom Sound Monitor with 6 guardian beasts, bell, timer & star rewards',
  'findball-3d':
    '3D Cup Shuffle & Memory Game with 10 hollow sculpted cups, 6 diorama scenes, parabolic arc swaps & Challenge Cards',
  'dnd-hub':
    'Fantasy RPG toolkit with character roster, arcane tabletop VTT (`dnd-map`), and dungeon printer'
};

const readmeBefore = fs.readFileSync(readmePath, 'utf8');

// Preserve the curated row order on first generation.
const order = new Map();
for (const match of readmeBefore.matchAll(/^\| \*\*.*?\*\*.*? \| `([^`]+)` · /gm)) {
  if (!order.has(match[1])) order.set(match[1], order.size);
}

const studentViewCache = new Map();
function hasStudentView(entry) {
  if (studentViewCache.has(entry.id)) return studentViewCache.get(entry.id);

  const stack = [path.dirname(path.join(root, entry.path))];
  let found = false;
  while (stack.length && !found) {
    const dir = stack.pop();
    for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
      if (item.name === 'node_modules' || item.name.startsWith('.')) continue;
      const full = path.join(dir, item.name);
      if (item.isDirectory()) {
        stack.push(full);
      } else if (/\.(html|js)$/.test(item.name)) {
        const source = fs.readFileSync(full, 'utf8');
        if (source.includes('BroadcastChannel') || source.includes('player-ready') || source.includes('?player')) {
          found = true;
          break;
        }
      }
    }
  }

  studentViewCache.set(entry.id, found);
  return found;
}

function rowFor(entry) {
  const relPath = entry.path.replace(/^\.\//, '');
  const dir = relPath.replace(/\/index\.html$/, '');
  const flags = [entry.pro ? '`PRO`' : '', hasStudentView(entry) ? '`?player`' : '']
    .filter(Boolean)
    .join(' ');
  const title = `**${entry.title}**${flags ? ` ${flags}` : ''}`;
  const description = DESCRIPTION_OVERRIDES[entry.id] || entry.description;
  return `| ${title} | \`${entry.id}\` · [\`${dir}/\`](./${relPath}) | ${description} |`;
}

const chunks = [
  BEGIN,
  '',
  '> **Legend:** `PRO` = Requires `pro` or `admin` role in Cloud mode · `?player` = Supports Dual-Window `BroadcastChannel` Broadcast'
];

for (const category of CATEGORIES) {
  const entries = games
    .filter((entry) => entry.category === category.key)
    .sort((a, b) => {
      const ai = order.has(a.id) ? order.get(a.id) : Number.MAX_SAFE_INTEGER;
      const bi = order.has(b.id) ? order.get(b.id) : Number.MAX_SAFE_INTEGER;
      return ai - bi || a.title.localeCompare(b.title);
    });

  const suffix = category.suffix || '';
  const intro = entries.length ? category.intro : (category.emptyIntro || category.intro);
  chunks.push('', `### ${category.heading} (${entries.length}${suffix})`);
  if (intro) chunks.push('', intro);

  if (entries.length) {
    chunks.push(
      '',
      `| ${category.label} | ID & Path | Description |`,
      '| :--- | :--- | :--- |',
      ...entries.map(rowFor)
    );
  }
}

chunks.push('', END);
const block = chunks.join('\n');

let readme = readmeBefore;
const blockStart = readme.indexOf(BEGIN);
const blockEnd = readme.indexOf(END);

if (blockStart !== -1 && blockEnd !== -1) {
  readme = readme.slice(0, blockStart) + block + readme.slice(blockEnd + END.length);
} else {
  const legendStart = readme.indexOf('> **Legend:**');
  const nextHeading = readme.indexOf('### 🧭 Multi-Page Sub-Modules & Editors');
  if (legendStart === -1 || nextHeading === -1) {
    throw new Error('Could not locate the README library block.');
  }
  readme = readme.slice(0, legendStart) + block + '\n\n' + readme.slice(nextHeading);
}

const activeCount = games.filter((entry) => entry.active && entry.category !== 'under-construction').length;
const wipCount = games.filter((entry) => entry.category === 'under-construction').length;

readme = readme
  .replace(/(The KlassKit Library \()\d+( Active Modules\))/, `$1${activeCount}$2`)
  .replace(
    /(organizes\s+\*\*)\d+(\s+active modules\*\* into five core zones, plus\s+\*\*)\d+(\s+Work in Progress\*\* modules:)/,
    `$1${activeCount}$2${wipCount}$3`
  )
  .replace(/(# Self-contained activity modules \()\d+( active\))/, `$1${activeCount}$2`);

if (readme === readmeBefore) {
  console.log('README library is already up to date.');
} else {
  fs.writeFileSync(readmePath, readme, 'utf8');
  console.log(`README library regenerated: ${games.length} entries (${activeCount} active, ${wipCount} WIP).`);
}
