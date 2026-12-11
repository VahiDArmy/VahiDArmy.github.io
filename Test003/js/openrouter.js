import { OPENROUTER_BASE } from './config.js';
import { readJSON } from './utils.js';
import { CACHE } from './config.js';

export function getApiKey() {
  try { return localStorage.getItem(CACHE.OPENROUTER_KEY) || ''; } catch { return ''; }
}
export function setApiKey(key) {
  try { localStorage.setItem(CACHE.OPENROUTER_KEY, key); } catch {}
}

const SYSTEM_PROMPT =
  'You are a Quranic Arabic lexicographer. Given one Arabic word and its context, ' +
  'output ONLY its Persian (Farsi) meaning — 1 to 4 words, maximum 60 characters. ' +
  'No quotes, no parentheses, no explanation, no punctuation, no transliteration, ' +
  'no Arabic script, no Latin letters. Persian only.';

export async function translateWord({ word_ar, surah, ayah, word_index, model, signal }) {
  const key = getApiKey();
  if (!key) throw new Error('no-key');
  if (!model) throw new Error('no-model');

  const user =
    `Word: ${word_ar}\n` +
    `Context: Surah ${surah}, Ayah ${ayah}, word #${word_index}\n` +
    `Return the Persian meaning only.`;

  const res = await fetch(`${OPENROUTER_BASE}/chat/completions`, {
    method: 'POST',
    signal,
    headers: {
      'Authorization': `Bearer ${key}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': location.origin,
      'X-Title': 'Quran DS',
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user',   content: user },
      ],
      temperature: 0.1,
      max_tokens: 40,
    }),
  });

  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`openrouter ${res.status}: ${txt.slice(0, 120)}`);
  }
  const data = await res.json();
  const raw = data?.choices?.[0]?.message?.content ?? '';
  const clean = raw.replace(/["'«»“”]/g, '').trim().slice(0, 60);
  if (!clean) throw new Error('empty');
  return clean;
}
