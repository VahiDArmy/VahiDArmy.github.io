/* =========================================================================
   content.js — loads the supplication bundle, normalizes it into the
   internal "verse" shape (section -> verse), and merges any remote rows
   that happen to be reachable. Never blocks the UI.
   ========================================================================= */

import { CONTENT_URLS, CACHE_KEYS, TABLES } from './config.js';
import { readJSON, writeJSON, normalizeArabic, stableHash } from './utils.js';

let memo = null;

/* ---- Word normalization ------------------------------------------------- */

function normalizeWordList(rawWords) {
  const list = Array.isArray(rawWords) ? rawWords : [];

  return list
    .map((w, i) => {
      if (typeof w === 'string') {
        return { ar: normalizeArabic(w), tr: '', tl: '', i };
      }
      // The supplication file uses `fa` for the Farsi gloss. Remote rows
      // use `translation`. Both are folded into `tr` here; `tl` is the
      // transliteration channel and stays empty when the source has none.
      const ar = normalizeArabic(w.ar || w.arabic || w.text || '');
      const tr = String(w.fa || w.tr || w.translation || w.gloss || '').trim();
      const tl = String(w.tl || w.transliteration || w.translit || '').trim();
      return { ar, tr, tl, i };
    })
    .filter((w) => w.ar);
}

/* ---- Section normalization (the actual shape of the attached file) ------ */

function normalizeSection(section, index) {
  const words = normalizeWordList(section.words);

  const arabic = words.length
    ? words.map((w) => w.ar).join(' ')
    : '';

  // No section-level translation exists in the file. The honest thing is a
  // running literal gloss, produced by concatenating the per-word Farsi.
  const translation = words
    .map((w) => w.tr)
    .filter(Boolean)
    .join(' ');

  return {
    id: String(section.id ?? `s-${index}`),
    index,
    sectionId: section.id ?? null,
    surah: null,
    ayah: null,
    surahName: '',
    arabic,
    translation,
    transliteration: '',
    words,
  };
}

/* ---- Generic verse normalization (cache / remote rows) ------------------ */

function normalizeVerse(raw, index) {
  const arabic = normalizeArabic(raw.arabic || raw.text || raw.ar || '');
  const words = normalizeWordList(raw.words);

  return {
    id: String(raw.id || `v-${stableHash(arabic + index)}`),
    index,
    sectionId: raw.sectionId ?? null,
    surah: raw.surah ?? null,
    ayah: raw.ayah ?? null,
    surahName: String(raw.surah_name || raw.surahName || raw.chapter_name || '').trim(),
    arabic: words.length ? words.map((w) => w.ar).join(' ') : arabic,
    translation: String(raw.translation || raw.en || raw.text_en || '').trim(),
    transliteration: String(raw.transliteration || raw.translit || '').trim(),
    words,
  };
}

/* ---- Bundle dispatch ---------------------------------------------------- */

function normalizeBundle(raw) {
  if (!raw) return [];

  // Section form: { sections: [ { id, words: [...] } ] }
  if (Array.isArray(raw.sections)) {
    return raw.sections
      .map((s, i) => normalizeSection(s, i))
      .filter((v) => v.arabic);
  }

  // Verse form: { verses: [...] }
  if (Array.isArray(raw.verses)) {
    return raw.verses
      .map((v, i) => normalizeVerse(v, i))
      .filter((v) => v.arabic);
  }

  // Bare array (already normalized shape, or cached rows).
  if (Array.isArray(raw)) {
    return raw
      .map((v, i) => normalizeVerse(v, i))
      .filter((v) => v.arabic);
  }

  return [];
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

  // 2. Cached normalized bundle.
  if (!verses.length) {
    const cached = readJSON(CACHE_KEYS.CONTENT, null);
    if (cached && Array.isArray(cached) && cached.length) {
      const normalized = normalizeBundle(cached);
      if (normalized.length) verses = normalized;
    }
  }

  // 3. Static JSON bundle(s).
  if (!verses.length) {
    for (const url of CONTENT_URLS) {
      try {
        const res = await fetch(url, { cache: 'no-cache' });
        if (!res.ok) continue;
        const json = await res.json();
        const normalized = normalizeBundle(json);
        if (normalized.length) {
          verses = normalized;
          writeJSON(CACHE_KEYS.CONTENT, verses.map(serializeVerse));
          break;
        }
      } catch {
        /* try next source */
      }
    }
  }

  memo = verses;
  return verses;
}

function serializeVerse(verse) {
  return {
    id: verse.id,
    sectionId: verse.sectionId,
    arabic: verse.arabic,
    translation: verse.translation,
    words: verse.words.map((w) => ({ ar: w.ar, tr: w.tr, tl: w.tl })),
  };
}

export function peekContent() {
  return memo || [];
}

export function clearContentMemo() {
  memo = null;
}
