
```js
// Central configuration. No secrets here beyond the public publishable Supabase key.

export const SUPABASE_URL = 'https://kehylspimkjheqlsvepd.supabase.co';
export const SUPABASE_KEY = 'sb_publishable__KcpgRwSLxHi3OpcQCghMQ_n_JpfGxI';

export const OPENROUTER_BASE = 'https://openrouter.ai/api/v1';
export const OPENROUTER_REFERER = 'https://github.com/';
export const OPENROUTER_AUTO = 'openrouter/free';

export const CONTENT_BASE = 'content';
export const CONTENT_MANIFEST = 'content/index.json';

export const STORAGE_PREFIX = 'qrn_ds_';

export const TABLES = Object.freeze({
  savedWords: 'qrn_ds_saved_words',
  savedWordHistory: 'qrn_ds_saved_word_history',
  bookmarks: 'qrn_ds_bookmarks',
  notes: 'qrn_ds_notes',
  readingState: 'qrn_ds_reading_state',
  aiLog: 'qrn_ds_ai_log',
  aiModels: 'ai_models',
});

export const PROMPT_VERSION = 'word-v1';
export const ASK_PROMPT_VERSION = 'ask-v1';

export const DEFAULT_SETTINGS = Object.freeze({
  theme: 'dark',
  arabicSize: 30,
  persianSize: 15,
  arabicLineHeight: 2.15,
  persianLineHeight: 1.95,
  translationVisible: false,
  showSavedWords: true,
  showOrnaments: true,
  stickyControls: true,
  selectedModel: OPENROUTER_AUTO,
});

export const REVELATION_LABELS = Object.freeze({
  'مکی': 'مکی',
  'مدنی': 'مدنی',
  'Meccan': 'مکی',
  'Medinan': 'مدنی',
});
