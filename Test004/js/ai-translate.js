/* =========================================================================
   ai-translate.js — OpenRouter client for word-level Persian translations.
   The API key is read from localStorage (never sent anywhere else).
   Adds `regenerate` option to ask the model for an alternative translation.
   ========================================================================= */

import { QURAN_STORAGE, OPENROUTER } from './quran-config.js';
import { readRaw } from './utils.js';

export function getApiKey() {
  return readRaw(QURAN_STORAGE.API_KEY) || '';
}

export function getSelectedModel() {
  return readRaw(QURAN_STORAGE.MODEL) || '';
}

/**
 * Translate the words of a single ayah into Persian.
 * words: array of Arabic words (already split on whitespace).
 * regenerate: boolean, if true, asks for a different alternative translation.
 * Returns: array of { translation: string|null } aligned to `words`.
 */
export async function translateAyah({ words, apiKey, model, signal, regenerate = false }) {
  if (!apiKey) throw new Error('API key missing');
  if (!model)  throw new Error('Model missing');
  if (!Array.isArray(words) || !words.length) return [];

  const numbered = words.map((w, i) => `${i + 1}. ${w}`).join('\n');

  const prompt = [
    `You translate Quranic Arabic words into Persian (Farsi) for a reader app.`,
    `Input: a numbered list of ${words.length} Arabic words from a single ayah.`,
    `Output: exactly ${words.length} lines, one per word, in the format "N. translation".`,
    `Rules:`,
    `- Keep each translation SHORT (1–3 Persian words).`,
    `- Do NOT include the Arabic word in the output.`,
    `- Do NOT add explanation, headers, or blank lines.`,
    `- If a word is a particle or untranslatable alone, give its closest function-word gloss (e.g. "و" → "و").`,
    regenerate ? `- Try to provide a slightly different, alternative accurate translation if possible.` : '',
    ``,
    `Arabic words:`,
    numbered,
    ``,
    `Persian translations (numbered, one per line):`,
  ].filter(Boolean).join('\n');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), OPENROUTER.TIMEOUT_MS);
  if (signal) signal.addEventListener('abort', () => controller.abort(), { once: true });

  let res;
  try {
    res = await fetch(OPENROUTER.URL, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': OPENROUTER.REFERER,
        'X-Title': OPENROUTER.TITLE,
      },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: prompt }],
        temperature: regenerate ? 0.85 : 0.25,
      }),
    });
  } catch (err) {
    clearTimeout(timer);
    if (err && err.name === 'AbortError') throw new Error('Timed out');
    throw new Error('Network error');
  }
  clearTimeout(timer);

  if (!res.ok) {
    let detail = '';
    try { detail = await res.text(); } catch {}
    const status = res.status;
    if (status === 401) throw new Error('Invalid API key');
    if (status === 402) throw new Error('No credits on this key');
    if (status === 429) throw new Error('Rate limited — try again shortly');
    throw new Error(detail ? `API error (${status})` : `API error (${status})`);
  }

  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content || '';
  return parseTranslations(text, words.length);
}

function parseTranslations(text, expected) {
  const out = new Array(expected).fill(null);
  const lines = String(text).split(/\r?\n/);
  for (const line of lines) {
    const m = line.match(/^\s*(\d+)\s*[.):\-]?\s*(.+?)\s*$/);
    if (!m) continue;
    const idx = parseInt(m[1], 10) - 1;
    if (idx < 0 || idx >= expected) continue;
    let tr = m[2]
      .replace(/^[\s"«'“‘]+/, '')
      .replace(/[\s"»'”’]+$/, '')
      .trim();
    if (!tr) continue;
    // Enforce the DB constraint (1..60 chars)
    if (tr.length > 60) tr = tr.slice(0, 60).trim();
    out[idx] = tr;
  }
  return out;
}
