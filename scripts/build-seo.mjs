#!/usr/bin/env node
/**
 * Automated SEO & Sitemap Generator for KlassKit (klasskit.fun)
 *
 * Reads games.json and:
 *   1. Generates sitemap.xml covering /, /hub.html, and all public app entrypoints.
 *   2. Audits and updates each public app's index.html (and hub.html) with a unique,
 *      keyword-rich <title>, <meta name="description">, and <link rel="canonical">.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const SITE_ORIGIN = 'https://klasskit.fun';

const LANGUAGE_FOCUS_IDS = new Set([
  'tenses-101',
  'running-dictation',
  'info-gap',
  'fixem',
  'sentence-unscrambler',
  'word-flashcard',
  'stopthebus',
  'fillit',
  'spellit',
  'story-ordering',
  'storydice',
  'unscramble',
  'scrambler',
  'smart-dictionary',
  'wordsearch',
  'crossword',
  'word-snake',
  'word-sort',
  'word-rush',
  'wordanimator',
  'wordlist',
  'hangman',
  'bingomaker',
  'card-maker',
  'domino-maker',
  'interview-maker',
  'note-maker',
  'tracing-maker',
  'tracer-whiteboard',
  'worksheet-maker',
  'lesson-parser',
  'text-workshop',
  'role-and-speak',
  'hotseat',
  'fc-play',
]);

const LANGUAGE_TAGS = new Set([
  'vocabulary',
  'grammar',
  'spelling',
  'reading',
  'writing',
  'phonics',
  'speaking',
  'listening',
]);

const CATEGORY_LABELS = {
  game: 'ESL Classroom Game',
  tool: 'English Teaching Tool',
  printable: 'Printable ESL Worksheet Maker',
  workshop: 'Teacher Prep Tool',
  world: 'Interactive 2D & 3D World',
};

const GENERAL_CATEGORY_LABELS = {
  game: 'Classroom Game',
  tool: 'Classroom Teaching Tool',
  printable: 'Printable Classroom Activity Maker',
  workshop: 'Teacher Prep Tool',
  world: 'Interactive 2D & 3D World',
};

const APP_META_OVERRIDES = {
  'roar-snore':
    'Legacy 2D classroom sound monitor with animated Quiet Beast, Roar Battle boss mode, Studio Voice Gauge, and Bouncy Lab physics. Free ESL tool on KlassKit.',
  'roar-snore-3d':
    '3D classroom noise monitor starring 6 animated guardian beasts (Ember, Leo, Kira, Luna, Pip, and Ollie) in custom 3D habitats. Includes mic calibration, demo slider, decoupled attention bell, class timer, star rewards, and fullscreen stage. Free on KlassKit.',
  'findball-3d':
    '3D classroom cup shuffle and memory game with 10 sculpted hollow cups, 6 diorama tabletop scenes, parabolic 3D arc swaps, tilt peeks, teams, Challenge Cards, and synced Broadcast mode. Free on KlassKit.',
  'wordlist':
    'Generate projector-ready ESL vocabulary, phonics, number, or custom lists with random picker, memory hide, shuffled multi-groups, and A4 printouts. Free on KlassKit.',
  'classroom-studio':
    'Browser-based classroom design studio for multi-slide ESL decks, flashcards, A4 worksheets, and posters with live chalk & laser pointer. Free on KlassKit.',
  'spinwheel':
    '4-mode classroom spin wheel & picker (Multi-Spin, Class Spinner, Weighted Odds, Elimination Grid) with Broadcast. Free ESL tool on KlassKit.',
  'happy-house':
    'Cozy animated classroom behavior tracker where students move from The Yard into the Happy House, with weather moods & Recharge Pit Stop. Free on KlassKit.',
  'smart-dictionary':
    'Look up English words online or offline, build custom vocabulary banks, run Classroom Spotlight flashcards, and print A4 study sheets. Free on KlassKit.',
};

const DESCRIPTION_SUFFIXES = {
  printable: {
    lang: [
      'Free printable A4 ESL worksheet maker for English teachers — no sign-in required.',
      'Free printable ESL worksheet on KlassKit.',
      'Free on KlassKit.',
    ],
    general: [
      'Free printable A4 classroom activity maker — no ads or sign-in required.',
      'Free printable classroom tool on KlassKit.',
      'Free on KlassKit.',
    ],
  },
  game: {
    lang: [
      'Free, ad-free ESL classroom game for teachers — projector-ready with no sign-in.',
      'Free ESL classroom game on KlassKit.',
      'Free on KlassKit.',
    ],
    general: [
      'Free, ad-free interactive classroom game — projector-ready with no sign-in.',
      'Free interactive classroom game on KlassKit.',
      'Free on KlassKit.',
    ],
  },
  workshop: {
    lang: [
      'Free ESL lesson prep tool working privately in your browser — no sign-in required.',
      'Free ESL prep tool on KlassKit.',
      'Free on KlassKit.',
    ],
    general: [
      'Free browser-based teacher prep tool — private, fast, and no sign-in required.',
      'Free teacher tool on KlassKit.',
      'Free on KlassKit.',
    ],
  },
  world: {
    lang: [
      'Free interactive 2D/3D ESL world for teaching prepositions and directions — no sign-in required.',
      'Free interactive ESL world on KlassKit.',
      'Free on KlassKit.',
    ],
    general: [
      'Free interactive 2D/3D classroom world — projector-ready with no sign-in required.',
      'Free interactive classroom world on KlassKit.',
      'Free on KlassKit.',
    ],
  },
  tool: {
    lang: [
      'Free English teaching tool for ESL/EFL classrooms — projector-ready, no sign-in.',
      'Free English teaching tool on KlassKit.',
      'Free on KlassKit.',
    ],
    general: [
      'Free classroom tool for teachers — ad-free, offline-friendly, no sign-in.',
      'Free classroom tool on KlassKit.',
      'Free on KlassKit.',
    ],
  },
};

function escapeHtmlAttr(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlText(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function isLanguageFocused(app) {
  if (LANGUAGE_FOCUS_IDS.has(app.id)) return true;
  if (Array.isArray(app.tags) && app.tags.some((t) => LANGUAGE_TAGS.has(String(t).toLowerCase()))) {
    return true;
  }
  const text = `${app.title} ${app.description || ''}`.toLowerCase();
  return /\b(esl|efl|english|vocab|grammar|tense|dictation|phonics|spell|sentence|word|reading|speaking)\b/.test(text);
}

function buildAppTitle(app) {
  const isLang = isLanguageFocused(app);
  const label = isLang
    ? CATEGORY_LABELS[app.category] || 'English Teaching Tool'
    : GENERAL_CATEGORY_LABELS[app.category] || 'Classroom Tool';
  return `${app.title} — Free ${label} | KlassKit`;
}

function trimToCleanClause(text, maxLen = 141) {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean.replace(/[.!?,;:\s]+$/, '');

  const slice = clean.slice(0, maxLen + 1);
  const boundaryPatterns = ['. ', '; ', ', '];
  let cutIndex = -1;

  for (const sep of boundaryPatterns) {
    const idx = slice.lastIndexOf(sep);
    if (idx >= 60) {
      cutIndex = idx;
      break;
    }
  }

  if (cutIndex === -1) {
    const lastSpace = slice.lastIndexOf(' ');
    cutIndex = lastSpace >= 60 ? lastSpace : maxLen;
  }

  return slice
    .slice(0, cutIndex)
    .replace(/\b(?:and|or|with|for|to|of|in|on)\s*$/i, '')
    .replace(/[.,;:—\-\s]+$/, '');
}

function buildAppDescription(app) {
  const explicitOverride = app.seo?.description || APP_META_OVERRIDES[app.id];
  if (explicitOverride) {
    const cleanOverride = explicitOverride.replace(/\s+/g, ' ').trim();
    return /[.!?]$/.test(cleanOverride) ? cleanOverride : `${cleanOverride}.`;
  }

  const base = (app.guide?.short || app.description || app.title)
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.!?]+$/, '');
  const isLang = isLanguageFocused(app);
  const tier = DESCRIPTION_SUFFIXES[app.category] || DESCRIPTION_SUFFIXES.tool;
  const suffixes = isLang ? tier.lang : tier.general;

  for (const suffix of suffixes) {
    const combined = `${base}. ${suffix}`;
    if (combined.length <= 160) return combined;
  }

  if (base.length + 1 <= 160) {
    return `${base}.`;
  }

  const shortSuffix = 'Free on KlassKit.';
  const maxBaseLen = 160 - shortSuffix.length - 2; // accounts for ". "
  const trimmed = trimToCleanClause(base, maxBaseLen);
  return `${trimmed}. ${shortSuffix}`;
}

function upsertHeadMeta(html, { title, description, canonicalUrl }) {
  const headMatch = html.match(/<head[^>]*>([\s\S]*?)<\/head>/i);
  if (!headMatch) {
    return { html, changed: false, warning: 'Missing <head> tag' };
  }

  let headInner = headMatch[1];
  const indentMatch = headInner.match(/\n([ \t]+)<(?:meta|title|link)/i);
  const indent = indentMatch ? indentMatch[1] : '  ';

  const titleTag = `<title>${escapeHtmlText(title)}</title>`;
  const descTag = `<meta name="description" content="${escapeHtmlAttr(description)}">`;
  const canonicalTag = `<link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}">`;

  if (/<title[^>]*>[\s\S]*?<\/title>/i.test(headInner)) {
    headInner = headInner.replace(/<title[^>]*>[\s\S]*?<\/title>/i, titleTag);
  } else {
    headInner = `\n${indent}${titleTag}` + headInner;
  }

  if (/<meta\s+name=["']description["'][^>]*>/i.test(headInner)) {
    headInner = headInner.replace(/<meta\s+name=["']description["'][^>]*>/i, descTag);
  } else {
    headInner = headInner.replace(/(<title[^>]*>[\s\S]*?<\/title>)/i, `$1\n${indent}${descTag}`);
  }

  if (/<link\s+rel=["']canonical["'][^>]*>/i.test(headInner)) {
    headInner = headInner.replace(/<link\s+rel=["']canonical["'][^>]*>/i, canonicalTag);
  } else {
    headInner = headInner.replace(/(<meta\s+name=["']description["'][^>]*>)/i, `$1\n${indent}${canonicalTag}`);
  }

  const nextHtml = html.replace(headMatch[1], headInner);
  return { html: nextHtml, changed: nextHtml !== html, warning: null };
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
  return fs.existsSync(path.join(ROOT_DIR, relPath));
}

function main() {
  const catalogPath = path.join(ROOT_DIR, 'games.json');
  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  const defaultLastMod = catalog.lastUpdated || new Date().toISOString().slice(0, 10);

  const publicApps = (catalog.games || []).filter(isPublicAppEntry);
  const seenPaths = new Set();

  // 1. Update hub.html metadata
  const hubPath = path.join(ROOT_DIR, 'hub.html');
  if (fs.existsSync(hubPath)) {
    const hubHtml = fs.readFileSync(hubPath, 'utf8');
    const hubRes = upsertHeadMeta(hubHtml, {
      title: 'KlassKit Hub — Browse 75+ Free English Teaching Tools & ESL Games',
      description: 'Explore KlassKit Hub: 75+ free ESL games, classroom timers, team pickers, and printable worksheet makers with split-screen lesson view.',
      canonicalUrl: `${SITE_ORIGIN}/hub.html`,
    });
    if (hubRes.changed) {
      fs.writeFileSync(hubPath, hubRes.html, 'utf8');
    }
  }

  // 2. Audit & update each public app index.html
  let updatedCount = 0;
  let auditedCount = 0;
  const warnings = [];
  const sitemapEntries = [
    { loc: `${SITE_ORIGIN}/`, lastmod: defaultLastMod, changefreq: 'weekly', priority: '1.0' },
    { loc: `${SITE_ORIGIN}/hub.html`, lastmod: defaultLastMod, changefreq: 'weekly', priority: '0.9' },
  ];

  for (const app of publicApps) {
    const relPath = app.path.replace(/^\.\//, '');
    if (seenPaths.has(relPath)) continue;
    seenPaths.add(relPath);

    const absPath = path.join(ROOT_DIR, relPath);
    const canonicalUrl = `${SITE_ORIGIN}/${relPath}`;
    const title = buildAppTitle(app);
    const description = buildAppDescription(app);

    const rawHtml = fs.readFileSync(absPath, 'utf8');
    const res = upsertHeadMeta(rawHtml, { title, description, canonicalUrl });
    auditedCount += 1;

    if (res.warning) {
      warnings.push(`${relPath}: ${res.warning}`);
    } else if (res.changed) {
      fs.writeFileSync(absPath, res.html, 'utf8');
      updatedCount += 1;
    }

    const stat = fs.statSync(absPath);
    const fileDate = stat.mtime.toISOString().slice(0, 10);
    sitemapEntries.push({
      loc: canonicalUrl,
      lastmod: fileDate > defaultLastMod ? defaultLastMod : fileDate,
      changefreq: 'monthly',
      priority: '0.8',
    });
  }

  // 3. Write sitemap.xml
  const sitemapXml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...sitemapEntries.map(
      (entry) =>
        `  <url>\n    <loc>${escapeXml(entry.loc)}</loc>\n    <lastmod>${escapeXml(entry.lastmod)}</lastmod>\n    <changefreq>${entry.changefreq}</changefreq>\n    <priority>${entry.priority}</priority>\n  </url>`
    ),
    '</urlset>',
    '',
  ].join('\n');

  fs.writeFileSync(path.join(ROOT_DIR, 'sitemap.xml'), sitemapXml, 'utf8');

  console.log(`[build-seo] Audited ${auditedCount} public app entrypoints (${updatedCount} HTML files updated).`);
  console.log(`[build-seo] Generated sitemap.xml with ${sitemapEntries.length} URLs.`);
  if (warnings.length) {
    console.warn('[build-seo] Warnings:\n - ' + warnings.join('\n - '));
  }
}

main();
