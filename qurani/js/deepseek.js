/* =========================================================================
   deepseek.js — DeepSeek chat integration.
   Handles prompt building, URL construction, share URL fetching/parsing.
   ========================================================================= */

const DEEPSEEK_BASE = 'https://chat.deepseek.com/';

const CORS_PROXIES = [
  'https://api.allorigins.win/raw?url=',
  'https://corsproxy.io/?url=',
  'https://api.codetabs.com/v1/proxy?quest=',
];

export function buildPrompt({ ar, ayahAr, surahName, ayahNum }) {
  return [
    'Translate the following Quranic Arabic word into Persian (Farsi) in the context of this ayah.',
    '',
    `Ayah (${surahName || ''} ${ayahNum || ''}): ${ayahAr || ''}`,
    `Word: ${ar || ''}`,
    '',
    'Rules:',
    '- Return ONLY the Persian translation.',
    '- Keep it 1-3 words.',
    '- No Arabic, no quotes, no explanation, no numbering.',
    '',
    'Persian translation:',
  ].join('\n');
}

export function buildBaseUrl() {
  return DEEPSEEK_BASE;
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

export function isShareUrl(input) {
  const s = String(input || '').trim();
  if (!s) return false;
  try {
    const u = new URL(s);
    return /(^|\.)deepseek\.com$/i.test(u.hostname);
  } catch {
    return false;
  }
}

export async function fetchShareTranslation(shareUrl) {
  if (!isShareUrl(shareUrl)) throw new Error('لینک معتبر دیپ‌سیک نیست');

  let lastErr = null;
  for (const proxy of CORS_PROXIES) {
    try {
      const res = await fetch(proxy + encodeURIComponent(shareUrl), { cache: 'no-store' });
      if (!res.ok) { lastErr = new Error(`HTTP ${res.status}`); continue; }
      const html = await res.text();
      const extracted = extractTranslationFromHtml(html);
      if (extracted) return extracted;
      lastErr = new Error('ترجمه در صفحه share پیدا نشد');
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error('خطا در دریافت لینک');
}

function extractTranslationFromHtml(html) {
  // 1. __NEXT_DATA__ JSON
  const nextData = html.match(/<script[^>]*id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (nextData) {
    try {
      const json = JSON.parse(nextData[1]);
      const text = findAssistantText(json);
      if (text) return cleanResponse(text);
    } catch {}
  }

  // 2. application/json scripts
  const scriptRe = /<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/g;
  let m;
  while ((m = scriptRe.exec(html))) {
    try {
      const json = JSON.parse(m[1]);
      const text = findAssistantText(json);
      if (text) return cleanResponse(text);
    } catch {}
  }

  // 3. DOMParser — look for message blocks
  try {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const candidates = doc.querySelectorAll(
      '[data-message-author-role="assistant"], .message, .chat-message, [class*="message"]'
    );
    for (let i = candidates.length - 1; i >= 0; i--) {
      const text = (candidates[i].textContent || '').trim();
      if (text && text.length < 500) return cleanResponse(text);
    }
  } catch {}

  // 4. Fallback: plain body text
  const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/);
  if (bodyMatch) {
    const bodyText = bodyMatch[1].replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (bodyText && bodyText.length < 400) return cleanResponse(bodyText);
  }

  return null;
}

function findAssistantText(obj) {
  let found = null;
  const walk = (node) => {
    if (!node || typeof node !== 'object' || found) return;
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }
    const role = node.role || node.author || node.sender;
    if (role === 'assistant' || role === 'ai' || role === 'model') {
      const content = node.content || node.text || node.message;
      if (typeof content === 'string' && content.trim()) {
        found = content.trim();
        return;
      }
      if (Array.isArray(content)) {
        for (const c of content) {
          if (c && typeof c.text === 'string' && c.text.trim()) {
            found = c.text.trim();
            return;
          }
        }
      }
    }
    for (const key of Object.keys(node)) walk(node[key]);
  };
  walk(obj);
  return found;
}

export function cleanResponse(raw) {
  let s = String(raw || '').trim();
  s = s.replace(/^["'«“”]+|["'»“”]+$/g, '');
  s = s.replace(/^(translation|ترجمه|persian|farsi|پارسی|فارسی)\s*[:：]\s*/i, '');
  s = s.replace(/^[-•*]\s*/, '');

  const lines = s.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length > 1) {
    s = lines.reduce((a, b) => (a.length <= b.length ? a : b));
  }

  if (s.length > 60) s = s.slice(0, 60).trim();
  return s || null;
}

export function parseDirectPaste(input) {
  return cleanResponse(input);
}
