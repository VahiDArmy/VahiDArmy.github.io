/* =========================================================================
   ai.js — OpenRouter calls, exact in-context word glosses, free-model sync
   ========================================================================= */

import { CONFIG } from './config.js';
import { getSettings } from './store.js';

const SYSTEM_PROMPT = `You align a single Arabic Quranic word with its official Persian translation.

TASK
You receive one Arabic verse, that verse's official Persian translation, and one target word inside the verse. Return the exact Persian wording that the official translation uses for that target word at that position.

THE OUTPUT IS A DROP-IN PIECE OF THE TRANSLATION
The returned text must be able to replace the target word inside that same Persian translation without changing, breaking or re-arranging any other part of the sentence. Anything that would break that sentence is a failure.

HARD RULES
1. Reproduce the wording exactly as it appears in the supplied Persian translation: same words, same order, same attached particles (و، ف، ب، ل، ک، می، را، که …).
2. NEVER return a dictionary meaning, a synonym list, alternative meanings, a transliteration, grammar notes or an explanation. Returning something like «گناه، معصیت» is a failure; the exact segment «و به خاطر معصیت من» is correct.
3. Never add a word the translation does not contain, and never drop a word it does contain. Dropping a conjunction such as «و» breaks the whole sentence.
4. If the target word is rendered as part of a longer phrase, return that whole phrase exactly, as a contiguous substring of the translation.
5. If the target word is not rendered on its own (merged, implied, or carried by another word), return the shortest contiguous substring of the translation that carries its meaning.
6. Your answer must be a verbatim substring of the Persian translation, ignoring nothing but diacritics and punctuation.
7. Output exactly one JSON object and nothing else: {"meaning": "..."}

CONTEXT
- The Arabic word boundaries are given by target_index and the neighbouring words.
- The supplied Persian translation is the authority. Do not "improve" it, do not re-translate the verse, and do not add commentary.
- If the target word is a single letter or particle attached to a word, keep that particle exactly as the translation renders it.`;

const REASONING_ONLY = [
  /gpt-5/i,
  /(^|[\/\-:])o[1-4](-|$|[\/:])/i,
  /deepseek-r1/i,
  /deepseek-v3\.2/i,
  /qwq/i,
  /grok-4/i,
  /glm-4\.5/i,
  /minimax-m2/i,
  /kimi-k2-thinking/i
];

/* ---- keys / model ownership ------------------------------------------- */

export function getApiKey() {
  return String(getSettings().orKey || '').trim();
}

export function reasoningFor(model, settings = getSettings()) {
  if (!model) return undefined;
  if (model.reasoning_required) return { enabled: true };
  if (settings.autoReasoning !== false && model.supports_reasoning) {
    return { enabled: true, effort: 'low' };
  }
  return undefined;
}

export function displayModelName(model) {
  if (!model) return '';
  return model.name || model.id || '';
}

/* ---- normalisation / validation --------------------------------------- */

export function normalisePersian(text) {
  return String(text || '')
    .replace(/[\u064B-\u065F\u0670\u0640\u06D6-\u06ED]/g, '')
    .replace(/[ًٌٍَُِّْـ]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/[ىي]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[«»"'“”‘’\[\]\(\){}<>،,؛;:!?؟.\u200f\u200e]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isExactMeaning(meaning, reference) {
  const m = normalisePersian(meaning);
  const r = normalisePersian(reference);
  if (!m || !r) return false;
  if (m.length > r.length) return false;
  return r.includes(m);
}

function cleanMeaning(text) {
  return String(text || '')
    .replace(/^\s*["'«“”]+\s*/, '')
    .replace(/\s*["'»“”]+\s*$/, '')
    .replace(/^\[|\]$/g, '')
    .trim();
}

/* ---- request plumbing ------------------------------------------------- */

function extractText(content) {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part === 'string' ? part : part?.text || ''))
      .join('')
      .trim();
  }
  return '';
}

function parseMeaning(text) {
  const raw = extractText(text);
  const cleaned = raw.replace(/```(?:json|JSON)?/g, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start !== -1 && end > start) {
    try {
      const parsed = JSON.parse(cleaned.slice(start, end + 1));
      const candidate = parsed.meaning ?? parsed.translation ?? parsed.word_meaning;
      if (typeof candidate === 'string' && candidate.trim()) return cleanMeaning(candidate);
    } catch { /* fall through */ }
  }
  return cleanMeaning(cleaned);
}

function friendlyError(status, body) {
  const message = String(body || '').slice(0, 400);
  let text = 'درخواست به مدل ناموفق بود.';
  if (status === 401) text = 'کلید OpenRouter نامعتبر است.';
  else if (status === 402) text = 'اعتبار کلید OpenRouter کافی نیست.';
  else if (status === 403) text = 'دسترسی به این مدل مسدود شده است.';
  else if (status === 404) text = 'این مدل در دسترس نیست؛ مدل دیگری انتخاب کنید.';
  else if (status === 429) text = 'محدودیت درخواست؛ چند لحظه بعد دوباره تلاش کنید.';
  else if (status >= 500) text = 'سرویس مدل خطا داد؛ دوباره تلاش کنید.';
  const error = new Error(text);
  error.code = `http-${status}`;
  error.detail = message;
  return error;
}

async function callModel({ modelId, modelRow, messages, signal, maxTokens = 320 }) {
  const key = getApiKey();
  if (!key) {
    const error = new Error('کلید OpenRouter را در تنظیمات وارد کنید.');
    error.code = 'no-key';
    throw error;
  }
  if (!modelId) {
    const error = new Error('یک مدل آزاد را به‌عنوان پیش‌فرض انتخاب کنید.');
    error.code = 'no-model';
    throw error;
  }

  const payload = {
    model: modelId,
    messages,
    temperature: 0,
    max_tokens: maxTokens
  };
  const reasoning = reasoningFor(modelRow);
  if (reasoning) payload.reasoning = reasoning;

  let response;
  try {
    response = await fetch(`${CONFIG.openRouterUrl}/chat/completions`, {
      method: 'POST',
      signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
        'HTTP-Referer': window.location.origin,
        'X-Title': 'Quran Reader'
      },
      body: JSON.stringify(payload)
    });
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    const netError = new Error('اتصال به OpenRouter برقرار نشد.');
    netError.code = 'network';
    throw netError;
  }

  if (!response.ok) {
    let text = '';
    try { text = await response.text(); } catch { /* ignore */ }
    throw friendlyError(response.status, text);
  }

  const data = await response.json();
  const text = extractText(data?.choices?.[0]?.message?.content);
  if (!text) {
    const empty = new Error('پاسخ خالی از مدل دریافت شد.');
    empty.code = 'empty';
    throw empty;
  }
  return {
    text,
    modelId: data?.model || modelId,
    usage: data?.usage || null
  };
}

/* ---- public API ------------------------------------------------------- */

export function buildPayload({ surah, ayah, target, targetIndex, words }) {
  return {
    surah: {
      number: surah.number,
      name_ar: surah.nameAr,
      name_fa: surah.nameFa,
      name_en: surah.nameEn
    },
    ayah: ayah.v,
    arabic: ayah.ar,
    reference_translation: ayah.fa,
    target_word: target,
    target_index: targetIndex,
    word_count: words.length,
    neighbours: words
      .slice(Math.max(0, targetIndex - 2), targetIndex + 3)
      .join(' ')
  };
}

export async function translateWord({
  surah,
  ayah,
  words,
  target,
  targetIndex,
  modelRow,
  modelId,
  signal
}) {
  const payload = buildPayload({ surah, ayah, target, targetIndex, words });
  const baseMessages = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: JSON.stringify(payload) }
  ];

  const first = await callModel({
    modelId: modelRow?.id || modelId,
    modelRow,
    messages: baseMessages,
    signal
  });

  let meaning = parseMeaning(first.text);
  let validated = isExactMeaning(meaning, ayah.fa);

  if (!validated) {
    const hint = [
      `پاسخ قبلی «${meaning}» در ترجمهٔ مرجع به‌صورت عین به عین یافت نشد.`,
      'فقط و فقط بخشی از همان ترجمهٔ مرجع را برگردان که دقیقاً همان واژه را می‌رساند؛',
      'باید عیناً در متن ترجمه آمده باشد، بدون هیچ واژهٔ اضافه یا افتاده.',
      'خروجی: تنها یک شیٔ JSON به شکل {"meaning": "..."}'
    ].join(' ');

    const retry = await callModel({
      modelId: modelRow?.id || modelId,
      modelRow,
      messages: [...baseMessages, { role: 'user', content: hint }],
      signal
    });

    const second = parseMeaning(retry.text);
    if (isExactMeaning(second, ayah.fa)) {
      meaning = second;
      validated = true;
    } else if (second) {
      meaning = second;
    }
  }

  return {
    meaning,
    validated,
    model: first.modelId,
    raw: first.text
  };
}

export async function testModel(modelRow) {
  const key = getApiKey();
  if (!key) {
    const error = new Error('کلید OpenRouter را در تنظیمات وارد کنید.');
    error.code = 'no-key';
    throw error;
  }
  const result = await callModel({
    modelId: modelRow?.id,
    modelRow,
    maxTokens: 60,
    messages: [
      {
        role: 'user',
        content: 'در یک جملهٔ کوتاه فارسی بگو که آماده‌ای. فقط همان جمله.'
      }
    ]
  });
  return { text: extractText(result.text), model: result.modelId };
}

/* ---- free model catalogue -------------------------------------------- */

function looksReasoningOnly(id, supported) {
  if (!Array.isArray(supported) || !supported.includes('reasoning')) return false;
  return REASONING_ONLY.some((pattern) => pattern.test(id));
}

export async function fetchFreeModels() {
  const response = await fetch(`${CONFIG.openRouterUrl}/models`, {
    headers: { Accept: 'application/json' }
  });
  if (!response.ok) {
    throw new Error('دریافت فهرست مدل‌های OpenRouter ناموفق بود.');
  }
  const data = await response.json();
  const list = Array.isArray(data?.data) ? data.data : [];
  const now = new Date().toISOString();

  return list
    .filter((model) => {
      const pricing = model?.pricing || {};
      const prompt = Number(pricing.prompt);
      const completion = Number(pricing.completion);
      return prompt === 0 && completion === 0;
    })
    .map((model) => {
      const supported = Array.isArray(model.supported_parameters)
        ? model.supported_parameters
        : [];
      const inputModalities = model?.architecture?.input_modalities;
      return {
        id: model.id,
        name: model.name || model.id,
        description: model.description
          ? String(model.description).slice(0, 900)
          : null,
        context_length:
          Number(model.context_length ?? model?.top_provider?.context_length) || null,
        max_output_tokens:
          Number(model?.top_provider?.max_completion_tokens) || null,
        pricing_prompt: 0,
        pricing_completion: 0,
        input_modalities: Array.isArray(inputModalities) ? inputModalities : ['text'],
        supported_parameters: supported,
        supports_reasoning: supported.includes('reasoning'),
        reasoning_required: looksReasoningOnly(model.id, supported),
        is_free: true,
        is_active: true,
        raw: model,
        updated_at: now
      };
    })
    .sort((a, b) => a.id.localeCompare(b.id));
}
