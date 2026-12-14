/* =========================================================================
   deepseek.js — URL round-trip via DeepSeek.
   DeepSeek is asked to respond with a URL pointing back to this site,
   carrying the Persian translation in query params.
   No CORS, no proxies, no scraping.
   ========================================================================= */

const FALLBACK_BASE = 'https://vahidarmy.github.io/qurani/';
const DEEPSEEK_BASE = 'https://chat.deepseek.com/';

export function getSiteBase() {
  if (typeof window === 'undefined') return FALLBACK_BASE;
  try {
    const u = new URL(window.location.href);
    u.search = '';
    u.hash = '';
    return u.toString();
  } catch {
    return FALLBACK_BASE;
  }
}

export function buildPrompt({ ar, ayahAr, surahName, surahNum, ayahNum, wordIndex }) {
  const base = getSiteBase();
  const example = `${base}?s=${surahNum}&a=${ayahNum}&w=${wordIndex}&t={TRANSLATION}`;

  return [
    `Translate the Quranic Arabic word below into Persian (Farsi).`,
    ``,
    `Ayah (${surahName || ''} ${surahNum}:${ayahNum}): ${ayahAr || ''}`,
    `Word (index ${wordIndex}): ${ar || ''}`,
    ``,
    `Respond with ONLY ONE line — a clickable URL in this EXACT format:`,
    example,
    ``,
    `Replace {TRANSLATION} with the Persian translation (1-3 words).`,
    `URL-encode the translation — use %20 or + for spaces and %D8 etc for Persian if unsure.`,
    `No other text, no quotes, no explanation, no numbering, no markdown.`,
  ].join('\n');
}

export function buildDeepSeekUrl(prompt) {
  return `${DEEPSEEK_BASE}?q=${encodeURIComponent(prompt)}`;
}

export function parseUrlParams(urlString) {
  try {
    const url = new URL(urlString);
    const params = url.searchParams;
    const s = parseInt(params.get('s'), 10);
    const a = parseInt(params.get('a'), 10);
    const w = parseInt(params.get('w'), 10);
    let t = params.get('t');
    if (!s || s < 1 || s > 114) return null;
    if (!a || a < 1) return null;
    if (w === null || w < 0) return null;
    if (!t) return null;
    t = t.trim()
      .replace(/^["'«“”]+/, '')
      .replace(/["'»“”]+$/, '')
      .replace(/^(translation|ترجمه|persian|farsi|پارسی|فارسی)\s*[:：]\s*/i, '')
      .trim();
    if (!t) return null;
    if (t.length > 60) t = t.slice(0, 60).trim();
    return { surah: s, ayah: a, wordIndex: w, translation: t };
  } catch {
    return null;
  }
}

export function parseIncomingParams() {
  if (typeof window === 'undefined') return null;
  if (!window.location.search) return null;
  return parseUrlParams(window.location.href);
}

export function stripIncomingParams() {
  try {
    const url = new URL(window.location.href);
    url.search = '';
    window.history.replaceState({}, '', url.toString());
  } catch {}
}

export async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch {}
    document.body.removeChild(ta);
    return ok;
  }
}
