/* =========================================================================
   quran-content.js — load surah index + individual surah files.
   ========================================================================= */

import { QURAN_STORAGE } from './quran-config.js';
import { readJSON, writeJSON } from './utils.js';

const surahCache = new Map();
let indexCache = null;

export async function loadSurahsIndex() {
  if (indexCache) return indexCache;

  const cached = readJSON(QURAN_STORAGE.SURAH_INDEX, null);
  if (cached && Array.isArray(cached) && cached.length === 114) {
    indexCache = cached;
    return cached;
  }

  try {
    const res = await fetch('content/surahs_index.json', { cache: 'no-cache' });
    if (!res.ok) return [];
    const json = await res.json();
    if (Array.isArray(json) && json.length) {
      indexCache = json;
      writeJSON(QURAN_STORAGE.SURAH_INDEX, json);
      return json;
    }
  } catch { /* silent */ }

  return [];
}

export async function loadSurah(number) {
  const n = Number(number);
  if (!n || n < 1 || n > 114) throw new Error(`Invalid surah: ${number}`);
  if (surahCache.has(n)) return surahCache.get(n);

  const res = await fetch(`content/surahs/${n}.json`, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`Surah ${n} unavailable (${res.status})`);
  const json = await res.json();

  if (!json || !Array.isArray(json.ayahs) || !json.ayahs.length) {
    throw new Error(`Surah ${n} malformed`);
  }

  surahCache.set(n, json);
  return json;
}

export function peekSurah(number) {
  return surahCache.get(Number(number)) || null;
}
