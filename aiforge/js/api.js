/* AIFORGE — provider adapters.
   OpenAI-compatible streaming + Google Gemini native + endpoint probing.   */

import { getProvider, modelById } from './providers.js';

const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta';

export const EFFORT_BUDGET = { minimal: 128, low: 1024, medium: 8192, high: 24576 };

export const STATUS_META = {
  ok: { label: 'Healthy', tone: 'ok' },
  invalid: { label: 'Invalid key', tone: 'err' },
  forbidden: { label: 'Forbidden', tone: 'err' },
  quota: { label: 'No credit', tone: 'warn' },
  rate: { label: 'Rate limited', tone: 'warn' },
  missing: { label: 'Not found', tone: 'warn' },
  down: { label: 'Provider down', tone: 'err' },
  network: { label: 'Network', tone: 'err' },
  timeout: { label: 'Timeout', tone: 'warn' },
  aborted: { label: 'Stopped', tone: '' },
  error: { label: 'Failed', tone: 'err' },
  untested: { label: 'Untested', tone: '' },
  running: { label: 'Testing', tone: 'info' }
};

export function normalizeBase(base) {
  return String(base || '').trim().replace(/\/+$/, '');
}

/* ------------------------------------------------------------ error wording */
/* The browser's own `TypeError: Failed to fetch` says nothing useful: it can
   mean offline, DNS, a VPN/ad-blocker, a mixed-content block, or CORS. Turn it
   into a message that names the host and the likely cause.               */
export function hostOf(url) {
  try {
    return new URL(String(url)).host;
  } catch (_) {
    return '';
  }
}

function originOf() {
  try {
    return location.origin;
  } catch (_) {
    return 'this page';
  }
}

export function networkError(url, cause) {
  const host = hostOf(url) || 'the provider';
  let offline = false;
  try {
    offline = navigator.onLine === false;
  } catch (_) {}
  const message = offline
    ? `You are offline. Reconnect and try again — ${host} was never reached.`
    : `Could not reach ${host}. The request never got a reply, so the key was not checked: ` +
      `look for a dropped connection, a VPN/firewall/ad-blocker, or the site being blocked from ${originOf()}. ` +
      `If the network is fine, ${host} is refusing browser requests (CORS) or is down.`;
  const err = new Error(message);
  err.name = 'NetworkError';
  err.kind = 'network';
  err.host = host;
  err.url = String(url || '');
  err.cause = cause;
  return err;
}

async function netFetch(url, opts) {
  try {
    return await fetch(url, opts);
  } catch (err) {
    if (err && (err.name === 'AbortError' || err.name === 'TimeoutError')) throw err;
    throw networkError(url, err);
  }
}

const STATUS_HINTS = {
  400: 'The provider rejected the request. Usually the model id or a parameter it does not accept.',
  401: 'The API key was rejected. Check it in Keys, or replace it.',
  402: 'This key has no credit left.',
  403: 'Access denied. The key may lack permission, or this model may be gated for it.',
  404: 'Not found. The base URL or the model id is wrong for this provider.',
  408: 'The provider timed out before answering.',
  413: 'The request is too large for this provider. Lower max tokens or shorten the chat.',
  422: 'The provider could not process the request shape. Try another model.',
  429: 'Rate limited. Wait a few seconds, or switch model or key.',
  500: 'Provider error — their side is failing, not your key. Retry shortly.',
  502: 'Provider gateway error — their side is failing, not your key.',
  503: 'Provider unavailable — their service is down or overloaded.',
  504: 'Provider gateway timed out. Retry in a moment.'
};

/* One readable sentence for any failure the app can surface. */
export function explainError(err, ctx = {}) {
  if (!err) return 'The request failed for an unknown reason.';
  const status = Number(err.status) || 0;
  const host = err.host || hostOf(ctx.baseUrl || err.url) || '';
  const detail = String(err.message || err || '').trim();
  const where = host ? host + ': ' : '';
  const said = /^HTTP \d+$/.test(detail) ? '' : detail;

  if (err.kind === 'network' || /failed to fetch|networkerror|load failed|network request failed/i.test(detail)) {
    return detail && err.kind === 'network' ? detail : networkError(ctx.baseUrl || err.url || '', err).message;
  }
  if (err.name === 'TimeoutError' || /timed out/i.test(detail)) {
    const secs = Number(ctx.timeout) > 0 ? Math.round(Number(ctx.timeout)) + ' seconds' : 'the time limit';
    return where + `no reply within ${secs}. ` +
      (host ? host + ' may be slow, blocking this site, or the model may be overloaded. ' : '') +
      'Try again, a smaller model, or a different key.';
  }
  if (err.name === 'AbortError' || /\baborted\b/i.test(detail)) return 'Stopped before a reply arrived.';
  if (status) {
    const hint = STATUS_HINTS[status] || (status >= 500
      ? 'Provider error — their side is failing, not your key.'
      : 'The provider refused the request.');
    return where + hint + (said ? ' Provider said: “' + said + '”' : '') + ` (HTTP ${status})`;
  }
  if (/unknown provider/i.test(detail)) return detail;
  if (/empty response|no text/i.test(detail)) return detail;
  return where + (detail || 'The request failed without a message. Retry, or try another model.');
}

function authHeaders(provider, key) {
  const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key };
  if (provider.headers) Object.assign(headers, provider.headers);
  return headers;
}

function combineSignals(outer, timeoutMs) {
  const ctrl = new AbortController();
  let timer = null;
  const onAbort = () => {
    try {
      ctrl.abort(outer.reason);
    } catch (_) {
      ctrl.abort();
    }
  };
  if (outer) {
    if (outer.aborted) onAbort();
    else outer.addEventListener('abort', onAbort, { once: true });
  }
  if (timeoutMs > 0) {
    timer = setTimeout(() => {
      try {
        ctrl.abort(new DOMException('Request timed out', 'TimeoutError'));
      } catch (_) {
        ctrl.abort();
      }
    }, timeoutMs);
  }
  return {
    signal: ctrl.signal,
    cleanup() {
      if (timer) clearTimeout(timer);
      if (outer) outer.removeEventListener('abort', onAbort);
    }
  };
}

async function errorFrom(res) {
  let text = '';
  try {
    text = await res.text();
  } catch (_) {}
  let message = res.statusText || 'HTTP ' + res.status;
  try {
    const json = JSON.parse(text);
    message =
      (json.error && (json.error.message || json.error.type)) ||
      json.message ||
      json.detail ||
      (Array.isArray(json) && json[0] && json[0].error && json[0].error.message) ||
      message;
  } catch (_) {
    if (text && text.length < 220) message = text.trim() || message;
  }
  const err = new Error(typeof message === 'string' ? message : JSON.stringify(message));
  err.status = res.status;
  err.body = text.slice(0, 800);
  err.host = hostOf(res.url);
  err.url = res.url || '';
  return err;
}

export function classifyError(err) {
  if (!err) return 'error';
  const name = err.name || '';
  const msg = String(err.message || '');
  if (name === 'TimeoutError' || /timed out/i.test(msg)) return 'timeout';
  if (name === 'AbortError') return 'aborted';
  if (err.status === 401) return 'invalid';
  if (err.status === 402) return 'quota';
  if (err.status === 403) return 'forbidden';
  if (err.status === 404) return 'missing';
  if (err.status === 413) return 'error';
  if (err.status === 429) return 'rate';
  if (err.status >= 500) return 'down';
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(msg)) return 'network';
  return 'error';
}

/* ------------------------------------------------------------- model listing */
export async function listModels({ providerId, key, baseUrl, signal, timeout = 20000 }) {
  const provider = getProvider(providerId);
  if (!provider) throw new Error('Unknown provider.');
  if (!key) throw new Error('This key is empty.');
  const base = normalizeBase(baseUrl || provider.baseUrl);
  if (provider.adapter !== 'gemini' && !base) throw new Error('This provider has no base URL yet.');
  const link = combineSignals(signal, timeout);

  try {
    if (provider.adapter === 'gemini') {
      const res = await netFetch(GEMINI_BASE + '/models?pageSize=200&key=' + encodeURIComponent(key), {
        signal: link.signal
      });
      if (!res.ok) throw await errorFrom(res);
      const json = await res.json();
      return (json.models || [])
        .filter((m) => !m.supportedGenerationMethods || m.supportedGenerationMethods.includes('generateContent'))
        .map((m) => String(m.name || '').replace(/^models\//, ''))
        .filter(Boolean);
    }
    const res = await netFetch(base + '/models', {
      signal: link.signal,
      headers: authHeaders(provider, key)
    });
    if (!res.ok) throw await errorFrom(res);
    const json = await res.json();
    const rows = Array.isArray(json) ? json : json.data || json.models || [];
    if (provider.id === 'openrouter') {
      return rows
        .filter((m) => isFreeOpenRouterModel(m))
        .map((m) => (typeof m === 'string' ? m : m.id || m.name || ''))
        .filter(Boolean);
    }
    return rows
      .map((m) => (typeof m === 'string' ? m : m.id || m.name || ''))
      .filter(Boolean);
  } finally {
    link.cleanup();
  }
}

/* OpenRouter's catalog mixes paid and free models. Free means zero
   prompt and completion price; the `:free` suffix and the router also
   count when a row carries no pricing block.                          */
function isFreeOpenRouterModel(row) {
  if (typeof row === 'string') return row === 'openrouter/free' || row.endsWith(':free');
  const id = String(row.id || row.name || '');
  if (id === 'openrouter/free' || id.endsWith(':free')) return true;
  const pricing = row.pricing || {};
  const prompt = pricing.prompt == null ? NaN : Number(pricing.prompt);
  const completion = pricing.completion == null ? NaN : Number(pricing.completion);
  return Number.isFinite(prompt) && Number.isFinite(completion) && prompt === 0 && completion === 0;
}

/* --------------------------------------------------------------------- probe */
function pickProbeModel(available) {
  return available[0] || null;
}

export async function testKey({ providerId, key, probe = true, baseUrl, timeout = 20000, signal, onStep }) {
  const provider = getProvider(providerId);
  const started = performance.now();
  if (!provider) return { status: 'error', ms: 0, error: 'Unknown provider' };
  const report = (step) => {
    try {
      if (onStep) onStep(step);
    } catch (_) {}
  };

  try {
    report('listing models');
    const models = await listModels({ providerId, key, baseUrl, signal, timeout: Math.min(timeout, 20000) });
    const listMs = Math.round(performance.now() - started);
    if (!models.length) {
      return { status: 'ok', ms: listMs, models: 0, sample: [], note: 'Key accepted, empty catalog', probe: null };
    }

    let probeInfo = null;
    if (probe) {
      const model = pickProbeModel(models);
      if (model) {
        report('probing ' + model);
        const t1 = performance.now();
        try {
          const result = await chat({
            providerId,
            key,
            baseUrl,
            model,
            messages: [{ role: 'user', content: 'Reply with the single word: pong' }],
            system: '',
            reasoning: false,
            temperature: 0,
            maxTokens: 12,
            stream: true,
            timeout: Math.max(timeout, 25000),
            signal
          });
          probeInfo = {
            model,
            ms: Math.round(performance.now() - t1),
            ttft: result.ttft ? Math.round(result.ttft) : null,
            text: String(result.text || '').slice(0, 60)
          };
        } catch (err) {
          probeInfo = {
            model,
            ms: Math.round(performance.now() - t1),
            ttft: null,
            error: explainError(err, { baseUrl, timeout }),
            status: classifyError(err)
          };
        }
      }
    }

    return {
      status: 'ok',
      ms: listMs,
      models: models.length,
      sample: models.slice(0, 6),
      probe: probeInfo
    };
  } catch (err) {
    return {
      status: classifyError(err),
      ms: Math.round(performance.now() - started),
      error: explainError(err, { baseUrl, timeout }),
      probe: null
    };
  }
}

/* ---------------------------------------------------------------------- chat */
export async function chat(opts) {
  const {
    providerId,
    key,
    model,
    messages = [],
    system = '',
    reasoning = false,
    effort = 'medium',
    temperature = 0.7,
    maxTokens = 512,
    stream = true,
    signal,
    timeout = 90000,
    onDelta,
    onReasoning
  } = opts;

  const provider = getProvider(providerId);
  if (!provider) throw new Error('Unknown provider: ' + providerId);
  if (!key) throw new Error('No API key for ' + provider.name + '.');
  if (!model) throw new Error('Pick a model first.');

  const meta = modelById(model, providerId) || { reasoning: providerId === 'custom' };
  const wantsReasoning = (reasoning || meta.reasoningRequired === true) && meta.reasoning !== false;
  const link = combineSignals(signal, timeout);
  const started = performance.now();
  let ttft = null;

  const emitText = (text) => {
    if (!text) return;
    if (ttft == null) ttft = performance.now() - started;
    if (onDelta) onDelta(text);
  };
  const emitReasoning = (text) => {
    if (!text) return;
    if (ttft == null) ttft = performance.now() - started;
    if (onReasoning) onReasoning(text);
  };

  try {
    if (provider.adapter === 'gemini') {
      return await geminiChat({
        provider,
        key,
        model,
        messages,
        system,
        wantsReasoning,
        effort,
        temperature,
        maxTokens,
        stream,
        signal: link.signal,
        emitText,
        emitReasoning,
        started,
        getTtft: () => ttft
      });
    }
    return await openaiChat({
      provider,
      key,
      baseUrl: normalizeBase(opts.baseUrl || provider.baseUrl),
      model,
      messages,
      system,
      meta,
      wantsReasoning,
      effort,
      temperature,
      maxTokens,
      stream,
      signal: link.signal,
      emitText,
      emitReasoning,
      started,
      getTtft: () => ttft
    });
  } finally {
    link.cleanup();
  }
}

async function openaiChat(ctx) {
  const {
    provider, key, baseUrl, model, messages, system, meta, wantsReasoning, effort,
    temperature, maxTokens, stream, signal, emitText, emitReasoning, started, getTtft
  } = ctx;
  if (!baseUrl) throw new Error('Add a base URL for this provider.');

  const body = {
    model,
    messages: system ? [{ role: 'system', content: system }, ...messages] : messages,
    stream,
    temperature: Number(temperature),
    max_tokens: Math.max(1, Number(maxTokens) || 512)
  };

  if (wantsReasoning) {
    if (provider.reasoningMode === 'openrouter') {
      body.reasoning = { effort };
    } else if (provider.reasoningMode === 'effort') {
      body.reasoning_effort = effort;
    }
  }
  if (stream) body.stream_options = { include_usage: true };

  const send = () =>
    netFetch(baseUrl + '/chat/completions', {
      method: 'POST',
      signal,
      headers: authHeaders(provider, key),
      body: JSON.stringify(body)
    });

  let res = await send();
  if (!res.ok) {
    const err = await errorFrom(res);
    const rejectedUsage =
      stream && body.stream_options && err.status === 400 && /stream_options|unrecognized|unknown/i.test(err.body || '');
    if (rejectedUsage) {
      delete body.stream_options;
      res = await send();
      if (!res.ok) throw await errorFrom(res);
    } else {
      throw err;
    }
  }

  let text = '';
  let reasoningText = '';
  let usage = null;
  let finish = null;
  let actualModel = null;

  if (!stream) {
    const json = await res.json();
    if (json.error) throw new Error(json.error.message || 'Provider error');
    if (json.model) actualModel = String(json.model);
    const msg = (json.choices && json.choices[0] && json.choices[0].message) || {};
    reasoningText = readReasoning(msg);
    text = msg.content || '';
    if (reasoningText) emitReasoning(reasoningText);
    if (text) emitText(text);
    usage = normalizeUsage(json.usage);
    finish = json.choices && json.choices[0] && json.choices[0].finish_reason;
    return {
      text,
      reasoning: reasoningText,
      usage,
      finish,
      ms: Math.round(performance.now() - started),
      ttft: getTtft() ? Math.round(getTtft()) : null,
      model,
      actualModel: actualModel || model
    };
  }

  await readSSE(res, (json) => {
    if (json.error) throw new Error(json.error.message || 'Provider stream error');
    if (json.model) actualModel = String(json.model);
    if (json.usage) usage = normalizeUsage(json.usage);
    const choice = json.choices && json.choices[0];
    if (!choice) return;
    if (choice.finish_reason) finish = choice.finish_reason;
    const delta = choice.delta || choice.message || {};
    if (delta.content) {
      text += delta.content;
      emitText(delta.content);
    }
    const r = readReasoning(delta);
    if (r) {
      reasoningText += r;
      emitReasoning(r);
    }
  });

  if (!text && !reasoningText) throw new Error('The provider returned an empty response. Try another model.');
  return {
    text,
    reasoning: reasoningText,
    usage,
    finish,
    ms: Math.round(performance.now() - started),
    ttft: getTtft() ? Math.round(getTtft()) : null,
    model,
    actualModel: actualModel || model
  };
}

async function geminiChat(ctx) {
  const {
    provider, key, model, messages, system, wantsReasoning, effort,
    temperature, maxTokens, stream, signal, emitText, emitReasoning, started, getTtft
  } = ctx;

  const contents = messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: String(m.content || '') }]
  }));
  const generationConfig = {
    temperature: Number(temperature),
    maxOutputTokens: Math.max(1, Number(maxTokens) || 512)
  };
  if (wantsReasoning) {
    generationConfig.thinkingConfig = {
      includeThoughts: true,
      thinkingBudget: EFFORT_BUDGET[effort] || EFFORT_BUDGET.medium
    };
  }
  const body = { contents, generationConfig };
  if (system) body.systemInstruction = { parts: [{ text: system }] };

  const action = stream ? 'streamGenerateContent?alt=sse&' : 'generateContent?';
  const url = `${GEMINI_BASE}/models/${encodeURIComponent(model)}:${action}key=${encodeURIComponent(key)}`;
  const res = await netFetch(url, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  if (!res.ok) throw await errorFrom(res);

  let text = '';
  let reasoningText = '';
  let usage = null;
  let finish = null;
  let actualModel = null;

  const consume = (json) => {
    if (json.error) throw new Error(json.error.message || 'Gemini error');
    if (json.modelVersion) actualModel = String(json.modelVersion);
    if (json.usageMetadata) {
      usage = {
        prompt: json.usageMetadata.promptTokenCount || 0,
        completion: json.usageMetadata.candidatesTokenCount || 0,
        total: json.usageMetadata.totalTokenCount || 0
      };
    }
    const cand = json.candidates && json.candidates[0];
    if (!cand) return;
    if (cand.finishReason) finish = String(cand.finishReason).toLowerCase();
    const parts = (cand.content && cand.content.parts) || [];
    parts.forEach((part) => {
      const value = part.text || '';
      if (!value) return;
      if (part.thought) {
        reasoningText += value;
        emitReasoning(value);
      } else {
        text += value;
        emitText(value);
      }
    });
  };

  if (stream) {
    await readSSE(res, consume);
  } else {
    consume(await res.json());
  }

  if (!text && !reasoningText) {
    throw new Error('Gemini returned no text. The model may be blocked for this key.');
  }
  return {
    text,
    reasoning: reasoningText,
    usage,
    finish,
    ms: Math.round(performance.now() - started),
    ttft: getTtft() ? Math.round(getTtft()) : null,
    model,
    actualModel: actualModel || model
  };
}

function readReasoning(payload) {
  if (!payload) return '';
  if (typeof payload.reasoning_content === 'string') return payload.reasoning_content;
  if (typeof payload.reasoning === 'string') return payload.reasoning;
  if (Array.isArray(payload.reasoning_details)) {
    return payload.reasoning_details.map((d) => d.text || d.summary || '').join('');
  }
  if (typeof payload.thought === 'string') return payload.thought;
  return '';
}

function normalizeUsage(usage) {
  if (!usage) return null;
  return {
    prompt: usage.prompt_tokens || usage.input_tokens || 0,
    completion: usage.completion_tokens || usage.output_tokens || 0,
    total: usage.total_tokens || 0
  };
}

async function readSSE(res, onEvent) {
  if (!res.body) throw new Error('Streaming is not supported in this browser.');
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const parseLine = (line) => {
    const trimmed = line.replace(/\r$/, '').trim();
    if (!trimmed || trimmed.startsWith(':')) return false;
    if (!trimmed.startsWith('data:')) return false;
    const data = trimmed.slice(5).trim();
    if (!data) return false;
    if (data === '[DONE]') return true;
    let payload = null;
    try {
      payload = JSON.parse(data);
    } catch (_) {
      /* partial chunk or vendor keep-alive */
      return false;
    }
    onEvent(payload);
    return false;
  };

  while (true) {
    let chunk;
    try {
      chunk = await reader.read();
    } catch (err) {
      if (err && (err.name === 'AbortError' || err.name === 'TimeoutError')) throw err;
      throw networkError(res.url || '', err);
    }
    const { done, value } = chunk;
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let index;
    while ((index = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, index);
      buffer = buffer.slice(index + 1);
      if (parseLine(line)) {
        try {
          await reader.cancel();
        } catch (_) {}
        return;
      }
    }
  }
  if (buffer) parseLine(buffer);
}

export function formatUsage(usage) {
  if (!usage) return '';
  const parts = [];
  if (usage.prompt) parts.push(usage.prompt + ' in');
  if (usage.completion) parts.push(usage.completion + ' out');
  return parts.join(' · ');
}
