/**
 * content.js — loads the prebuilt surah files (content/1..114.json).
 */
import { CONFIG } from './config.js';

const cache = new Map();
let indexPromise = null;
let indexData = null;

async function fetchJSON(url) {
  const res = await fetch(url, { cache: 'force-cache' });
  if (!res.ok) throw new Error(`بارگذاری ${url} ناموفق بود (${res.status})`);
  return res.json();
}

export function getIndex() {
  if (indexData) return Promise.resolve(indexData);
  if (!indexPromise) {
    indexPromise = fetchJSON(CONFIG.content.index).then((rows) => {
      if (!Array.isArray(rows) || !rows.length) throw new Error('فهرست سوره‌ها خالی است.');
      indexData = rows;
      return rows;
    }).catch((err) => {
      indexPromise = null;
      throw err;
    });
  }
  return indexPromise;
}

export async function getSurah(number) {
  const n = Number(number);
  if (!(n >= 1 && n <= 114)) throw new Error('شمارهٔ سوره نامعتبر است.');
  if (cache.has(n)) return cache.get(n);
  const promise = fetchJSON(CONFIG.content.surah(n)).then((data) => {
    const normalised = normaliseSurah(data, n);
    cache.set(n, normalised);
    return normalised;
  }).catch((err) => {
    cache.delete(n);
    throw err;
  });
  cache.set(n, promise);
  return promise;
}

export function cachedSurah(number) {
  const value = cache.get(Number(number));
  return value && typeof value.then !== 'function' ? value : null;
}

function normaliseSurah(data, number) {
  if (!data || typeof data !== 'object') throw new Error('ساختار فایل سوره نامعتبر است.');
  const ayahs = Array.isArray(data.ayahs) ? data.ayahs : [];
  if (!ayahs.length) throw new Error('این سوره هیچ آیه‌ای ندارد.');
  return {
    number: Number(data.number || number),
    name_fa: data.name_fa || '',
    name_ar: data.name_ar || '',
    name_en: data.name_en || '',
    revelation: data.revelation || '',
    ayah_count: Number(data.ayah_count || ayahs.length),
    basmala: Boolean(data.basmala),
    ayahs: ayahs.map((ayah, index) => ({
      a: Number(ayah.a ?? ayah.v ?? index + 1),
      v: Number(ayah.v ?? ayah.a ?? index + 1),
      ar: String(ayah.ar || ''),
      fa: String(ayah.fa || ''),
    })),
  };
}

/** Index entry (small metadata) for the sidebar. */
export function metaOf(index, number) {
  return index.find((item) => Number(item.n) === Number(number)) || null;
}

/* ------------------------------------------------------------------ */
/* Tokenisation                                                       */
/* ------------------------------------------------------------------ */

/** Qur'anic annotation signs (waqf marks, sajda, rub-el-hizb …). */
const MARKS = /[\u0610-\u061A\u06D6-\u06ED\u08F0-\u08F3\u06DD\u06DE\u06E9]/g;
const LETTER = /[\u0620-\u064A\u066E-\u06D3\u06FA-\u06FF]/;

/**
 * Split an ayah into clickable words.
 * Pure punctuation/marks tokens are attached to the previous word so word
 * indexes stay stable and match what the AI is asked about.
 *
 * @returns {{i:number, display:string, core:string}[]}
 */
export function splitAyahWords(ar) {
  const words = [];
  for (const token of String(ar || '').split(/\s+/)) {
    if (!token) continue;
    const core = token.replace(MARKS, '').trim();
    if (!LETTER.test(core)) {
      if (words.length) words[words.length - 1].display += ' ' + token;
      continue;
    }
    words.push({ i: words.length, display: token, core: token });
  }
  return words;
}

export function totalWordCount(surah) {
  let total = 0;
  for (const ayah of surah.ayahs) total += splitAyahWords(ayah.ar).length;
  return total;
}
