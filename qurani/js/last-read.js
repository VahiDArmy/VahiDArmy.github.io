/* =========================================================================
   last-read.js — persist current surah/ayah position across sessions.
   ========================================================================= */

import { QURAN_STORAGE } from './quran-config.js';
import { readJSON, writeJSON } from './utils.js';

const DEFAULT = { surah: 1, ayah: 1 };

export function loadLastRead() {
  const raw = readJSON(QURAN_STORAGE.LAST_READ, null);
  if (!raw || typeof raw !== 'object') return { ...DEFAULT };
  const surah = Number(raw.surah);
  const ayah  = Number(raw.ayah);
  if (!Number.isInteger(surah) || surah < 1 || surah > 114) return { ...DEFAULT };
  if (!Number.isInteger(ayah) || ayah < 1) return { ...DEFAULT };
  return { surah, ayah };
}

export function saveLastRead({ surah, ayah }) {
  if (!Number.isInteger(surah) || !Number.isInteger(ayah)) return;
  writeJSON(QURAN_STORAGE.LAST_READ, { surah, ayah });
}
