/* =========================================================================
   content.js — loads the local content bundle, normalizes it, and merges
   any remote rows that happen to be reachable. Never blocks the UI.
   ========================================================================= */

import { CONTENT_URL, CACHE_KEYS, TABLES } from './config.js';
import { readJSON, writeJSON, normalizeArabic, stableHash } from './utils.js';

let memo = null;

/* ---- Normalization ------------------------------------------------------ */

function normalizeWords(rawWords, arabicText) {
  const list = Array.isArray(rawWords) ? rawWords : [];

  if (list.length) {
    return list
      .map((w, i) => {
        if (typeof w === 'string') {
          return { ar: normalizeArabic(w), tr: '', tl: '', i };
        }
        const ar = normalizeArabic(w.ar || w.arabic || w.text || '');
        return {
          ar,
          tr: String(w.tr || w.translation || w.gloss || '').trim(),
          tl: String(w.tl || w.transliteration || w.translit || '').trim(),
          i,
        };
      })
      .filter((w) => w.ar);
  }

  const tokens = normalizeArabic(arabicText).split(/\s+/).filter(Boolean);
  return tokens.map((ar, i) => ({ ar, tr: '', tl: '', i }));
}

function normalizeVerse(raw, index) {
  const arabic = normalizeArabic(raw.arabic || raw.text || raw.ar || '');
  const words = normalizeWords(raw.words, arabic);

  return {
    id: String(raw.id || `v-${stableHash(arabic + index)}`),
    index,
    surah: raw.surah ?? raw.chapter ?? null,
    ayah: raw.ayah ?? raw.verse ?? null,
    surahName: String(raw.surah_name || raw.surahName || raw.chapter_name || '').trim(),
    arabic: words.length ? words.map((w) => w.ar).join(' ') : arabic,
    translation: String(raw.translation || raw.en || raw.text_en || '').trim(),
    transliteration: String(raw.transliteration || raw.translit || '').trim(),
    words,
  };
}

function normalizeBundle(raw) {
  if (!raw) return [];
  const list = Array.isArray(raw) ? raw : Array.isArray(raw.verses) ? raw.verses : [];
  return list.map(normalizeVerse).filter((v) => v.arabic);
}

/* ---- Remote merge ------------------------------------------------------- */

function remoteRowsToVerses(verseRows, wordRows) {
  if (!Array.isArray(verseRows) || !verseRows.length) return [];

  const wordsByVerse = new Map();
  for (const row of wordRows || []) {
    const key = String(row.verse_id ?? row.verseId ?? '');
    if (!key) continue;
    if (!wordsByVerse.has(key)) wordsByVerse.set(key, []);
    wordsByVerse.get(key).push(row);
  }

  for (const arr of wordsByVerse.values()) {
    arr.sort((a, b) => (a.position ?? a.pos ?? 0) - (b.position ?? b.pos ?? 0));
  }

  return verseRows.map((row, i) => {
    const id = String(row.id ?? `r-${i}`);
    const words = (wordsByVerse.get(id) || []).map((w) => ({
      ar: w.arabic ?? w.ar ?? '',
      tr: w.translation ?? w.tr ?? '',
      tl: w.transliteration ?? w.tl ?? '',
    }));

    return normalizeVerse(
      {
        id,
        surah: row.surah,
        ayah: row.ayah,
        surah_name: row.surah_name,
        arabic: row.arabic,
        translation: row.translation,
        transliteration: row.transliteration,
        words,
      },
      i
    );
  });
}

/* ---- Public API --------------------------------------------------------- */

export async function loadContent({ supabase = null } = {}) {
  if (memo && memo.length) return memo;

  let verses = [];

  // 1. Remote first (cheap, and keeps the app in sync with the backend).
  if (supabase) {
    try {
      const verseRows = await supabase.fetchAll(TABLES.VERSES, {
        orderBy: 'sort_index',
        pageSize: 500,
        maxPages: 4,
      });
      if (verseRows && verseRows.length) {
        const wordRows = await supabase.fetchAll(TABLES.WORDS, {
          pageSize: 1000,
          maxPages: 12,
          orderBy: 'position',
        });
        const remote = remoteRowsToVerses(verseRows, wordRows);
        if (remote.length) verses = remote;
      }
    } catch {
      /* stay silent — local bundle is the floor */
    }
  }

  // 2. Local bundle.
  if (!verses.length) {
    const cached = readJSON(CACHE_KEYS.CONTENT, null);
    if (cached && Array.isArray(cached) && cached.length) {
      verses = normalizeBundle(cached);
    }
  }

  if (!verses.length) {
    try {
      const res = await fetch(CONTENT_URL, { cache: 'no-cache' });
      if (res.ok) {
        const json = await res.json();
        verses = normalizeBundle(json);
        if (verses.length) writeJSON(CACHE_KEYS.CONTENT, verses.map(serializeVerse));
      }
    } catch {
      /* offline and uncached */
    }
  }

  memo = verses;
  return verses;
}

function serializeVerse(verse) {
  return {
    id: verse.id,
    surah: verse.surah,
    ayah: verse.ayah,
    surah_name: verse.surahName,
    arabic: verse.arabic,
    translation: verse.translation,
    transliteration: verse.transliteration,
    words: verse.words.map((w) => ({ ar: w.ar, tr: w.tr, tl: w.tl })),
  };
}

export function peekContent() {
  return memo || [];
}

export function clearContentMemo() {
  memo = null;
}
