/* =========================================================================
   quran-content.js — load surah index + individual surah files.
   Tries several folder layouts so a wrong path is loud, not silent.
   ========================================================================= */

import { QURAN_STORAGE } from './quran-config.js';
import { readJSON, writeJSON } from './utils.js';

const surahCache = new Map();
let indexCache = null;
let lastAttemptedPaths = [];

const INDEX_PATHS = [
  'content/surahs_index.json',
  'content/surahs/surahs_index.json',
  'content/index.json',
];

function surahPaths(n) {
  const padded = String(n).padStart(3, '0');
  return [
    `content/surahs/${n}.json`,
    `content/surahs/${padded}.json`,
    `content/${n}.json`,
    `content/${padded}.json`,
  ];
}

async function fetchJson(urls) {
  const errors = [];
  for (const url of urls) {
    lastAttemptedPaths.push(url);
    try {
      const res = await fetch(url, { cache: 'no-cache' });
      if (!res.ok) {
        errors.push(`${url} → HTTP ${res.status}`);
        continue;
      }
      const json = await res.json();
      return { json, url };
    } catch (e) {
      errors.push(`${url} → ${e && e.message ? e.message : 'network error'}`);
    }
  }
  const err = new Error(`All paths failed:\n${errors.join('\n')}`);
  err.paths = errors;
  throw err;
}

export async function loadSurahsIndex() {
  if (indexCache) return indexCache;

  const cached = readJSON(QURAN_STORAGE.SURAH_INDEX, null);
  if (cached && Array.isArray(cached) && cached.length === 114) {
    indexCache = cached;
    return cached;
  }

  const { json } = await fetchJson(INDEX_PATHS);
  if (!Array.isArray(json) || !json.length) {
    throw new Error('surahs_index.json is not a non-empty array');
  }
  indexCache = json;
  writeJSON(QURAN_STORAGE.SURAH_INDEX, json);
  return json;
}

export async function loadSurah(number) {
  const n = Number(number);
  if (!n || n < 1 || n > 114) throw new Error(`Invalid surah number: ${number}`);
  if (surahCache.has(n)) return surahCache.get(n);

  const { json } = await fetchJson(surahPaths(n));
  if (!json || !Array.isArray(json.ayahs) || !json.ayahs.length) {
    throw new Error(`Surah ${n}: malformed (no ayahs array)`);
  }
  surahCache.set(n, json);
  return json;
}

export function peekSurah(number) {
  return surahCache.get(Number(number)) || null;
}

export function getLastAttemptedPaths() {
  return lastAttemptedPaths.slice();
}
