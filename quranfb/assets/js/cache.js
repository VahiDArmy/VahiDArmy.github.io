/**
 * cache.js — instant local layer for confirmed word meanings and the
 * "waiting for confirmation" queue.
 *
 * Two separate stores on purpose:
 *
 *  - `wordCache`  = confirmed meanings (already written to Supabase). Used for
 *                   the gloss under each word and offline reading.
 *  - `pendingQueue` = AI proposals that have NOT been confirmed yet. Nothing in
 *                   here is ever written to Supabase until the user approves it
 *                   in the review sheet.
 */
import { storage, emit, debounce } from './utils.js';

const WORD_PREFIX = 'qrn:words:';
const PENDING_KEY = 'qrn:pending:v1';

const memory = new Map(); // surah -> Map("ayah:word" -> record)

const persist = debounce((surah) => {
  const map = memory.get(surah);
  if (!map) return;
  const plain = {};
  for (const [key, rec] of map) plain[key] = rec;
  storage.set(WORD_PREFIX + surah, plain);
}, 220);

function loadSurah(surah) {
  let map = memory.get(surah);
  if (map) return map;
  const saved = storage.get(WORD_PREFIX + surah, {});
  map = new Map();
  if (saved && typeof saved === 'object') {
    for (const [key, rec] of Object.entries(saved)) {
      if (rec && rec.meaning) map.set(key, rec);
    }
  }
  memory.set(surah, map);
  return map;
}

const k = (ayah, word) => `${ayah}:${word}`;

export const wordCache = {
  get(surah, ayah, word) {
    return loadSurah(surah).get(k(ayah, word)) || null;
  },

  forAyah(surah, ayah) {
    const prefix = `${ayah}:`;
    const out = new Map();
    for (const [key, rec] of loadSurah(surah)) {
      if (key.startsWith(prefix)) out.set(rec.word, rec);
    }
    return out;
  },

  forSurah(surah) {
    return Array.from(loadSurah(surah).values());
  },

  count(surah) {
    return loadSurah(surah).size;
  },

  put(record) {
    const { surah, ayah, word, meaning } = record;
    if (!surah || !ayah || word == null || !meaning) return null;
    const map = loadSurah(surah);
    const rec = {
      surah,
      ayah: Number(ayah),
      word: Number(word),
      meaning: String(meaning).trim(),
      source: record.source || 'ai',
      model: record.model || '',
      created_at: record.created_at || new Date().toISOString(),
    };
    map.set(k(rec.ayah, rec.word), rec);
    persist(surah);
    return rec;
  },

  putMany(records) {
    const touched = new Set();
    const saved = [];
    for (const record of records) {
      const rec = wordCache.put(record);
      if (rec) { saved.push(rec); touched.add(rec.surah); }
    }
    for (const surah of touched) persist(surah);
    for (const surah of touched) emit('words:changed', { surah });
    return saved;
  },

  /** Replace a whole surah from the server snapshot (newest row wins). */
  hydrate(surah, rows) {
    if (!Array.isArray(rows) || !rows.length) return;
    const map = loadSurah(surah);
    const newest = new Map();
    for (const row of rows) {
      const rec = normaliseRow(row);
      if (!rec) continue;
      const prev = newest.get(k(rec.ayah, rec.word));
      if (!prev || new Date(rec.created_at) > new Date(prev.created_at)) {
        newest.set(k(rec.ayah, rec.word), rec);
      }
    }
    for (const [key, rec] of newest) map.set(key, rec);
    persist(surah);
    emit('words:changed', { surah });
  },

  clearSurah(surah) {
    memory.delete(surah);
    storage.remove(WORD_PREFIX + surah);
    emit('words:changed', { surah });
  },

  clearAll() {
    for (const surah of Array.from(memory.keys())) storage.remove(WORD_PREFIX + surah);
    memory.clear();
    emit('words:changed', {});
  },

  totalWords() {
    let total = 0;
    for (const map of memory.values()) total += map.size;
    return total;
  },
};

export function normaliseRow(row) {
  if (!row || typeof row !== 'object') return null;
  const surah = Number(row.surah ?? row.surah_no ?? row.sura);
  const ayah = Number(row.ayah ?? row.ayah_no ?? row.aya);
  const word = Number(row.word ?? row.word_index ?? row.idx);
  const meaning = row.meaning ?? row.translation ?? row.fa;
  if (!surah || !ayah || Number.isNaN(word) || !meaning) return null;
  return {
    surah,
    ayah,
    word,
    meaning: String(meaning).trim(),
    source: row.source || 'ai',
    model: row.model || '',
    created_at: row.created_at || new Date().toISOString(),
  };
}

/* ------------------------------------------------------------------ */
/* Pending (unconfirmed) proposals                                     */
/* ------------------------------------------------------------------ */

let pending = null;

function loadPending() {
  if (pending) return pending;
  const saved = storage.get(PENDING_KEY, []);
  pending = Array.isArray(saved) ? saved.filter((item) => item && item.meaning) : [];
  return pending;
}

const persistPending = () => {
  storage.set(PENDING_KEY, pending || []);
  emit('pending:changed', { count: pendingQueue.count() });
};

const itemKey = (surah, ayah, word) => `${surah}:${ayah}:${word}`;

export const pendingQueue = {
  list() {
    return [...loadPending()];
  },

  count() {
    return loadPending().length;
  },

  has(surah, ayah, word) {
    const key = itemKey(surah, ayah, word);
    return loadPending().some((item) => item.key === key);
  },

  get(key) {
    return loadPending().find((item) => item.key === key) || null;
  },

  /**
   * @param {{surah:number,ayah:number,word:number,ar:string,meaning:string,model?:string,fa?:string}} item
   */
  add(item) {
    const list = loadPending();
    const key = itemKey(item.surah, item.ayah, item.word);
    const record = {
      key,
      surah: Number(item.surah),
      ayah: Number(item.ayah),
      word: Number(item.word),
      ar: item.ar || '',
      meaning: String(item.meaning || '').trim(),
      model: item.model || '',
      fa: item.fa || '',
      created_at: new Date().toISOString(),
    };
    const index = list.findIndex((entry) => entry.key === key);
    if (index >= 0) list[index] = record;
    else list.push(record);
    persistPending();
    return record;
  },

  addMany(items) {
    let added = 0;
    for (const item of items) {
      if (!item || !item.meaning) continue;
      pendingQueue.add(item);
      added += 1;
    }
    return added;
  },

  update(key, patch) {
    const list = loadPending();
    const index = list.findIndex((entry) => entry.key === key);
    if (index < 0) return false;
    list[index] = { ...list[index], ...patch, key };
    persistPending();
    return true;
  },

  remove(keys) {
    const set = new Set(keys);
    pending = loadPending().filter((item) => !set.has(item.key));
    persistPending();
    return pending.length;
  },

  clear() {
    pending = [];
    persistPending();
  },

  /** Items grouped by ayah, ordered by surah → ayah → word. */
  grouped() {
    const groups = new Map();
    for (const item of pendingQueue.list()) {
      const key = `${item.surah}:${item.ayah}`;
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          surah: item.surah,
          ayah: item.ayah,
          fa: item.fa,
          items: [],
        });
      }
      groups.get(key).items.push(item);
    }
    const list = Array.from(groups.values());
    list.sort((a, b) => a.surah - b.surah || a.ayah - b.ayah);
    for (const group of list) group.items.sort((a, b) => a.word - b.word);
    return list;
  },
};
