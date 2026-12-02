
```js
import { CONTENT_BASE } from '../config.js';
import { idbGet, idbSet, withTimeout } from '../utils/async.js';

const cache = new Map();

export async function loadSurah(number) {
  const n = Number(number);
  if (!Number.isFinite(n) || n < 1 || n > 114) {
    throw new Error('شمارهٔ سوره نامعتبر است');
  }
  if (cache.has(n)) return cache.get(n);
  const cached = await idbGet(`surah:${n}`);
  if (cached && cached.ayahs && Array.isArray(cached.ayahs)) {
    cache.set(n, cached);
    return cached;
  }
  const res = await withTimeout(
    fetch(`${CONTENT_BASE}/${n}.json`, { cache: 'force-cache' }),
    20000,
    'content-timeout'
  );
  if (!res.ok) throw new Error(`بارگذاری سوره ${n} ناموفق بود (${res.status})`);
  const data = await res.json();
  const normalized = normalizeSurah(data, n);
  cache.set(n, normalized);
  idbSet(`surah:${n}`, normalized).catch(() => {});
  return normalized;
}

export function normalizeSurah(data, fallbackNumber) {
  if (!data || typeof data !== 'object') throw new Error('دادهٔ سوره نامعتبر است');
  const number = Number(data.number ?? fallbackNumber);
  const ayahsRaw = Array.isArray(data.ayahs) ? data.ayahs : [];
  const ayahs = ayahsRaw
    .map((a, i) => ({
      number: Number(a.a ?? a.v ?? i + 1),
      v: Number(a.v ?? i + 1),
      ar: String(a.ar ?? '').trim(),
      fa: String(a.fa ?? '').trim(),
      words: splitWords(String(a.ar ?? '').trim()),
      raw: a,
    }))
    .filter((a) => a.ar.length > 0);

  return {
    number,
    nameFa: String(data.name_fa ?? ''),
    nameAr: String(data.name_ar ?? ''),
    nameEn: String(data.name_en ?? ''),
    revelation: String(data.revelation ?? ''),
    ayahCount: Number(data.ayah_count ?? ayahs.length),
    ayahs,
  };
}

const WORD_RE = /[^\s\u200c\u200f\u200e]+/g;

export function splitWords(text) {
  if (!text) return [];
  const out = [];
  WORD_RE.lastIndex = 0;
  let m;
  while ((m = WORD_RE.exec(text)) !== null) {
    out.push({ text: m[0], start: m.index, end: m.index + m[0].length });
  }
  return out;
}

export function wordTextAt(ayah, index) {
  if (!ayah || !Array.isArray(ayah.words)) return '';
  const w = ayah.words[index];
  return w ? w.text : '';
}

export async function loadAyahContext(surahNumber, ayahNumber) {
  const surah = await loadSurah(surahNumber);
  const ayah = surah.ayahs.find((a) => a.number === Number(ayahNumber));
  return { surah, ayah };
}

export function clearContentCache() {
  cache.clear();
}
