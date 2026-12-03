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
 *
 * Performance notes (this file used to freeze phones):
 *  - meanings are indexed per ayah, so painting one ayah never scans the whole
 *    surah;
 *  - pending keys live in a Set, so `has()` is O(1) instead of scanning
 *    thousands of proposals for every word on screen;
 *  - bulk additions persist and notify once, not once per word.
 */
import { storage, emit, debounce } from './utils.js';

const WORD_PREFIX = 'qrn:words:';
const PENDING_KEY = 'qrn:pending:v1';

/** surah -> { all: Map("ayah:word" -> rec), ayahs: Map(ayah -> Map(word -> rec)) } */
const memory = new Map();

const persist = debounce((surah) => {
  const entry = memory.get(surah);
  if (!entry) return;
  const plain = {};
  for (const [key, rec] of entry.all) plain[key] = rec;
  storage.set(WORD_PREFIX + surah, plain);
}, 220);

function remember(entry, ayah, word, rec) {
  entry.all.set(`${ayah}:${word}`, rec);
  let words = entry.ayahs.get(ayah);
  if (!words) {
    words = new Map();
    entry.ayahs.set(ayah, words);
  }
  words.set(word, rec);
}

function loadSurah(surah) {
  let entry = memory.get(surah);
  if (entry) return entry;

  entry = { all: new Map(), ayahs: new Map() };
  const saved = storage.get(WORD_PREFIX + surah, {});
  if (saved && typeof saved === 'object') {
    for (const [key, rec] of Object.entries(saved)) {
      if (!rec || !rec.meaning) continue;
      const ayah = Number(rec.ayah ?? key.split(':')[0]);
      const word = Number(rec.word ?? key.split(':')[1]);
      if (!Number.isFinite(ayah) || !Number.isFinite(word)) continue;
      remember(entry, ayah, word, { ...rec, ayah, word });
    }
  }
  memory.set(surah, entry);
  return entry;
}

const k = (ayah, word) => `${Number(ayah)}:${Number(word)}`;

/** Ayah numbers that have at least one meaning, for a whole surah. */
function ayahsOf(entry) {
  return Array.from(entry.ayahs.keys());
}

export const wordCache = {
  get(surah, ayah, word) {
    const words = loadSurah(surah).ayahs.get(Number(ayah));
    return words?.get(Number(word)) || null;
  },

  /** Shallow copy of one ayah's meanings: Map(word -> record). */
  forAyah(surah, ayah) {
    const words = loadSurah(surah).ayahs.get(Number(ayah));
    return words ? new Map(words) : new Map();
  },

  forSurah(surah) {
    return Array.from(loadSurah(surah).all.values());
  },

  count(surah) {
    return loadSurah(surah).all.size;
  },

  put(record) {
    const { surah, ayah, word, meaning } = record;
    if (!surah || !ayah || word == null || !meaning) return null;
    const entry = loadSurah(surah);
    const rec = {
      surah: Number(surah),
      ayah: Number(ayah),
      word: Number(word),
      meaning: String(meaning).trim(),
      source: record.source || 'ai',
      model: record.model || '',
      created_at: record.created_at || new Date().toISOString(),
    };
    remember(entry, rec.ayah, rec.word, rec);
    persist(surah);
    return rec;
  },

  putMany(records, { notify = true } = {}) {
    const touched = new Set();
    const saved = [];
    const ayahs = [];
    for (const record of records) {
      const rec = wordCache.put(record);
      if (rec) {
        saved.push(rec);
        touched.add(rec.surah);
        ayahs.push({ surah: rec.surah, ayah: rec.ayah });
      }
    }
    for (const surah of touched) persist(surah);
    if (notify) for (const surah of touched) {
      emit('words:changed', { surah, ayahs: ayahs.filter((item) => item.surah === surah) });
    }
    return saved;
  },

  /** Replace a whole surah from the server snapshot (newest row wins). */
  hydrate(surah, rows) {
    if (!Array.isArray(rows) || !rows.length) return;
    const entry = loadSurah(surah);
    const newest = new Map();
    for (const row of rows) {
      const rec = normaliseRow(row);
      if (!rec) continue;
      const key = k(rec.ayah, rec.word);
      const prev = newest.get(key);
      if (!prev || new Date(rec.created_at) > new Date(prev.created_at)) {
        newest.set(key, rec);
      }
    }
    for (const rec of newest.values()) remember(entry, rec.ayah, rec.word, rec);
    persist(surah);
    const ayahs = Array.from(new Set(Array.from(newest.values()).map((rec) => rec.ayah)))
      .map((ayah) => ({ surah: Number(surah), ayah }));
    emit('words:changed', { surah: Number(surah), ayahs });
  },

  clearSurah(surah) {
    memory.delete(surah);
    storage.remove(WORD_PREFIX + surah);
    emit('words:changed', { surah: Number(surah) });
  },

  clearAll() {
    for (const surah of Array.from(memory.keys())) storage.remove(WORD_PREFIX + surah);
    memory.clear();
    emit('words:changed', {});
  },

  totalWords() {
    let total = 0;
    for (const entry of memory.values()) total += entry.all.size;
    return total;
  },

  /** Ayah numbers that already have a stored meaning, for one surah. */
  ayahsWithMeanings(surah) {
    return ayahsOf(loadSurah(surah));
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
let pendingKeys = null;
let pendingByKey = null;
let writeTimer = null;

function indexPending() {
  pendingKeys = new Set(pending.map((item) => item.key));
  pendingByKey = new Map(pending.map((item) => [item.key, item]));
}

function loadPending() {
  if (pending) return pending;
  const saved = storage.get(PENDING_KEY, []);
  pending = Array.isArray(saved) ? saved.filter((item) => item && item.meaning) : [];
  indexPending();
  return pending;
}

function writePending() {
  if (writeTimer) {
    clearTimeout(writeTimer);
    writeTimer = null;
  }
  if (!pending) return;
  storage.set(PENDING_KEY, pending);
}

/**
 * Persist on a short delay. A bulk AI run adds hundreds of proposals in a row;
 * writing the whole list (and re-serialising it) for every one of them is what
 * used to lock the main thread.
 */
function schedulePendingWrite() {
  if (writeTimer) clearTimeout(writeTimer);
  writeTimer = setTimeout(writePending, 200);
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', writePending);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') writePending();
  });
}

function notifyPending(ayahs = []) {
  emit('pending:changed', { count: pending ? pending.length : 0, ayahs });
}

const itemKey = (surah, ayah, word) => `${Number(surah)}:${Number(ayah)}:${Number(word)}`;

export const pendingQueue = {
  list() {
    return [...loadPending()];
  },

  count() {
    return loadPending().length;
  },

  has(surah, ayah, word) {
    loadPending();
    return pendingKeys.has(itemKey(surah, ayah, word));
  },

  get(key) {
    loadPending();
    return pendingByKey.get(key) || null;
  },

  /**
   * @param {{surah:number,ayah:number,word:number,ar:string,meaning:string,model?:string,fa?:string}} item
   * @param {{notify?: boolean}} options
   */
  add(item, { notify = true } = {}) {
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
    pendingKeys.add(key);
    pendingByKey.set(key, record);
    schedulePendingWrite();
    if (notify) notifyPending([{ surah: record.surah, ayah: record.ayah }]);
    return record;
  },

  addMany(items) {
    const added = [];
    for (const item of items || []) {
      if (!item || !item.meaning) continue;
      added.push(pendingQueue.add(item, { notify: false }));
    }
    if (!added.length) return 0;
    schedulePendingWrite();
    const ayahs = [];
    const seen = new Set();
    for (const record of added) {
      const id = `${record.surah}:${record.ayah}`;
      if (seen.has(id)) continue;
      seen.add(id);
      ayahs.push({ surah: record.surah, ayah: record.ayah });
    }
    notifyPending(ayahs);
    return added.length;
  },

  update(key, patch) {
    const list = loadPending();
    const index = list.findIndex((entry) => entry.key === key);
    if (index < 0) return false;
    const next = { ...list[index], ...patch, key };
    list[index] = next;
    pendingByKey.set(key, next);
    schedulePendingWrite();
    notifyPending([{ surah: next.surah, ayah: next.ayah }]);
    return true;
  },

  remove(keys) {
    const set = new Set(keys);
    loadPending();
    const removed = pending.filter((item) => set.has(item.key));
    pending = pending.filter((item) => !set.has(item.key));
    indexPending();
    schedulePendingWrite();
    notifyPending(removed.map((item) => ({ surah: item.surah, ayah: item.ayah })));
    return pending.length;
  },

  clear() {
    loadPending();
    pending = [];
    indexPending();
    schedulePendingWrite();
    notifyPending();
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
