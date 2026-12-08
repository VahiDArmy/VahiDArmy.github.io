/* =========================================================================
   config.js — endpoints, table names, tunables.
   ========================================================================= */

export const SUPABASE_URL = 'https://ummhohozmpwltbgeczsf.supabase.co';

export const SUPABASE_KEY = 'sb_publishable_WcK2pmYMMu61z0KUub5jLA_KSxGpQD6';

export const TABLES = Object.freeze({
  VERSES: 'istghfar_ds_verses',
  WORDS:  'istghfar_ds_words',
  DAILY:  'istghfar_ds_daily',
  VIEWS:  'istghfar_ds_views',
  STARS:  'istghfar_ds_stars',
});

export const CONTENT_URL = 'content/verses.json';

export const CACHE_KEYS = Object.freeze({
  CONTENT: 'istghfar.ds.content.v1',
  DAY:     'istghfar.ds.day.v1',
  VIEW:    'istghfar.ds.view.v1',
});

export const TIMING = Object.freeze({
  BOOT_MIN:        620,
  DAY_SWEEP:       420,
  GLITCH_MS:       380,
  POPUP_SHOW:      140,
  POPUP_HIDE:      160,
  RESIZE_DEBOUNCE: 140,
  POINTER_EASE:    0.08,
  FLASH_MS:        520,
});

export const LIMITS = Object.freeze({
  POPUP_MAX_WIDTH:  260,
  POPUP_EDGE_PAD:   10,
  POPUP_GAP:        12,
  DENSITY_DENSE:    34,
  DENSITY_SPARSE:   6,
});

export const STORAGE_PREFIX = 'istghfar.ds.';

export const DEBUG = false;
