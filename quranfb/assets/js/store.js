/* =========================================================================
   store.js — localStorage-backed state (settings, reading position, drafts)
   ========================================================================= */

import { CONFIG } from './config.js';

const PREFIX = CONFIG.storagePrefix;

export const DEFAULTS = {
  theme: 'dark',            // 'dark' | 'light'
  quranFont: 'amiri',       // 'amiri' | 'scheherazade'
  scale: 1,                 // arabic text scale
  showTranslation: false,   // translation is hidden by default
  autoReasoning: true,
  model: '',                // default model id for word translation
  orKey: '',                // OpenRouter key — local only
  sbUrl: CONFIG.supabaseUrl,
  sbKey: ''                 // Supabase publishable key — local only
};

const SETTINGS_KEY = PREFIX + 'settings.v1';
const READ_KEY = PREFIX + 'read.v1';
const SAVED_KEY = PREFIX + 'saved-cache.v1';

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

let settings = { ...DEFAULTS, ...readJSON(SETTINGS_KEY, {}) };
const listeners = new Set();

export function getSettings() {
  return settings;
}

export function patchSettings(patch) {
  settings = { ...settings, ...patch };
  writeJSON(SETTINGS_KEY, settings);
  for (const fn of listeners) {
    try { fn(settings, patch); } catch (e) { console.warn(e); }
  }
  return settings;
}

export function onSettings(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/* ---- reading position ------------------------------------------------- */

let readState = readJSON(READ_KEY, { last: null, bySurah: {} });

export function getLastRead() {
  return readState.last;
}

export function getSurahProgress(surah) {
  return readState.bySurah?.[surah] ?? null;
}

export function saveProgress(surah, ayah) {
  const s = Number(surah);
  const a = Number(ayah);
  if (!s || !a) return;
  readState.bySurah[s] = a;
  readState.last = { s, a, at: Date.now() };
  writeJSON(READ_KEY, readState);
}

/* ---- local mirror of saved meanings (offline + instant paint) --------- */

let savedCache = readJSON(SAVED_KEY, {});

export function cacheMeaning(row) {
  if (!row) return;
  savedCache[`${row.surah}:${row.ayah}:${row.word_index}`] = row;
  writeJSON(SAVED_KEY, savedCache);
}

export function uncacheMeaning(surah, ayah, wordIndex) {
  delete savedCache[`${surah}:${ayah}:${wordIndex}`];
  writeJSON(SAVED_KEY, savedCache);
}

export function getCachedMeaning(surah, ayah, wordIndex) {
  return savedCache[`${surah}:${ayah}:${wordIndex}`] ?? null;
}
