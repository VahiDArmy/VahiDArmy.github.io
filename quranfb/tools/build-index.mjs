#!/usr/bin/env node
/* =========================================================================
   build-index.mjs
   Rebuild `content/index.json` from the real surah files in `content/`.

     node tools/build-index.mjs

   Run this after dropping your full 1.json … 114.json into `content/`.
   Every name, revelation and ayah count in the manifest then comes from your
   own files instead of the bundled sample.
   ========================================================================= */

import { readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const contentDir = join(here, '..', 'content');

const files = (await readdir(contentDir))
  .filter((name) => /^\d{1,3}\.json$/.test(name))
  .sort((a, b) => Number.parseInt(a, 10) - Number.parseInt(b, 10));

if (!files.length) {
  console.error('No surah files (1.json … 114.json) found in content/.');
  process.exit(1);
}

const surahs = [];

for (const file of files) {
  const raw = JSON.parse(await readFile(join(contentDir, file), 'utf8'));
  const n = Number(raw.number ?? Number.parseInt(file, 10));
  const ayahs = Array.isArray(raw.ayahs) ? raw.ayahs : [];

  surahs.push({
    n,
    fa: String(raw.name_fa ?? ''),
    ar: String(raw.name_ar ?? ''),
    en: String(raw.name_en ?? ''),
    rev: String(raw.revelation ?? ''),
    ayahs: Number(raw.ayah_count ?? ayahs.length)
  });
}

surahs.sort((a, b) => a.n - b.n);

await writeFile(
  join(contentDir, 'index.json'),
  JSON.stringify({ surahs }, null, 0) + '\n',
  'utf8'
);

const total = surahs.reduce((sum, surah) => sum + (surah.ayahs || 0), 0);
console.log(`content/index.json rebuilt: ${surahs.length} surahs, ${total} ayahs.`);

const missing = [];
for (let n = 1; n <= 114; n += 1) {
  if (!surahs.some((surah) => surah.n === n)) missing.push(n);
}
if (missing.length) {
  console.warn(`Missing surah files: ${missing.join(', ')}`);
}
