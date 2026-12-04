/* =========================================================================
   supabase.js — auth (magic link), ai_models registry, saved word meanings
   ========================================================================= */

import { CONFIG, SUPABASE_CDN } from './config.js';
import { getSettings } from './store.js';

let clientPromise = null;
let loadedWithKey = null;

export function credentials() {
  const settings = getSettings();
  const url = String(settings.sbUrl || CONFIG.supabaseUrl || '').replace(/\/+$/, '');
  const key = String(settings.sbKey || CONFIG.supabaseKey || '').trim();
  return { url, key };
}

export function hasCredentials() {
  const { url, key } = credentials();
  return Boolean(url && key);
}

export async function getClient() {
  if (!hasCredentials()) return null;
  const { url, key } = credentials();
  if (clientPromise && loadedWithKey === key) return clientPromise;

  loadedWithKey = key;
  clientPromise = (async () => {
    try {
      const module = await import(/* @vite-ignore */ SUPABASE_CDN);
      const createClient = module.createClient ?? module.default?.createClient;
      if (typeof createClient !== 'function') throw new Error('createClient missing');
      return createClient(url, key, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          flowType: 'pkce'
        }
      });
    } catch (error) {
      console.warn('[supabase] client unavailable', error);
      return null;
    }
  })();

  return clientPromise;
}

/* ---- auth ------------------------------------------------------------- */

export async function getSession() {
  const client = await getClient();
  if (!client) return null;
  try {
    const { data } = await client.auth.getSession();
    return data?.session ?? null;
  } catch {
    return null;
  }
}

export async function signInWithEmail(email) {
  const client = await getClient();
  if (!client) throw new Error('اتصال به Supabase تنظیم نشده است.');
  const redirectTo = window.location.origin + window.location.pathname;
  const { error } = await client.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: redirectTo, shouldCreateUser: true }
  });
  if (error) throw error;
  return true;
}

export async function signOut() {
  const client = await getClient();
  if (!client) return;
  await client.auth.signOut();
}

export function onAuthChange(callback) {
  let unsubscribe = () => {};
  getClient().then((client) => {
    if (!client) return;
    const { data } = client.auth.onAuthStateChange((event, session) => {
      callback(session, event);
    });
    unsubscribe = () => data?.subscription?.unsubscribe?.();
  }).catch(() => {});
  return () => unsubscribe();
}

/* ---- ai_models -------------------------------------------------------- */

export async function fetchModels() {
  const client = await getClient();
  if (!client) throw new Error('اتصال به Supabase تنظیم نشده است.');
  const { data, error } = await client
    .from(CONFIG.tableModels)
    .select('*')
    .order('is_active', { ascending: false })
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function upsertModels(rows) {
  if (!Array.isArray(rows) || !rows.length) return [];
  const client = await getClient();
  if (!client) throw new Error('اتصال به Supabase تنظیم نشده است.');
  const { data, error } = await client
    .from(CONFIG.tableModels)
    .upsert(rows, { onConflict: 'id' })
    .select();
  if (error) throw error;
  return data ?? [];
}

export async function updateModel(id, patch) {
  const client = await getClient();
  if (!client) throw new Error('اتصال به Supabase تنظیم نشده است.');
  const { data, error } = await client
    .from(CONFIG.tableModels)
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function deleteModel(id) {
  const client = await getClient();
  if (!client) throw new Error('اتصال به Supabase تنظیم نشده است.');
  const { error } = await client.from(CONFIG.tableModels).delete().eq('id', id);
  if (error) throw error;
  return true;
}

/* ---- saved word meanings --------------------------------------------- */

export async function fetchMeanings() {
  const client = await getClient();
  if (!client) throw new Error('اتصال به Supabase تنظیم نشده است.');
  const { data, error } = await client
    .from(CONFIG.tableMeanings)
    .select('*')
    .order('created_at', { ascending: false })
    .limit(500);
  if (error) throw error;
  return data ?? [];
}

export async function findMeaning(surah, ayah, wordIndex) {
  const client = await getClient();
  if (!client) return null;
  const { data, error } = await client
    .from(CONFIG.tableMeanings)
    .select('*')
    .eq('surah', surah)
    .eq('ayah', ayah)
    .eq('word_index', wordIndex)
    .maybeSingle();
  if (error && error.code !== 'PGRST116') {
    console.warn('[supabase] findMeaning', error);
  }
  return data ?? null;
}

export async function saveMeaning(row) {
  const client = await getClient();
  if (!client) throw new Error('برای ذخیره باید وارد شوید.');
  const payload = {
    ...row,
    updated_at: new Date().toISOString()
  };
  const { data, error } = await client
    .from(CONFIG.tableMeanings)
    .upsert(payload, { onConflict: 'user_id,surah,ayah,word_index' })
    .select()
    .maybeSingle();
  if (error) throw error;
  return data ?? null;
}

export async function deleteMeaning(id) {
  const client = await getClient();
  if (!client) throw new Error('اتصال به Supabase تنظیم نشده است.');
  const { error } = await client.from(CONFIG.tableMeanings).delete().eq('id', id);
  if (error) throw error;
  return true;
}
