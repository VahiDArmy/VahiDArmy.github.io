/* =========================================================================
   word-translations.js — read/write word_translations rows.
   One row per (surah, ayah, word_index). Status ∈ 'ai' | 'approved' | 'edited'.
   ========================================================================= */

import { QURAN_TABLES } from './quran-config.js';

function key(surah, ayah, wi) {
  return `${surah}:${ayah}:${wi}`;
}

export function createTranslationCache() {
  const map = new Map();

  return {
    get(surah, ayah, wi) {
      return map.get(key(surah, ayah, wi)) || null;
    },
    set(surah, ayah, wi, tr, status) {
      map.set(key(surah, ayah, wi), { tr, status });
    },
    remove(surah, ayah, wi) {
      map.delete(key(surah, ayah, wi));
    },
    has(surah, ayah, wi) {
      return map.has(key(surah, ayah, wi));
    },
    clearAyah(surah, ayah) {
      for (const k of Array.from(map.keys())) {
        if (k.startsWith(`${surah}:${ayah}:`)) map.delete(k);
      }
    },
  };
}

export async function fetchAyahTranslations(supabase, surah, ayah) {
  try {
    const { data } = await supabase
      .from(QURAN_TABLES.WORD_TRANSLATIONS)
      .select('word_index,translation,status')
      .eq('surah', surah)
      .eq('ayah', ayah)
      .withTimeout(6000);
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function upsertWordTranslation(supabase, {
  surah, ayah, wordIndex, wordAr, translation, status = 'ai',
}) {
  try {
    const { error } = await supabase
      .from(QURAN_TABLES.WORD_TRANSLATIONS)
      .upsert(
        [{
          surah, ayah,
          word_index: wordIndex,
          word_ar: wordAr,
          translation,
          status,
        }],
        { onConflict: 'surah,ayah,word_index' },
      )
      .withTimeout(6000);
    return !error;
  } catch {
    return false;
  }
}

export async function updateTranslationStatus(supabase, {
  surah, ayah, wordIndex, status, translation,
}) {
  try {
    const patch = { status };
    if (typeof translation === 'string') patch.translation = translation;
    const { error } = await supabase
      .from(QURAN_TABLES.WORD_TRANSLATIONS)
      .update(patch)
      .eq('surah', surah)
      .eq('ayah', ayah)
      .eq('word_index', wordIndex)
      .withTimeout(6000);
    return !error;
  } catch {
    return false;
  }
}

export async function fetchAiModels(supabase) {
  try {
    const { data } = await supabase
      .from(QURAN_TABLES.AI_MODELS)
      .select('*')
      .eq('active', true)
      .order('sort', { ascending: true })
      .withTimeout(6000);
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}
