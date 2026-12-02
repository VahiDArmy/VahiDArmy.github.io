/**
 * supabase.js — minimal PostgREST client (no SDK, plain fetch).
 *
 * Tables:
 *   qrn_fb_word_history — append-only word meanings (source of truth)
 *   ai_models           — shared catalogue of free OpenRouter models
 *
 * The publishable key is used as both `apikey` and bearer token; RLS policies
 * (see tools/schema.sql) allow anonymous read + insert only.
 */
import { CONFIG, SCHEMA_HINT } from './config.js';
import { store } from './store.js';

export function credentials() {
  const url = (store.get('supabaseUrl') || CONFIG.supabase.url).replace(/\/+$/, '');
  const key = store.get('supabaseKey') || CONFIG.supabase.key;
  return { url, key, configured: Boolean(url && key) };
}

function baseHeaders(extra = {}) {
  const { key } = credentials();
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    ...extra,
  };
}

async function rest(path, options = {}) {
  const { method = 'GET', body, prefer, signal, extraHeaders } = options;
  const { url, key } = credentials();
  if (!url || !key) {
    return { ok: false, status: 0, error: 'تنظیمات Supabase ناقص است.', code: 'CONFIG' };
  }

  let res;
  try {
    res = await fetch(`${url}/rest/v1/${path}`, {
      method,
      headers: baseHeaders({ ...(prefer ? { Prefer: prefer } : {}), ...(extraHeaders || {}) }),
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') return { ok: false, aborted: true, error: 'لغو شد' };
    return { ok: false, status: 0, error: 'اتصال به Supabase برقرار نشد.', code: 'NETWORK', raw: err };
  }

  const text = await res.text();
  let data = null;
  if (text) {
    try { data = JSON.parse(text); } catch { data = text; }
  }

  if (!res.ok) {
    const code = typeof data === 'object' ? data?.code : undefined;
    let message = (typeof data === 'object' && (data?.message || data?.hint || data?.details)) || `HTTP ${res.status}`;
    if (code === 'PGRST205' || code === '42P01' || res.status === 404) message = SCHEMA_HINT;
    else if (res.status === 401 || res.status === 403) {
      message = 'دسترسی Supabase رد شد. کلید publishable و سیاست‌های RLS را بررسی کنید.';
    } else if (code === '42501') {
      message = 'اجازهٔ نوشتن وجود ندارد؛ سیاست insert در tools/schema.sql را اجرا کنید.';
    }
    return { ok: false, status: res.status, code, error: message, data };
  }

  return { ok: true, status: res.status, data };
}

/* ------------------------------------------------------------------ */
/* Word meanings                                                      */
/* ------------------------------------------------------------------ */

const WORD_COLUMNS = 'surah,ayah,word,meaning,source,model,created_at';

/** Fetch every stored meaning for a surah (paginated, 1000 rows/page). */
export async function fetchSurahWords(surah, { signal } = {}) {
  const rows = [];
  const pageSize = 1000;
  for (let offset = 0; offset < 40000; offset += pageSize) {
    const query = `select=${WORD_COLUMNS}&surah=eq.${encodeURIComponent(surah)}` +
      `&order=created_at.asc&limit=${pageSize}&offset=${offset}`;
    const res = await rest(`${CONFIG.tables.wordHistory}?${query}`, { signal });
    if (!res.ok) return { ok: false, error: res.error, code: res.code, rows };
    const page = Array.isArray(res.data) ? res.data : [];
    rows.push(...page);
    if (page.length < pageSize) break;
  }
  return { ok: true, rows };
}

/** Newest-first history for a single word. */
export async function fetchWordHistory(surah, ayah, word, limit = 12) {
  const query = `select=${WORD_COLUMNS}&surah=eq.${surah}&ayah=eq.${ayah}&word=eq.${word}` +
    `&order=created_at.desc&limit=${limit}`;
  const res = await rest(`${CONFIG.tables.wordHistory}?${query}`);
  if (!res.ok) return { ok: false, error: res.error, rows: [] };
  return { ok: true, rows: Array.isArray(res.data) ? res.data : [] };
}

/**
 * Append confirmed meanings. Insert-only by design: the newest row per
 * (surah, ayah, word) wins, which keeps redo + history without UPDATE rights.
 * @param {Array<{surah:number,ayah:number,word:number,meaning:string,source?:string,model?:string}>} rows
 */
export async function saveWordRows(rows, { signal } = {}) {
  const clean = (rows || [])
    .filter((row) => row && row.surah && row.ayah && Number.isInteger(Number(row.word)) && row.meaning)
    .map((row) => ({
      surah: Number(row.surah),
      ayah: Number(row.ayah),
      word: Number(row.word),
      meaning: String(row.meaning).trim(),
      source: row.source === 'manual' ? 'manual' : 'ai',
      model: row.model || null,
    }));
  if (!clean.length) return { ok: true, inserted: 0 };

  let inserted = 0;
  const chunkSize = 400;
  for (let i = 0; i < clean.length; i += chunkSize) {
    const chunk = clean.slice(i, i + chunkSize);
    const res = await rest(CONFIG.tables.wordHistory, {
      method: 'POST',
      body: chunk,
      prefer: 'return=minimal',
      signal,
    });
    if (!res.ok) {
      return { ok: false, error: res.error, code: res.code, inserted, failedChunk: chunk };
    }
    inserted += chunk.length;
  }
  return { ok: true, inserted };
}

/** Quick connectivity/schema probe used by the settings panel. */
export async function checkConnection() {
  const query = `select=surah&limit=1`;
  const res = await rest(`${CONFIG.tables.wordHistory}?${query}`);
  if (res.ok) {
    return { ok: true, message: 'اتصال به Supabase برقرار است و جدول‌ها در دسترس‌اند.' };
  }
  return { ok: false, message: res.error || 'اتصال ناموفق بود.', status: res.status };
}

/* ------------------------------------------------------------------ */
/* AI model catalogue (shared, un-prefixed table)                      */
/* ------------------------------------------------------------------ */

export async function fetchModelCatalogue() {
  const query = 'select=*&order=id.asc&limit=2000';
  const res = await rest(`${CONFIG.tables.aiModels}?${query}`);
  if (!res.ok) return { ok: false, error: res.error, rows: [] };
  return { ok: true, rows: Array.isArray(res.data) ? res.data : [] };
}

export async function pushModels(models) {
  const rows = (models || []).map((model) => ({
    id: model.id,
    name: model.name || model.id,
    context_length: model.context || null,
    modality: model.modality || null,
    prompt_price: model.promptPrice || null,
    completion_price: model.completionPrice || null,
    is_free: true,
    supports_reasoning: Boolean(model.reasoning),
    reasoning_mandatory: Boolean(model.reasoningMandatory),
    last_seen_at: new Date().toISOString(),
  }));
  if (!rows.length) return { ok: true, inserted: 0 };

  let inserted = 0;
  for (let i = 0; i < rows.length; i += 200) {
    const chunk = rows.slice(i, i + 200);
    const res = await rest(CONFIG.tables.aiModels, {
      method: 'POST',
      body: chunk,
      prefer: 'return=minimal,resolution=ignore-duplicates',
    });
    if (!res.ok) return { ok: false, error: res.error, inserted };
    inserted += chunk.length;
  }
  return { ok: true, inserted };
}
