
```js
import { sb } from '../supabase.js';
import { TABLES } from '../config.js';
import { state } from '../state.js';

let lastFetch = 0;
const TTL = 60_000;

export async function fetchAiModels({ force = false } = {}) {
  if (!force && Date.now() - lastFetch < TTL && state.get('aiModels').length) {
    return state.get('aiModels');
  }
  const { data, error } = await sb
    .from(TABLES.aiModels)
    .select('*')
    .order('is_free', { ascending: false })
    .order('label', { ascending: true });
  if (error) throw error;
  lastFetch = Date.now();
  state.set('aiModels', data || []);
  return data || [];
}

export function enabledModels() {
  return state.get('aiModels').filter((m) => m.enabled);
}

export function freeModels() {
  return enabledModels().filter((m) => m.is_free);
}

export function findModel(slug) {
  return state.get('aiModels').find((m) => m.slug === slug) || null;
}

export async function createAiModel(payload) {
  const { data, error } = await sb.from(TABLES.aiModels).insert(payload).select().single();
  if (error) throw error;
  lastFetch = 0;
  await fetchAiModels({ force: true });
  return data;
}

export async function updateAiModel(id, patch) {
  const { data, error } = await sb.from(TABLES.aiModels).update(patch).eq('id', id).select().single();
  if (error) throw error;
  lastFetch = 0;
  await fetchAiModels({ force: true });
  return data;
}

export async function deleteAiModel(id) {
  const { error } = await sb.from(TABLES.aiModels).delete().eq('id', id);
  if (error) throw error;
  lastFetch = 0;
  await fetchAiModels({ force: true });
}

export function invalidateAiModels() {
  lastFetch = 0;
}
