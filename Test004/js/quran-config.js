/* =========================================================================
   quran-config.js — config for the parallel Quran site.
   ========================================================================= */

export {
  SUPABASE_URL,
  SUPABASE_KEY,
  TIMING,
  LIMITS,
  STORAGE_PREFIX,
} from './config.js';

export const QURAN_TABLES = Object.freeze({
  WORD_TRANSLATIONS: 'word_translations',
  AI_MODELS:         'ai_models',
});

export const QURAN_STORAGE = Object.freeze({
  API_KEY:      'quran.ds.openrouter.key',
  MODEL:        'quran.ds.openrouter.model',
  LAST_READ:    'quran.ds.lastread.v1',
  SURAH_INDEX:  'quran.ds.surah_index.v1',
});

export const OPENROUTER = Object.freeze({
  URL: 'https://openrouter.ai/api/v1/chat/completions',
  TIMEOUT_MS: 60000,
  REFERER: typeof window !== 'undefined' ? window.location.origin : '',
  TITLE: 'Quran Word Translator',
});
