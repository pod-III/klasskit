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
  workshop: 'Teacher Prep Utility',
};

const GENERAL_CATEGORY_LABELS = {
  game: 'Classroom Game',
  tool: 'Classroom Teaching Tool',
  printable: 'Printable Classroom Generator',
  workshop: 'Teacher Prep Utility',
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

function clampDescription(text, maxLen = 158) {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const cut = clean.slice(0, maxLen - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > 90 ? cut.slice(0, lastSpace) : cut).replace(/[.,;:—-]+$/, '') + '…';
}

function buildAppDescription(app) {
  const base = (app.guide?.short || app.description || app.title).replace(/\s+/g, ' ').trim().replace(/\.$/, '');
  const isLang = isLanguageFocused(app);

  let suffix = '';
  if (app.category === 'printable') {
    suffix = isLang
      ? 'Free printable A4 ESL worksheet generator for English teachers — no login required.'
      : 'Free printable A4 classroom generator — no ads or login required.';
  } else if (app.category === 'game') {
    suffix = isLang
      ? 'Free, ad-free ESL classroom game for teachers — projector-ready with no login.'
      : 'Free, ad-free interactive classroom game — projector-ready with no login.';
  } else if (app.category === 'workshop') {
    suffix = isLang
      ? 'Free ESL lesson prep utility running locally in your browser — no login required.'
      : 'Free browser-based teacher prep utility — private, fast, and no login required.';
  } else {
    suffix = isLang
      ? 'Free English teaching tool for ESL/EFL classrooms — projector-ready, no login.'
      : 'Free classroom tool for teachers — ad-free, offline-friendly, no login.';
  }

  const combined = `${base}. ${suffix}`;
  if (combined.length <= 160) return combined;
  return clampDescription(`${base} — ${suffix}`, 160);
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
      description: 'Explore KlassKit Hub: 75+ free ESL games, classroom timers, team pickers, and printable worksheet generators with split-screen workspace support.',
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
