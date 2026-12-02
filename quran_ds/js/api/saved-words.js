
```js
import { sb, ensureSession } from '../supabase.js';
import { TABLES } from '../config.js';
import { state, keyOf, surahKey } from '../state.js';

export async function fetchSavedWordsBySurah(surah) {
  const { data, error } = await sb
    .from(TABLES.savedWords)
    .select('*')
    .eq('surah', Number(surah))
    .order('ayah', { ascending: true })
    .order('word_index', { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function fetchAllSavedWords() {
  const { data, error } = await sb
    .from(TABLES.savedWords)
    .select('surah, ayah, word_index, word_ar, translation_fa, model_used, model_requested, updated_at')
    .order('updated_at', { ascending: false })
    .limit(5000);
  if (error) throw error;
  return data || [];
}

export function ingestSavedWords(rows) {
  const map = new Map(state.get('savedWords'));
  for (const row of rows) {
    const k = keyOf(row.surah, row.ayah, row.word_index);
    map.set(k, row);
  }
  state.set('savedWords', map);
}

export function getSavedWord(surah, ayah, wordIndex) {
  return state.get('savedWords').get(keyOf(surah, ayah, wordIndex)) || null;
}

export async function saveWordTranslation({
  surah,
  ayah,
  wordIndex,
  wordAr,
  translationFa,
  modelRequested,
  modelUsed,
}) {
  await ensureSession();
  const userId = state.get('user');
  const existing = getSavedWord(surah, ayah, wordIndex);

  if (existing) {
    const { error: histErr } = await sb.from(TABLES.savedWordHistory).insert({
      saved_word_id: existing.id,
      translation_fa: existing.translation_fa,
      model_requested: existing.model_requested,
      model_used: existing.model_used,
      replaced_by: userId,
    });
    if (histErr) console.warn('history insert failed', histErr);
  }

  const payload = {
    surah: Number(surah),
    ayah: Number(ayah),
    word_index: Number(wordIndex),
    word_ar: wordAr,
    translation_fa: translationFa,
    model_requested: modelRequested || null,
    model_used: modelUsed || null,
    created_by: userId,
  };

  const { data, error } = await sb
    .from(TABLES.savedWords)
    .upsert(payload, { onConflict: 'surah,ayah,word_index' })
    .select()
    .single();
  if (error) throw error;

  const map = new Map(state.get('savedWords'));
  map.set(keyOf(surah, ayah, wordIndex), data);
  state.set('savedWords', map);
  return data;
}

export async function fetchWordHistory(savedWordId) {
  const { data, error } = await sb
    .from(TABLES.savedWordHistory)
    .select('*')
    .eq('saved_word_id', savedWordId)
    .order('replaced_at', { ascending: false })
    .limit(50);
  if (error) throw error;
  return data || [];
}

export async function deleteSavedWord(surah, ayah, wordIndex) {
  await ensureSession();
  const existing = getSavedWord(surah, ayah, wordIndex);
  if (!existing) return;
  const { error } = await sb.from(TABLES.savedWords).delete().eq('id', existing.id);
  if (error) throw error;
  const map = new Map(state.get('savedWords'));
  map.delete(keyOf(surah, ayah, wordIndex));
  state.set('savedWords', map);
}

export async function preloadSurahSaved(surah) {
  try {
    const rows = await fetchSavedWordsBySurah(surah);
    ingestSavedWords(rows);
  } catch (err) {
    console.warn('preload saved words failed', err);
  }
}

export async function preloadAllSaved() {
  try {
    const rows = await fetchAllSavedWords();
    ingestSavedWords(rows);
    return rows.length;
  } catch (err) {
    console.warn('preload all saved failed', err);
    return 0;
  }
}

export function savedCountBySurah() {
  const out = new Map();
  for (const row of state.get('savedWords').values()) {
    const k = surahKey(row.surah);
    out.set(k, (out.get(k) || 0) + 1);
  }
  return out;
}
