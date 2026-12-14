/* =========================================================================
   daily.js — deterministic day → verse mapping. No auth, no randomness.
   ========================================================================= */

import { TABLES } from './config.js';
import { daySerial, dateKey, mod } from './utils.js';

export function currentDaySerial(offset = 0) {
  return daySerial(new Date()) + offset;
}

export function verseIndexForDay(serial, total) {
  if (!total || total < 1) return 0;
  // A gentle prime stride keeps consecutive days from feeling sequential
  // while remaining perfectly deterministic.
  return mod(serial * 7 + 3, total);
}

export function verseForDay(verses, serial) {
  if (!verses || !verses.length) return null;
  const idx = verseIndexForDay(serial, verses.length);
  return { verse: verses[idx], index: idx };
}

export async function resolveDailyOverride(supabase, verses, serial) {
  if (!supabase || !verses || !verses.length) return null;

  const key = dateKey(new Date(serial * 86400000));

  try {
    const { data, error } = await supabase
      .from(TABLES.DAILY)
      .select('*')
      .eq('day', key)
      .limit(1)
      .withTimeout(4000);

    if (error || !data || !data.length) return null;

    const row = data[0];
    const verseId = String(row.verse_id ?? row.verseId ?? '');
    if (!verseId) return null;

    const idx = verses.findIndex((v) => String(v.id) === verseId);
    if (idx < 0) return null;

    return { verse: verses[idx], index: idx };
  } catch {
    return null;
  }
}

export function dayProgress(serial) {
  const d = new Date(serial * 86400000);
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const now = Date.now();
  const frac = (now - start) / 86400000;
  return Math.max(0, Math.min(1, frac));
}

export function relativeDayLabel(offset) {
  if (offset === 0) return 'today';
  if (offset < 0) return `-${Math.abs(offset)}`;
  return `+${offset}`;
}
