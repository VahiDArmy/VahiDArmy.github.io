#!/usr/bin/env node
/**
 * tools/check.mjs — syntax check every module and validate the content files.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
let failures = 0;

const jsFiles = [];
for (const dir of ['assets/js', 'tools']) {
  const full = path.join(ROOT, dir);
  for (const file of fs.readdirSync(full)) {
    if (file.endsWith('.js') || file.endsWith('.mjs')) jsFiles.push(path.join(full, file));
  }
}

for (const file of jsFiles) {
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
  } catch (err) {
    failures += 1;
    console.error(`✗ syntax: ${path.relative(ROOT, file)}`);
    console.error(String(err.stderr || err.message).split('\n').slice(0, 6).join('\n'));
  }
}
console.log(`· ${jsFiles.length} modules parsed`);

const index = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/index.json'), 'utf8'));
if (!Array.isArray(index) || index.length !== 114) {
  failures += 1;
  console.error(`✗ content/index.json must list 114 surahs (got ${index?.length})`);
}

let ayahTotal = 0;
for (let n = 1; n <= 114; n++) {
  const file = path.join(ROOT, `content/${n}.json`);
  if (!fs.existsSync(file)) { failures += 1; console.error(`✗ missing content/${n}.json`); continue; }
  const surah = JSON.parse(fs.readFileSync(file, 'utf8'));
  const problems = [];
  if (surah.number !== n) problems.push('number');
  if (!surah.name_fa) problems.push('name_fa');
  if (!Array.isArray(surah.ayahs) || surah.ayahs.length !== surah.ayah_count) problems.push('ayahs');
  if (surah.ayahs?.some((ayah, i) => ayah.a !== i + 1)) problems.push('ayah numbering');
  if (surah.ayahs?.some((ayah) => !ayah.ar || !ayah.fa)) problems.push('empty ar/fa');
  if (problems.length) {
    failures += 1;
    console.error(`✗ content/${n}.json: ${problems.join(', ')}`);
  }
  ayahTotal += surah.ayahs.length;
}
console.log(`· 114 surah files, ${ayahTotal} ayahs`);

for (const asset of ['assets/fonts/Vazirmatn.woff2', 'assets/fonts/AmiriQuran.woff2', 'index.html']) {
  if (!fs.existsSync(path.join(ROOT, asset))) {
    failures += 1;
    console.error(`✗ missing ${asset}`);
  }
}

if (failures) {
  console.error(`\n${failures} problem(s)`);
  process.exit(1);
}
console.log('✓ all checks passed');
