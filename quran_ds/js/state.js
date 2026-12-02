
```js
import { DEFAULT_SETTINGS } from './config.js';

class Store {
  constructor(initial) {
    this._state = initial;
    this._listeners = new Map();
  }

  get(key) {
    return this._state[key];
  }

  set(key, value) {
    const prev = this._state[key];
    if (Object.is(prev, value)) return;
    this._state[key] = value;
    this._emit(key, value, prev);
  }

  update(key, fn) {
    this.set(key, fn(this._state[key]));
  }

  patch(key, partial) {
    const prev = this._state[key];
    this.set(key, { ...prev, ...partial });
  }

  on(key, handler) {
    if (!this._listeners.has(key)) this._listeners.set(key, new Set());
    const set = this._listeners.get(key);
    set.add(handler);
    return () => set.delete(handler);
  }

  _emit(key, value, prev) {
    const set = this._listeners.get(key);
    if (set) for (const fn of set) {
      try { fn(value, prev); } catch (e) { console.error(e); }
    }
    const all = this._listeners.get('*');
    if (all) for (const fn of all) {
      try { fn(key, value, prev); } catch (e) { console.error(e); }
    }
  }
}

export const state = new Store({
  route: { name: 'home', params: {} },
  manifest: null,
  currentSurah: null,
  currentSurahNumber: null,
  settings: { ...DEFAULT_SETTINGS },
  savedWords: new Map(),
  savedWordHistory: new Map(),
  bookmarks: new Map(),
  notes: new Map(),
  readingState: null,
  aiModels: [],
  user: null,
  openrouterKey: null,
  busyWords: new Set(),
  askResult: null,
  askBusy: false,
  ready: false,
});

export const keyOf = (surah, ayah, wordIndex) => `${surah}:${ayah}:${wordIndex}`;
export const ayahKey = (surah, ayah) => `${surah}:${ayah}`;
export const surahKey = (surah) => String(surah);
