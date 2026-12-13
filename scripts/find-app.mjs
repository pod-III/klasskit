#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const query = process.argv.slice(2).join(' ').trim().toLowerCase();
const gamesPath = path.resolve(process.cwd(), 'games.json');
const data = JSON.parse(fs.readFileSync(gamesPath, 'utf8'));
const entries = Array.isArray(data) ? data : (data.games || []);

const matches = query
  ? entries.filter((item) => {
      const haystack = [
        item.id,
        item.title,
        item.category,
        item.path,
        ...(Array.isArray(item.tags) ? item.tags : []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    })
  : entries;

if (matches.length === 0) {
  console.log(`No apps matching "${query}" in games.json.`);
  process.exit(0);
}

for (const app of matches) {
  const flags = [app.pro ? 'pro' : 'free', app.active === false ? 'inactive' : 'active'].join(',');
  console.log(`${app.id} | ${app.category} | ${app.path} | ${flags}`);
}
