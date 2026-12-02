/**
 * openrouter.js — OpenRouter client, free-model discovery and fallback chain.
 *
 * The API key lives in localStorage only and is sent to openrouter.ai only.
 */
import { CONFIG } from './config.js';
import { store } from './store.js';

export class OpenRouterError extends Error {
  constructor(message, { status = 0, code = '', retryable = true, detail = null } = {}) {
    super(message);
    this.name = 'OpenRouterError';
    this.status = status;
    this.code = code;
    this.retryable = retryable;
    this.detail = detail;
  }
}

/* ------------------------------------------------------------------ */
/* Model catalogue                                                     */
/* ------------------------------------------------------------------ */

const ZERO = (value) => value === 0 || value === '0' || value === undefined || value === null;

const MANDATORY_HINT = /(?:^|[/:-])(r1|reasoner|reasoning|thinking|qwq|o1|o3|o4)(?:$|[/:-])/i;

export function normaliseApiModel(raw) {
  if (!raw || !raw.id) return null;
  const pricing = raw.pricing || {};
  const params = Array.isArray(raw.supported_parameters) ? raw.supported_parameters : [];
  const free =
    raw.id.endsWith(':free') ||
    (String(pricing.prompt) === '0' && String(pricing.completion) === '0');

  const reasoning = params.includes('reasoning') || params.includes('include_reasoning') ||
    /reason|thinking|r1|qwq/i.test(raw.id);

  const record = {
    id: String(raw.id),
    name: String(raw.name || raw.id),
    context: Number(raw.context_length || raw.top_provider?.context_length || 0),
    modality: String(raw.architecture?.modality || 'text->text'),
    promptPrice: String(pricing.prompt ?? ''),
    completionPrice: String(pricing.completion ?? ''),
    description: String(raw.description || '').replace(/\s+/g, ' ').slice(0, 220),
    reasoning,
    reasoningMandatory: reasoning && MANDATORY_HINT.test(raw.id),
    free,
    created: Number(raw.created || 0),
    status: 'active',
    firstSeen: new Date().toISOString(),
  };
  return record;
}

/** Fetch every `:free` / zero-priced text model from OpenRouter. */
export async function fetchFreeModels() {
  let res;
  try {
    res = await fetch(CONFIG.openrouter.models, { headers: { accept: 'application/json' } });
  } catch (err) {
    return { ok: false, error: 'دسترسی به OpenRouter برقرار نشد. اتصال اینترنت را بررسی کنید.' };
  }
  if (!res.ok) {
    return { ok: false, error: `OpenRouter پاسخ ${res.status} داد.` };
  }
  let json;
  try { json = await res.json(); } catch { return { ok: false, error: 'پاسخ OpenRouter قابل خواندن نبود.' }; }
  const list = Array.isArray(json?.data) ? json.data : [];
  const models = list
    .map(normaliseApiModel)
    .filter((model) => model && model.free && model.modality.includes('text'));

  if (!models.length) return { ok: false, error: 'هیچ مدل رایگانی پیدا نشد.' };
  return { ok: true, models };
}

/**
 * Merge the freshly fetched free models with what the user already has:
 * keeps manual order, flags vanished models as `missing`, never resurrects
 * models the user deleted (blocked tombstones).
 */
export function mergeCatalogue(fetched) {
  const previous = store.get('models') || [];
  const state = store.get('modelState') || {};
  const prevById = new Map(previous.map((model) => [model.id, model]));
  const seen = new Set();

  const merged = fetched.map((model) => {
    seen.add(model.id);
    const prev = prevById.get(model.id);
    return {
      ...model,
      firstSeen: prev?.firstSeen || model.firstSeen,
      status: state[model.id]?.blocked ? 'blocked' : 'active',
    };
  });

  let newlyAdded = 0;
  let resurrected = 0;
  for (const model of merged) {
    if (!prevById.has(model.id)) newlyAdded += 1;
    else if (prevById.get(model.id).status === 'missing') resurrected += 1;
  }

  for (const model of previous) {
    if (seen.has(model.id)) continue;
    if (state[model.id]?.blocked) continue;
    merged.push({ ...model, status: 'missing' });
  }

  // Preserve the user's explicit order, then append new ids (biggest context first).
  const ids = new Set(merged.map((model) => model.id));
  const order = (store.get('modelOrder') || []).filter((id) => ids.has(id));
  for (const model of [...merged].sort((a, b) => b.context - a.context)) {
    if (!order.includes(model.id)) order.push(model.id);
  }

  store.set({ models: merged, modelOrder: order, modelsFetchedAt: Date.now() });
  return { models: merged, newlyAdded, resurrected, total: merged.length };
}

/** Add a model by id when the user pastes one manually. */
export function addModelById(id, extra = {}) {
  const clean = String(id || '').trim();
  if (!clean) return { ok: false, error: 'شناسهٔ مدل خالی است.' };
  const models = store.get('models') || [];
  if (models.some((model) => model.id === clean)) {
    return { ok: false, error: 'این مدل از قبل در فهرست است.' };
  }
  const record = {
    id: clean,
    name: extra.name || clean,
    context: Number(extra.context || 0),
    modality: 'text->text',
    promptPrice: '0',
    completionPrice: '0',
    description: '',
    reasoning: /reason|thinking|r1|qwq/i.test(clean),
    reasoningMandatory: MANDATORY_HINT.test(clean),
    free: true,
    created: 0,
    status: 'active',
    firstSeen: new Date().toISOString(),
  };
  const order = [...(store.get('modelOrder') || [])];
  if (!order.includes(clean)) order.push(clean);
  store.set({ models: [record, ...models], modelOrder: order });
  return { ok: true, model: record };
}

export function removeModel(id) {
  const models = (store.get('models') || []).filter((model) => model.id !== id);
  const order = (store.get('modelOrder') || []).filter((modelId) => modelId !== id);
  const state = { ...store.get('modelState'), [id]: { ...store.modelState(id), enabled: false, blocked: true } };
  store.set({ models, modelOrder: order, modelState: state });
}

export function restoreModel(id) {
  const state = { ...store.get('modelState'), [id]: { ...store.modelState(id), blocked: false, enabled: true } };
  const models = (store.get('models') || []).map((model) =>
    model.id === id ? { ...model, status: 'active' } : model);
  store.set({ modelState: state, models });
}

export function setModelEnabled(id, enabled) {
  const state = { ...store.get('modelState'), [id]: { ...store.modelState(id), enabled } };
  store.set({ modelState: state });
}

export function moveModel(id, direction) {
  const order = [...(store.get('modelOrder') || [])];
  const index = order.indexOf(id);
  if (index < 0) return;
  const target = index + direction;
  if (target < 0 || target >= order.length) return;
  [order[index], order[target]] = [order[target], order[index]];
  store.set({ modelOrder: order });
}

/* ------------------------------------------------------------------ */
/* Chat completions                                                    */
/* ------------------------------------------------------------------ */

function reasoningConfigFor(model) {
  const mode = store.get('reasoningMode') || 'auto';
  const supports = Boolean(model?.reasoning);
  const mandatory = Boolean(model?.reasoningMandatory || store.modelState(model?.id || '').mandatory);
  if (mode === 'off') return null;
  if (!supports) return null;
  if (mode === 'auto') return mandatory ? { effort: 'medium' } : { effort: 'low' };
  return { effort: mode };
}

function normaliseContent(content) {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part === 'string' ? part : part?.text || ''))
      .filter(Boolean)
      .join('\n');
  }
  return '';
}

async function once({ modelId, model, messages, json, reasoning, signal }) {
  const body = {
    model: modelId,
    messages,
    temperature: 0.15,
    max_tokens: 2400,
    usage: { include: true },
  };
  if (json) body.response_format = { type: 'json_object' };
  if (reasoning) body.reasoning = reasoning;

  let res;
  try {
    res = await fetch(`${CONFIG.openrouter.base}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${store.get('apiKey')}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': CONFIG.openrouter.referer,
        'X-Title': CONFIG.openrouter.title,
      },
      body: JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') throw new OpenRouterError('لغو شد', { code: 'ABORTED', retryable: false });
    throw new OpenRouterError('اتصال به OpenRouter برقرار نشد.', { code: 'NETWORK' });
  }

  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = null; }

  if (!res.ok) {
    const message = data?.error?.message || data?.message || `HTTP ${res.status}`;
    throw new OpenRouterError(message, {
      status: res.status,
      code: data?.error?.code || '',
      retryable: res.status === 429 || res.status >= 500 || res.status === 408,
      detail: data,
    });
  }

  const choice = data?.choices?.[0];
  if (!choice) throw new OpenRouterError('پاسخ مدل خالی بود.', { status: 200, code: 'EMPTY' });

  return {
    text: normaliseContent(choice.message?.content),
    finish: choice.finish_reason || '',
    servedBy: data?.model || modelId,
    usage: data?.usage || null,
    model,
  };
}

/**
 * Run one chat request against a specific model, retrying the two common
 * compatibility refusals (unsupported `response_format` / `reasoning`).
 */
async function callModel({ model, messages, json, signal }) {
  const reasoning = reasoningConfigFor(model);
  try {
    return await once({ modelId: model.id, model, messages, json, reasoning, signal });
  } catch (err) {
    if (err.status === 400 && /response_format|json_schema|json mode/i.test(err.message) && json) {
      return once({ modelId: model.id, model, messages, json: false, reasoning, signal });
    }
    if (err.status === 400 && /reasoning/i.test(err.message) && reasoning) {
      return once({ modelId: model.id, model, messages, json, reasoning: null, signal });
    }
    throw err;
  }
}

/**
 * Try the enabled models in priority order. 429 / 5xx / bad payloads fall
 * through to the next model; auth errors stop immediately.
 */
export async function chatWithFallback({ messages, json = true, signal, onAttempt, maxModels = 4 }) {
  if (!store.get('apiKey')) {
    return { ok: false, error: 'کلید API اوپن‌روتر ثبت نشده است.', code: 'NO_KEY', attempts: [] };
  }
  const enabled = store.enabledModels();
  if (!enabled.length) {
    return { ok: false, error: 'هیچ مدل فعالی وجود ندارد. در مدیریت هوش مصنوعی مدلی را فعال کنید.', code: 'NO_MODEL', attempts: [] };
  }

  const candidates = enabled.slice(0, Math.max(1, maxModels));
  const attempts = [];

  for (const model of candidates) {
    if (signal?.aborted) return { ok: false, aborted: true, error: 'لغو شد', attempts };
    onAttempt?.({ model });
    try {
      const result = await callModel({ model, messages, json, signal });
      if (result.servedBy) store.set({ lastModelUsed: result.servedBy }, { silent: true });
      return { ok: true, ...result, attempts };
    } catch (err) {
      attempts.push({ model: model.id, error: err.message, status: err.status || 0, code: err.code || '' });
      if (err.code === 'ABORTED') return { ok: false, aborted: true, error: 'لغو شد', attempts };
      if (err.status === 401 || err.status === 403) {
        return {
          ok: false,
          error: 'کلید API پذیرفته نشد. کلید را در تنظیمات بررسی کنید.',
          code: 'AUTH',
          attempts,
        };
      }
      if (!store.get('autoFallback')) break;
    }
  }

  const last = attempts[attempts.length - 1];
  return {
    ok: false,
    error: last ? `همهٔ مدل‌ها ناموفق بودند. آخرین خطا: ${last.error}` : 'درخواست ناموفق بود.',
    attempts,
  };
}

/** Short human summary of the last attempt chain (for toasts). */
export function describeAttempts(attempts) {
  return (attempts || []).map((a) => `${a.model} → ${a.error}`).join(' • ');
}

/** Test a single model with a tiny prompt. */
export async function testModel(id, signal) {
  const model = (store.get('models') || []).find((m) => m.id === id) || {
    id,
    name: id,
    reasoning: false,
    reasoningMandatory: false,
  };
  const started = performance.now();
  try {
    const result = await callModel({
      model,
      messages: [{ role: 'user', content: 'پاسخ را فقط در یک واژه بده: سلام' }],
      json: false,
      signal,
    });
    return {
      ok: true,
      ms: Math.round(performance.now() - started),
      text: (result.text || '').slice(0, 120),
      servedBy: result.servedBy,
    };
  } catch (err) {
    return { ok: false, error: err.message, status: err.status || 0 };
  }
}
