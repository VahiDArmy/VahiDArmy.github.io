#!/usr/bin/env node
/**
 * tools/build-content.mjs
 * Downloads the whole Quran (Arabic Uthmani + Ayati Persian translation) and
 * writes one JSON file per surah into content/, plus content/index.json.
 *
 * Run:  node tools/build-content.mjs
 * Cached in /tmp/quran-cache so re-runs are cheap and resumable.
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT_DIR = path.join(ROOT, 'content');
const CACHE_DIR = '/tmp/quran-cache';
const API = 'https://api.alquran.cloud/v1';
const EDITIONS = 'quran-uthmani,fa.ayati';

const NAMES_FA = [
  'فاتحه', 'بقره', 'آل‌عمران', 'نساء', 'مائده', 'انعام', 'اعراف', 'انفال', 'توبه', 'یونس',
  'هود', 'یوسف', 'رعد', 'ابراهیم', 'حجر', 'نحل', 'اسراء', 'کهف', 'مریم', 'طه',
  'انبیاء', 'حج', 'مؤمنون', 'نور', 'فرقان', 'شعراء', 'نمل', 'قصص', 'عنکبوت', 'روم',
  'لقمان', 'سجده', 'احزاب', 'سبأ', 'فاطر', 'یس', 'صافات', 'ص', 'زمر', 'غافر',
  'فصلت', 'شوری', 'زخرف', 'دخان', 'جاثیه', 'احقاف', 'محمد', 'فتح', 'حجرات', 'ق',
  'ذاریات', 'طور', 'نجم', 'قمر', 'الرحمن', 'واقعه', 'حدید', 'مجادله', 'حشر', 'ممتحنه',
  'صف', 'جمعه', 'منافقون', 'تغابن', 'طلاق', 'تحریم', 'ملک', 'قلم', 'حاقه', 'معارج',
  'نوح', 'جن', 'مزمل', 'مدثر', 'قیامت', 'انسان', 'مرسلات', 'نبأ', 'نازعات', 'عبس',
  'تکویر', 'انفطار', 'مطففین', 'انشقاق', 'بروج', 'طارق', 'اعلی', 'غاشیه', 'فجر', 'بلد',
  'شمس', 'لیل', 'ضحی', 'انشراح', 'تین', 'علق', 'قدر', 'بینه', 'زلزله', 'عادیات',
  'قارعه', 'تکاثر', 'عصر', 'همزه', 'فیل', 'قریش', 'ماعون', 'کوثر', 'کافرون', 'نصر',
  'مسد', 'اخلاص', 'فلق', 'ناس',
];

const DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
const clean = (s) => String(s || '').replace(DIACRITICS, '').replace(/\s+/g, ' ').trim();
// Loose comparison form: no diacritics, unified alif/ya/kaf shapes, collapsed spaces.
const norm = (s) =>
  String(s || '')
    .replace(DIACRITICS, '')
    .replace(/[\u0671\u0623\u0625\u0622]/g, '\u0627')
    .replace(/\u0649/g, '\u064A')
    .replace(/\u0643/g, '\u06A9')
    .replace(/[\u200C-\u200F\u061C]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
const BASMALA_NORM = 'بسم الله الرحمن الرحيم';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJSON(url, tries = 6) {
  let lastErr;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: { accept: 'application/json' } });
      if (res.status === 429 || res.status >= 500) throw new Error('HTTP ' + res.status);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.json();
    } catch (err) {
      lastErr = err;
      await sleep(700 * Math.pow(2, i));
    }
  }
  throw new Error(`failed ${url}: ${lastErr?.message}`);
}

async function loadSurah(n) {
  const cacheFile = path.join(CACHE_DIR, `surah-${n}.json`);
  try {
    const raw = await fs.readFile(cacheFile, 'utf8');
    return JSON.parse(raw);
  } catch {}
  const json = await getJSON(`${API}/surah/${n}/editions/${EDITIONS}`);
  if (!json?.data?.[0] || !json?.data?.[1]) throw new Error(`bad payload for surah ${n}`);
  await fs.mkdir(CACHE_DIR, { recursive: true });
  await fs.writeFile(cacheFile, JSON.stringify(json));
  return json;
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });

  // Basmala strings are taken from Fatiha so stripping is exact.
  const first = await loadSurah(1);
  const basmalaFaNorm = norm(first.data[1].ayahs[0].text);
  console.log('basmala fa:', first.data[1].ayahs[0].text);

  const index = [];
  const report = [];

  for (let n = 1; n <= 114; n++) {
    const json = n === 1 ? first : await loadSurah(n);
    const arSurah = json.data[0];
    const faSurah = json.data[1];
    const arAyahs = arSurah.ayahs;
    const faAyahs = faSurah.ayahs;
    if (arAyahs.length !== faAyahs.length) {
      throw new Error(`ayah count mismatch surah ${n}: ${arAyahs.length} vs ${faAyahs.length}`);
    }

    let basmala = false;
    const ayahs = arAyahs.map((a, i) => {
      let ar = String(a.text || '').replace(/\s+/g, ' ').trim();
      let fa = String(faAyahs[i].text || '').replace(/\s+/g, ' ').trim();

      if (i === 0 && n !== 1 && n !== 9) {
        // This edition glues the basmala onto ayah 1 of most surahs; strip it by
        // whole tokens (diacritics differ slightly between copies).
        const tokens = ar.split(' ');
        if (tokens.length > 4 && norm(tokens.slice(0, 4).join(' ')) === BASMALA_NORM) {
          ar = tokens.slice(4).join(' ').trim();
          basmala = true;
        } else {
          report.push(`surah ${n}: no basmala prefix in ayah 1`);
        }
        // The Persian translation normally starts after the basmala already.
        const faTokens = fa.split(' ');
        if (faTokens.length > 4 && norm(faTokens.slice(0, 5).join(' ')) === basmalaFaNorm) {
          fa = faTokens.slice(5).join(' ').trim();
        } else if (/^به نام خدا/u.test(fa) && basmala) {
          fa = fa.replace(/^به نام خدا[^،.]{0,60}[،.]?\s*/u, '');
        }
        if (!ar) report.push(`surah ${n}: ayah 1 empty after basmala strip`);
      } else if (i === 0 && n >= 2) {
        basmala = false;
      }

      return { a: a.numberInSurah, v: a.numberInSurah, ar, fa };
    });

    const record = {
      number: n,
      name_fa: NAMES_FA[n - 1],
      name_ar: 'سورة ' + clean(arSurah.name || '').replace(/^سورة\s*/, '').replace(/\u0671/g, '\u0627'),
      name_en: arSurah.englishName || '',
      revelation: (arSurah.revelationType || '').toLowerCase().startsWith('med') ? 'مدنی' : 'مکی',
      ayah_count: ayahs.length,
      basmala,
      ayahs,
    };

    await fs.writeFile(path.join(OUT_DIR, `${n}.json`), JSON.stringify(record, null, 2) + '\n', 'utf8');
    index.push({
      n,
      fa: record.name_fa,
      ar: record.name_ar,
      en: record.name_en,
      rev: record.revelation,
      count: record.ayah_count,
    });
    process.stdout.write(`\r  surah ${n}/114  (${record.ayah_count} ayah)`);
    await sleep(120);
  }

  await fs.writeFile(path.join(OUT_DIR, 'index.json'), JSON.stringify(index, null, 2) + '\n', 'utf8');
  console.log('\ncontent/index.json written with', index.length, 'surahs');
  if (report.length) console.log('notes:\n' + report.join('\n'));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
