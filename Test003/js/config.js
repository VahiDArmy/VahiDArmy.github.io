export const SUPABASE_URL = 'https://ummhohozmpwltbgeczsf.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_WcK2pmYMMu61z0KUub5jLA_KSxGpQD6';
export const OPENROUTER_BASE = 'https://openrouter.ai/api/v1';

export const TIMING = {
  BOOT_MIN: 500,
  POINTER_EASE: 0.08,
  RESIZE_DEBOUNCE: 150,
  VERSE_SWAP: 420,
  POPUP_SHOW: 180,
  BLOOM: 900,
  CROSS_SURAH: 1400,
  TOAST: 2600,
};

export const CACHE = {
  OPENROUTER_KEY: 'quran_ds.openrouter.key',
  MODEL:          'quran_ds.openrouter.model',
  READING:        'quran_ds.reading.position',
  WORD:           'quran_ds.word.cache',
  MODELS:         'quran_ds.models.cache',
};

export const MODELS_FALLBACK = [
  { model_id: 'google/gemini-2.0-flash-exp:free',           label: 'Gemini 2.0 Flash' },
  { model_id: 'meta-llama/llama-3.3-70b-instruct:free',     label: 'Llama 3.3 70B' },
  { model_id: 'mistralai/mistral-small-24b-instruct-2501:free', label: 'Mistral Small 24B' },
];

export const BASMALA = 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ';

// Detects tokens that consist only of waqf/sajdah/rub marks.
export const WAQF_RE = /^[\u06D6-\u06DC\u06DE\u06E9]+$/;

export const DEBUG = true;
