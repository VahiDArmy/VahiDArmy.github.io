
```js
import { OPENROUTER_BASE, OPENROUTER_AUTO, OPENROUTER_REFERER } from '../config.js';
import { state } from '../state.js';
import { withTimeout } from '../utils/async.js';
import { sb, ensureSession } from '../supabase.js';
import { TABLES } from '../config.js';

export class OpenRouterError extends Error {
  constructor(message, { status = null, code = null, raw = null } = {}) {
    super(message);
    this.name = 'OpenRouterError';
    this.status = status;
    this.code = code;
    this.raw = raw;
    this.fatal = status === 401 || status === 403;
  }
}

function apiKey() {
  return state.get('openrouterKey');
}

export function hasKey() {
  return Boolean(apiKey());
}

export function modelToSend(selected) {
  if (!selected || selected === OPENROUTER_AUTO) return OPENROUTER_AUTO;
  return selected;
}

async function logCall(entry) {
  try {
    await ensureSession();
    const userId = state.get('user');
    await sb.from(TABLES.aiLog).insert({
      user_id: userId || null,
      kind: entry.kind || 'word',
      context: entry.context || null,
      model_requested: entry.modelRequested || null,
      model_used: entry.modelUsed || null,
      status: entry.status || null,
      error: entry.error || null,
      latency_ms: entry.latencyMs || null,
    });
  } catch (err) {
    console.warn('ai log failed', err);
  }
}

export async function complete({
  messages,
  model = OPENROUTER_AUTO,
  temperature = 0.2,
  maxTokens = 500,
  timeoutMs = 45000,
  kind = 'word',
  context = null,
  responseFormat = null,
}) {
  const key = apiKey();
  if (!key) {
    const err = new OpenRouterError('کلید OpenRouter تنظیم نشده است', { code: 'NO_KEY' });
    err.fatal = true;
    throw err;
  }

  const body = {
    model: modelToSend(model),
    messages,
    temperature,
    max_tokens: maxTokens,
  };
  if (responseFormat) body.response_format = responseFormat;

  const headers = {
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    'HTTP-Referer': OPENROUTER_REFERER,
    'X-Title': 'Quran Personal Reader',
  };

  const started = Date.now();
  let res;
  try {
    res = await withTimeout(
      fetch(`${OPENROUTER_BASE}/chat/completions`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      }),
      timeoutMs,
      'openrouter-timeout'
    );
  } catch (err) {
    const latencyMs = Date.now() - started;
    if (err.code === 'TIMEOUT') {
      await logCall({ kind, context, modelRequested: model, status: 'error', error: 'timeout', latencyMs });
      throw new OpenRouterError('پاسخ‌دهی هوش مصنوعی بیش از حد طول کشید', { code: 'TIMEOUT' });
    }
    await logCall({ kind, context, modelRequested: model, status: 'error', error: String(err), latencyMs });
    throw new OpenRouterError('اتصال به سرویس هوش مصنوعی ناموفق بود', { code: 'NETWORK' });
  }

  if (!res.ok) {
    let raw = null;
    try { raw = await res.json(); } catch {}
    const msg = raw?.error?.message || `خطای سرویس (${res.status})`;
    const latencyMs = Date.now() - started;
    await logCall({
      kind, context, modelRequested: model, status: 'error',
      error: `${res.status}: ${msg}`, latencyMs,
    });
    const mapped = mapError(res.status, msg);
    throw new OpenRouterError(mapped, { status: res.status, raw });
  }

  const json = await res.json();
  const latencyMs = Date.now() - started;
  const content = json?.choices?.[0]?.message?.content ?? '';
  const modelUsed = json?.model || null;

  await logCall({
    kind, context, modelRequested: model, modelUsed,
    status: 'ok', latencyMs,
  });

  return {
    content: typeof content === 'string' ? content : stringifyContent(content),
    modelUsed,
    usage: json?.usage || null,
    latencyMs,
    raw: json,
  };
}

function stringifyContent(content) {
  if (Array.isArray(content)) {
    return content.map((p) => (typeof p === 'string' ? p : p?.text || '')).join('');
  }
  return String(content ?? '');
}

function mapError(status, msg) {
  switch (status) {
    case 401:
    case 403:
      return 'کلید OpenRouter معتبر نیست';
    case 402:
      return 'اعتبار حساب OpenRouter کافی نیست';
    case 404:
      return 'مدل انتخاب‌شده در دسترس نیست';
    case 429:
      return 'محدودیت نرخ درخواست؛ لطفاً کمی بعد تلاش کنید';
    case 502:
    case 503:
      return 'سرویس موقتاً در دسترس نیست';
    default:
      return msg || 'خطای نامشخص در سرویس هوش مصنوعی';
  }
}
