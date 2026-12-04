/* =========================================================================
   data.js — content loading, manifest, basmala handling, tokenisation
   ========================================================================= */

import { CONFIG } from './config.js';

const BASMALA = 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ';

const surahCache = new Map();
let manifestPromise = null;
let manifest = null;

/* ---- fetching --------------------------------------------------------- */

export async function getManifest() {
  if (manifest) return manifest;
  if (manifestPromise) return manifestPromise;

  manifestPromise = (async () => {
    try {
      const response = await fetch(`${CONFIG.contentBase}index.json`, { cache: 'no-cache' });
      if (!response.ok) throw new Error(String(response.status));
      const data = await response.json();
      const list = Array.isArray(data) ? data : data?.surahs;
      manifest = Array.isArray(list) ? list : [];
    } catch (error) {
      console.warn('[data] manifest unavailable', error);
      manifest = [];
    }
    return manifest;
  })();

  return manifestPromise;
}

export function getManifestSync() {
  return manifest || [];
}

export async function loadSurah(number) {
  const n = Number(number);
  if (!Number.isInteger(n) || n < 1 || n > 114) return null;
  if (surahCache.has(n)) return surahCache.get(n);

  try {
    const response = await fetch(`${CONFIG.contentBase}${n}.json`, { cache: 'no-cache' });
    if (!response.ok) throw new Error(String(response.status));
    const raw = await response.json();
    const surah = prepareSurah(raw, n);
    surahCache.set(n, surah);
    return surah;
  } catch (error) {
    console.warn(`[data] surah ${n} unavailable`, error);
    surahCache.set(n, null);
    return null;
  }
}

export function findManifestEntry(number, list = getManifestSync()) {
  const n = Number(number);
  return list.find((entry) => Number(entry.n ?? entry.number) === n) || null;
}

/* ---- normalisation --------------------------------------------------- */

function prepareSurah(raw, n) {
  const ayahs = Array.isArray(raw?.ayahs) ? raw.ayahs : [];
  const normalized = ayahs
    .map((ayah, index) => ({
      v: Number(ayah.v ?? ayah.a ?? index + 1),
      a: Number(ayah.a ?? raw.number ?? n),
      ar: String(ayah.ar ?? '').trim(),
      fa: String(ayah.fa ?? '').trim()
    }))
    .filter((ayah) => ayah.ar);

  const split = splitBasmala(n, normalized);

  return {
    number: Number(raw?.number ?? n),
    nameFa: String(raw?.name_fa ?? ''),
    nameAr: String(raw?.name_ar ?? ''),
    nameEn: String(raw?.name_en ?? ''),
    revelation: String(raw?.revelation ?? ''),
    ayahCount: Number(raw?.ayah_count ?? normalized.length),
    basmala: split.basmala,
    ayahs: split.ayahs.map((ayah) => ({
      ...ayah,
      tokens: tokenize(ayah.ar)
    }))
  };
}

const MARKS = /^[\u06D6-\u06ED\u06DD\u06DE\u06E9]+$/;

function tokenize(text) {
  let wordIndex = 0;
  return String(text || '')
    .split(/\s+/)
    .filter(Boolean)
    .map((token) => {
      const isWord = !MARKS.test(token);
      return {
        text: token,
        isWord,
        index: isWord ? wordIndex++ : -1
      };
    });
}

/* ---- basmala --------------------------------------------------------- */

function comparable(text) {
  return String(text || '')
    .replace(/[\u064B-\u065F\u0670\u0640\u06D6-\u06ED]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/\s+/g, ' ')
    .trim();
}

const BASMALA_WORDS = comparable(BASMALA).split(' ');

function splitBasmala(surahNumber, ayahs) {
  if (!ayahs.length) return { basmala: '', ayahs };
  if (Number(surahNumber) === 1) return { basmala: '', ayahs };

  const first = ayahs[0];
  const words = first.ar.split(/\s+/).filter(Boolean);
  if (words.length <= 4) return { basmala: '', ayahs };

  const lead = words.slice(0, 4).map(comparable);
  const isBasmala = lead.length === 4 && BASMALA_WORDS.every((word, i) => word === lead[i]);

  if (!isBasmala) return { basmala: '', ayahs };

  const rest = words.slice(4).join(' ');
  if (!rest) return { basmala: '', ayahs };

  const patched = [{ ...first, ar: rest }, ...ayahs.slice(1)];
  return { basmala: BASMALA, ayahs: patched };
}


/* ---- helpers used by views ------------------------------------------- */

export function joinWords(tokens) {
  return tokens.map((token) => token.text).join(' ');
}

export function verseWords(ayah) {
  return ayah.tokens.filter((token) => token.isWord);
}

export function normaliseAlpha(text) {
  return String(text || '')
    .replace(/[\u064B-\u065F\u0670\u0640\u06D6-\u06ED]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/[ىي]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[ـ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
