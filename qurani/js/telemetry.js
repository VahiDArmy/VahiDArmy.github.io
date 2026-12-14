/* =========================================================================
   telemetry.js — best-effort anonymous view counting. Silent on failure.
   ========================================================================= */

import { TABLES, CACHE_KEYS } from './config.js';
import { readRaw, writeRaw, dateKey } from './utils.js';

export function createTelemetry(supabase) {
  let lastKey = '';

  async function record(verse, serial) {
    if (!supabase || !verse) return;

    const day = dateKey(new Date(serial * 86400000));
    const key = `${day}:${verse.id}`;
    if (key === lastKey) return;
    if (readRaw(CACHE_KEYS.VIEW) === key) return;

    lastKey = key;
    writeRaw(CACHE_KEYS.VIEW, key);

    try {
      await supabase
        .from(TABLES.VIEWS)
        .insert({ verse_id: String(verse.id), day })
        .withTimeout(5000);
    } catch {
      /* silent */
    }
  }

  return { record };
}
