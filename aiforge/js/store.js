/* AIFORGE — central store.
   Secrets (API keys + GitHub token) live only in localStorage on this device.
   The committable database (model registry, statuses, settings) is a plain
   JSON object built by publicDb() and pushed to GitHub.                     */

import { PROVIDERS, MODELS, DEFAULT_SETTINGS, getProvider, modelById, modelKey } from './providers.js';
import { uid, clamp, debounce, storageGet, storageSet, storageRemove } from './utils.js';

const STATE_KEY = 'aiforge.state.v1';
const SECRET_KEY = 'aiforge.secrets.v1';
const SEED_URL = './db.json';
const MAX_CONVOS = 40;
const MAX_MESSAGES = 240;
const MAX_RESULTS = 120;

const listeners = new Set();

function blankState() {
  return {
    version: 1,
    prefs: { ...DEFAULT_SETTINGS },
    keys: {},
    activeKeys: {},
    convos: [],
    activeId: null,
    db: {
      settings: {},
      providers: {},
      models: {},
      discovered: {},
      updatedAt: null,
      sha: null,
      pulledAt: null,
      remoteUrl: null,
      dirty: false
    },
    results: [],
    gh: {
      owner: 'vahidarmy',
      repo: 'aiforge',
      branch: 'master',
      path: 'db.json',
      token: '',
      lastSync: null,
      lastCommit: null,
      lastError: null
    },
    meta: { createdAt: new Date().toISOString(), seeded: false }
  };
}

export const state = blankState();

/* ------------------------------------------------------------------ events */
export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
export function emit(type, detail) {
  listeners.forEach((fn) => {
    try {
      fn(type, detail);
    } catch (err) {
      console.warn('[aiforge] listener failed', err);
    }
  });
}

/* -------------------------------------------------------------- persistence */
let saveQueued = false;
function persistNow() {
  saveQueued = false;
  const { token, ...gh } = state.gh;
  storageSet(STATE_KEY, {
    version: state.version,
    prefs: state.prefs,
    convos: state.convos,
    activeId: state.activeId,
    db: state.db,
    results: state.results,
    gh,
    meta: state.meta
  });
  storageSet(SECRET_KEY, { token: token || '', keys: state.keys, activeKeys: state.activeKeys });
  emit('persist');
}
export function persist() {
  if (saveQueued) return;
  saveQueued = true;
  setTimeout(persistNow, 60);
}

function hydrate(saved) {
  if (!saved || typeof saved !== 'object') return;
  state.prefs = { ...DEFAULT_SETTINGS, ...(saved.prefs || {}) };
  state.convos = Array.isArray(saved.convos) ? saved.convos : [];
  state.activeId = saved.activeId || (state.convos[0] ? state.convos[0].id : null);
  state.db = { ...blankState().db, ...(saved.db || {}) };
  state.results = Array.isArray(saved.results) ? saved.results : [];
  state.gh = { ...blankState().gh, ...(saved.gh || {}) };
  state.meta = { ...blankState().meta, ...(saved.meta || {}) };
  state.version = saved.version || 1;
  if (!state.db.discovered || typeof state.db.discovered !== 'object' || Array.isArray(state.db.discovered)) {
    state.db.discovered = {};
  }
}

export async function load() {
  const saved = storageGet(STATE_KEY, null);
  const secrets = storageGet(SECRET_KEY, null) || {};
  hydrate(saved);
  state.keys = secrets.keys && typeof secrets.keys === 'object' ? secrets.keys : {};
  state.activeKeys = secrets.activeKeys && typeof secrets.activeKeys === 'object' ? secrets.activeKeys : {};
  state.gh.token = secrets.token || '';

  if (!saved) {
    try {
      const res = await fetch(SEED_URL, { cache: 'no-store' });
      if (res.ok) {
        const seed = await res.json();
        applyDb(seed, { includeSettings: true, silent: true });
        state.meta.seeded = true;
        persistNow();
      }
    } catch (_) {
      /* offline or first run before db.json exists — defaults are fine */
    }
  }

  ensureActiveModel();
  return state;
}

/* --------------------------------------------------------------- preferences */
const LOCAL_PREFS = new Set(['lastModel']);

export function setPref(key, value) {
  state.prefs[key] = value;
  if (LOCAL_PREFS.has(key)) {
    persist();
    emit('prefs', key);
    return;
  }
  dbChanged();
  emit('prefs', key);
}
export function setPrefs(patch) {
  Object.assign(state.prefs, patch);
  persist();
  emit('prefs');
}

/* -------------------------------------------------------------------- models */
export function catalogModels() {
  const custom = customModelList();
  const base = custom.length ? [...MODELS.filter((m) => m.provider !== 'custom'), ...custom] : MODELS.slice();
  const seen = new Set(base.map((m) => m.provider + '::' + m.id));
  discoveredModels().forEach((m) => {
    const key = m.provider + '::' + m.id;
    if (seen.has(key)) return;
    seen.add(key);
    base.push(m);
  });
  return base;
}
export function allModels() {
  return catalogModels();
}
export function modelsForProvider(providerId) {
  return allModels().filter((m) => m.provider === providerId);
}
function discoveredModels() {
  const out = [];
  Object.entries(state.db.discovered || {}).forEach(([providerId, ids]) => {
    if (!Array.isArray(ids)) return;
    const provider = getProvider(providerId);
    if (!provider) return;
    ids.forEach((raw) => {
      const id = String(raw || '');
      if (!id) return;
      out.push({
        id,
        name: id,
        ctx: 0,
        reasoning: false,
        vision: false,
        tools: false,
        provider: providerId,
        providerName: provider.name,
        accent: provider.accent,
        discovered: true
      });
    });
  });
  return out;
}
export function discoveredIds(providerId) {
  const ids = state.db.discovered && state.db.discovered[providerId];
  return Array.isArray(ids) ? ids.slice() : [];
}
export function mergeFetchedModels(providerId, ids) {
  if (!providerId || !Array.isArray(ids)) return 0;
  if (!state.db.discovered || typeof state.db.discovered !== 'object') state.db.discovered = {};
  const known = new Set(
    catalogModels().filter((m) => m.provider === providerId).map((m) => m.id)
  );
  const list = discoveredIds(providerId);
  let added = 0;
  ids.forEach((raw) => {
    const id = String(raw || '').trim();
    if (!id || known.has(id)) return;
    known.add(id);
    list.push(id);
    added++;
  });
  if (!added) return 0;
  state.db.discovered[providerId] = list;
  dbChanged();
  return added;
}
export function customModelList() {
  const base = state.prefs.customBaseUrl || '';
  const names = String(state.prefs.customModels || '')
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const provider = getProvider('custom');
  return names.map((id) => ({
    id,
    name: id,
    ctx: 0,
    reasoning: true,
    vision: false,
    tools: true,
    provider: 'custom',
    providerName: provider ? provider.name : 'Custom',
    accent: provider ? provider.accent : '#a3e635',
    custom: true,
    baseUrl: base
  }));
}
export function modelActive(id, providerId) {
  const models = state.db.models || {};
  const rec = providerId ? models[modelKey(providerId, id)] || models[id] : models[id];
  return rec ? rec.active !== false : true;
}
export function providerActive(id) {
  const rec = state.db.providers && state.db.providers[id];
  return rec ? rec.enabled !== false : true;
}
export function activeModelCount() {
  return allModels().filter((m) => modelActive(m.id, m.provider)).length;
}
export function setModelActive(id, active, providerId) {
  const pid = providerId || modelIdProvider(id);
  const key = modelKey(pid, id);
  state.db.models[key] = { ...(state.db.models[key] || {}), provider: pid, active: !!active };
  dbChanged();
}
export function setProviderActive(id, active) {
  state.db.providers[id] = { ...(state.db.providers[id] || {}), enabled: !!active };
  dbChanged();
}
export function setModelsActive(providerId, ids, active) {
  ids.forEach((id) => {
    const key = modelKey(providerId, id);
    state.db.models[key] = { ...(state.db.models[key] || {}), provider: providerId, active: !!active };
  });
  dbChanged();
}
function modelIdProvider(id) {
  const m = modelById(id);
  if (m) return m.provider;
  if (customModelList().some((x) => x.id === id)) return 'custom';
  const hit = Object.entries(state.db.discovered || {}).find(
    ([, ids]) => Array.isArray(ids) && ids.includes(id)
  );
  return hit ? hit[0] : 'unknown';
}

/* --------------------------------------------------------------------- keys */
export function keysFor(providerId) {
  return Array.isArray(state.keys[providerId]) ? state.keys[providerId] : [];
}
export function addKey(providerId, key, label) {
  const value = String(key || '').trim();
  if (!value) throw new Error('Paste a key first.');
  const list = keysFor(providerId).slice();
  const name = String(label || '').trim() || 'Key ' + (list.length + 1);
  const item = { id: uid('k'), label: name, key: value, addedAt: Date.now(), lastTest: null };
  list.push(item);
  state.keys[providerId] = list;
  if (!state.activeKeys[providerId]) state.activeKeys[providerId] = item.id;
  persist();
  emit('keys', providerId);
  return item;
}
export function updateKey(providerId, id, patch) {
  state.keys[providerId] = keysFor(providerId).map((k) => (k.id === id ? { ...k, ...patch } : k));
  persist();
  emit('keys', providerId);
}
export function removeKey(providerId, id) {
  state.keys[providerId] = keysFor(providerId).filter((k) => k.id !== id);
  if (state.activeKeys[providerId] === id) {
    const next = state.keys[providerId][0];
    if (next) state.activeKeys[providerId] = next.id;
    else delete state.activeKeys[providerId];
  }
  persist();
  emit('keys', providerId);
}
export function allKeyPairs() {
  const out = [];
  PROVIDERS.forEach((p) => {
    keysFor(p.id).forEach((k) => out.push({ provider: p, key: k }));
  });
  return out;
}
export function keyCount() {
  return allKeyPairs().length;
}
export function activeKeyFor(providerId) {
  const list = keysFor(providerId);
  const wanted = state.activeKeys ? state.activeKeys[providerId] : null;
  return list.find((k) => k.id === wanted) || list[0] || null;
}
export function firstKey(providerId) {
  return activeKeyFor(providerId);
}
export function setActiveKey(providerId, keyId) {
  if (!keysFor(providerId).some((k) => k.id === keyId)) return false;
  state.activeKeys[providerId] = keyId;
  persist();
  emit('keys', providerId);
  return true;
}

/* ------------------------------------------------------------- conversations */
export function ensureActiveModel() {
  const lm = state.prefs.lastModel || DEFAULT_SETTINGS.lastModel;
  const m = modelById(lm.model, lm.provider);
  const exists = m || allModels().some((x) => x.id === lm.model && x.provider === lm.provider);
  const p = getProvider(lm.provider);
  if (!exists || !p || !modelActive(lm.model, lm.provider) || !providerActive(lm.provider)) {
    const fallback = allModels().find((x) => modelActive(x.id, x.provider) && providerActive(x.provider));
    if (fallback) {
      state.prefs.lastModel = { provider: fallback.provider, model: fallback.id };
    }
  }
  return state.prefs.lastModel;
}
export function setActiveModel(providerId, modelId) {
  state.prefs.lastModel = { provider: providerId, model: modelId };
  persist();
  emit('model', state.prefs.lastModel);
}
export function newConvo(seed) {
  const c = {
    id: uid('c'),
    title: 'New chat',
    messages: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
    ...seed
  };
  state.convos.unshift(c);
  state.activeId = c.id;
  trimConvos();
  persist();
  emit('convos');
  return c;
}
export function currentConvo() {
  return state.convos.find((c) => c.id === state.activeId) || null;
}
export function ensureConvo() {
  return currentConvo() || newConvo();
}
export function selectConvo(id) {
  state.activeId = id;
  persist();
  emit('convos');
}
export function saveConvo(convo) {
  if (!convo) return;
  convo.updatedAt = Date.now();
  if (convo.messages) convo.messages = convo.messages.slice(-MAX_MESSAGES);
  state.convos = [convo, ...state.convos.filter((c) => c.id !== convo.id)];
  trimConvos();
  persist();
  emit('convo-saved', convo);
}
export function deleteConvo(id) {
  state.convos = state.convos.filter((c) => c.id !== id);
  if (state.activeId === id) state.activeId = state.convos[0] ? state.convos[0].id : null;
  persist();
  emit('convos');
}
export function clearConvos() {
  state.convos = [];
  state.activeId = null;
  persist();
  emit('convos');
}
function trimConvos() {
  if (state.convos.length > MAX_CONVOS) state.convos = state.convos.slice(0, MAX_CONVOS);
}
export function convoTitle(convo) {
  const first = (convo.messages || []).find((m) => m.role === 'user');
  if (!first) return convo.title || 'New chat';
  return String(first.content || '').replace(/\s+/g, ' ').trim().slice(0, 48) || 'New chat';
}

/* ------------------------------------------------------------------- results */
export function addResults(items) {
  state.results = [...items, ...state.results].slice(0, MAX_RESULTS);
  persist();
  emit('results');
}
export function clearResults() {
  state.results = [];
  persist();
  emit('results');
}

/* ----------------------------------------------------------------- db + sync */
function dbChanged() {
  state.db.updatedAt = new Date().toISOString();
  state.db.dirty = true;
  persist();
  emit('db');
  emit('dirty');
}
export function markSynced(meta = {}) {
  state.db.dirty = false;
  state.db.updatedAt = meta.updatedAt || new Date().toISOString();
  if (meta.sha) state.db.sha = meta.sha;
  if (meta.commitUrl) {
    state.gh.lastCommit = {
      url: meta.commitUrl,
      sha: meta.commitSha || '',
      message: meta.message || '',
      at: Date.now()
    };
  }
  state.gh.lastSync = Date.now();
  state.gh.lastError = null;
  persist();
  emit('sync', meta);
}
export function markSyncError(message) {
  state.gh.lastError = message || 'Sync failed';
  persist();
  emit('sync-error', message);
}
export function setGithub(patch) {
  state.gh = { ...state.gh, ...patch };
  persist();
  emit('github');
}
export function ghConfigured() {
  return !!(state.gh.token && state.gh.owner && state.gh.repo && state.gh.path);
}
export function pendingCommits() {
  return state.db.dirty;
}

export function publicDb() {
  const models = {};
  allModels().forEach((m) => {
    models[modelKey(m.provider, m.id)] = { provider: m.provider, active: modelActive(m.id, m.provider) };
  });
  const providers = {};
  PROVIDERS.forEach((p) => {
    providers[p.id] = { enabled: providerActive(p.id), name: p.name };
  });
  const discovered = {};
  Object.entries(state.db.discovered || {}).forEach(([pid, ids]) => {
    if (Array.isArray(ids) && ids.length) discovered[pid] = ids.slice();
  });
  const prefs = state.prefs;
  const settings = {
    theme: prefs.theme,
    reasoning: !!prefs.reasoning,
    effort: prefs.effort,
    temperature: Number(prefs.temperature),
    maxTokens: Number(prefs.maxTokens),
    concurrency: Number(prefs.concurrency),
    timeout: Number(prefs.timeout),
    streaming: !!prefs.streaming,
    showReasoning: !!prefs.showReasoning,
    deepProbe: !!prefs.deepProbe,
    autoSync: !!prefs.autoSync,
    systemPrompt: prefs.systemPrompt,
    lastModel: prefs.lastModel
  };
  return {
    $schema: 'aiforge/db@1',
    version: 1,
    updatedAt: state.db.updatedAt || new Date().toISOString(),
    settings,
    providers,
    models,
    discovered
  };
}

export function applyDb(db, opts = {}) {
  if (!db || typeof db !== 'object') return false;
  if (db.models && typeof db.models === 'object') {
    const next = { ...state.db.models };
    Object.entries(db.models).forEach(([rawKey, rec]) => {
      if (!rec || typeof rec !== 'object') return;
      const namespaced = rawKey.includes('::');
      const provider = rec.provider || (namespaced ? rawKey.split('::')[0] : modelIdProvider(rawKey));
      const id = namespaced ? rawKey.slice(rawKey.indexOf('::') + 2) : rawKey;
      next[modelKey(provider, id)] = { provider, active: rec.active !== false };
      const catalogued = modelById(id, provider) ||
        (provider === 'custom' && customModelList().some((x) => x.id === id));
      if (!catalogued) {
        if (!state.db.discovered || typeof state.db.discovered !== 'object') state.db.discovered = {};
        const list = Array.isArray(state.db.discovered[provider]) ? state.db.discovered[provider].slice() : [];
        if (!list.includes(id)) list.push(id);
        state.db.discovered[provider] = list;
      }
    });
    state.db.models = next;
  }
  if (db.discovered && typeof db.discovered === 'object') {
    const next = { ...(state.db.discovered || {}) };
    Object.entries(db.discovered).forEach(([pid, ids]) => {
      if (!Array.isArray(ids)) return;
      const merged = Array.isArray(next[pid]) ? next[pid].slice() : [];
      ids.forEach((raw) => {
        const id = String(raw || '');
        if (id && !merged.includes(id)) merged.push(id);
      });
      if (merged.length) next[pid] = merged;
    });
    state.db.discovered = next;
  }
  if (db.providers && typeof db.providers === 'object') {
    const next = { ...state.db.providers };
    Object.entries(db.providers).forEach(([id, rec]) => {
      if (!rec || typeof rec !== 'object') return;
      next[id] = { ...(next[id] || {}), enabled: rec.enabled !== false };
    });
    state.db.providers = next;
  }
  if (opts.includeSettings && db.settings && typeof db.settings === 'object') {
    const s = db.settings;
    const pick = {};
    ['theme', 'reasoning', 'effort', 'temperature', 'maxTokens', 'concurrency', 'timeout',
      'streaming', 'showReasoning', 'deepProbe', 'autoSync', 'systemPrompt', 'lastModel'].forEach((k) => {
      if (s[k] !== undefined) pick[k] = s[k];
    });
    Object.assign(state.prefs, pick);
  }
  state.db.updatedAt = db.updatedAt || new Date().toISOString();
  state.db.pulledAt = Date.now();
  state.db.dirty = false;
  state.db.sha = opts.sha || state.db.sha;
  ensureActiveModel();
  persist();
  emit('db');
  emit('sync-pulled');
  return true;
}

export function dbStats() {
  const models = allModels();
  const active = models.filter((m) => modelActive(m.id, m.provider)).length;
  const providers = PROVIDERS.filter((p) => providerActive(p.id)).length;
  return { total: models.length, active, inactive: models.length - active, providers };
}

/* ------------------------------------------------------------------ data i/o */
export function exportBundle() {
  return {
    app: 'AIFORGE',
    kind: 'workspace',
    exportedAt: new Date().toISOString(),
    prefs: state.prefs,
    convos: state.convos,
    db: publicDb(),
    results: state.results.slice(0, 40)
  };
}
export function importBundle(obj) {
  if (!obj || typeof obj !== 'object') throw new Error('Unrecognised file.');
  if (obj.prefs && typeof obj.prefs === 'object') state.prefs = { ...DEFAULT_SETTINGS, ...state.prefs, ...obj.prefs };
  if (Array.isArray(obj.convos)) state.convos = obj.convos.slice(0, MAX_CONVOS);
  if (obj.db) applyDb(obj.db, { includeSettings: false });
  if (Array.isArray(obj.results)) state.results = obj.results.slice(0, MAX_RESULTS);
  state.activeId = state.convos[0] ? state.convos[0].id : state.activeId;
  persist();
  emit('imported');
}
export function resetAll() {
  storageRemove(STATE_KEY);
  storageRemove(SECRET_KEY);
}
export function storageSize() {
  try {
    return new Blob([localStorage.getItem(STATE_KEY) || '', localStorage.getItem(SECRET_KEY) || '']).size;
  } catch (_) {
    return 0;
  }
}

export { MAX_CONVOS, MAX_RESULTS };
