/**
 * store.js — persisted application settings.
 *
 * Everything user-specific lives here (API key, model choices, reading
 * preferences, bookmarks, last read position). The API key never leaves the
 * browser except in requests to openrouter.ai.
 */
import { storage } from './utils.js';

const KEY = 'qrn:settings:v1';

export const DEFAULT_SETTINGS = {
  theme: 'dark',
  scale: 1,
  showTranslation: false,
  showGloss: true,
  apiKey: '',
  reasoningMode: 'auto', // off | auto | low | medium | high
  autoFallback: true,
  /** Normalised free OpenRouter model records. */
  models: [],
  /** id -> { enabled, blocked, mandatory } */
  modelState: {},
  /** Explicit priority order (ids). */
  modelOrder: [],
  modelsFetchedAt: 0,
  supabaseUrl: '',
  supabaseKey: '',
  lastRead: { surah: 1, ayah: 1 },
  bookmarks: [],
  lastModelUsed: '',
};

class SettingsStore extends EventTarget {
  constructor() {
    super();
    this.data = { ...DEFAULT_SETTINGS };
    this.writeTimer = null;
    this.skipFlush = false;
    // Settings can be large (the model catalogue lives here) and some callers
    // run while the reader scrolls, so persisting is deferred and coalesced.
    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', () => this.flush());
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') this.flush();
      });
    }
  }

  flush() {
    if (this.writeTimer) {
      clearTimeout(this.writeTimer);
      this.writeTimer = null;
    }
    if (this.skipFlush) return;
    storage.set(KEY, this.data);
  }

  /** Drop everything saved in this browser and forget the deferred write. */
  reset() {
    if (this.writeTimer) {
      clearTimeout(this.writeTimer);
      this.writeTimer = null;
    }
    this.skipFlush = true;
    storage.remove(KEY);
    this.data = { ...DEFAULT_SETTINGS };
    this.apply();
  }

  persistSoon() {
    if (this.writeTimer) clearTimeout(this.writeTimer);
    this.writeTimer = setTimeout(() => {
      this.writeTimer = null;
      storage.set(KEY, this.data);
    }, 250);
  }

  init() {
    const saved = storage.get(KEY, {});
    if (saved && typeof saved === 'object') {
      for (const [key, value] of Object.entries(saved)) {
        if (value === undefined) continue;
        this.data[key] = value;
      }
    }
    this.apply();
    return this.data;
  }

  get(key) {
    return key === undefined ? this.data : this.data[key];
  }

  set(patch, { silent = false } = {}) {
    let changed = false;
    for (const [key, value] of Object.entries(patch || {})) {
      if (JSON.stringify(this.data[key]) !== JSON.stringify(value)) {
        this.data[key] = value;
        changed = true;
      }
    }
    if (!changed) return this.data;
    this.persistSoon();
    this.apply();
    if (!silent) this.dispatchEvent(new CustomEvent('change', { detail: { patch } }));
    return this.data;
  }

  apply() {
    const root = document.documentElement;
    root.dataset.theme = this.data.theme === 'light' ? 'light' : 'dark';
    root.style.setProperty('--scale', String(this.data.scale || 1));
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', this.data.theme === 'light' ? '#f5f1e8' : '#0a0e13');
  }

  /* ---------------- models ---------------- */

  modelState(id) {
    return this.data.modelState[id] || {};
  }

  isModelEnabled(id) {
    const state = this.modelState(id);
    return state.enabled !== false && !state.blocked;
  }

  patchModel(id, patch) {
    const next = { ...this.data.modelState, [id]: { ...this.modelState(id), ...patch } };
    // "delete" means: block forever, even if the API reports it again.
    if (patch.blocked) next[id].enabled = false;
    this.set({ modelState: next });
  }

  /** Enabled models in the user's priority order. */
  enabledModels() {
    const byId = new Map(this.data.models.map((m) => [m.id, m]));
    const ordered = [];
    for (const id of this.data.modelOrder) {
      const model = byId.get(id);
      if (model && this.isModelEnabled(id)) ordered.push(model);
      byId.delete(id);
    }
    for (const model of byId.values()) {
      if (this.isModelEnabled(model.id)) ordered.push(model);
    }
    return ordered;
  }

  primaryModel() {
    return this.enabledModels()[0] || null;
  }

  reorderModels(ids) {
    this.set({ modelOrder: ids });
  }

  toggleBookmark(surah, ayah) {
    const list = [...this.data.bookmarks];
    const index = list.findIndex((b) => b.surah === surah && b.ayah === ayah);
    if (index >= 0) list.splice(index, 1);
    else list.unshift({ surah, ayah, at: new Date().toISOString() });
    this.set({ bookmarks: list });
    return index < 0;
  }

  isBookmarked(surah, ayah) {
    return this.data.bookmarks.some((b) => b.surah === surah && b.ayah === ayah);
  }

  setLastRead(surah, ayah) {
    const prev = this.data.lastRead;
    if (prev && prev.surah === surah && prev.ayah === ayah) return;
    this.set({ lastRead: { surah, ayah } }, { silent: true });
  }
}

export const store = new SettingsStore();
