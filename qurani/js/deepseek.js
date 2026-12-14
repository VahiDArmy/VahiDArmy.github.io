/* =========================================================================
   deepseek.js — DeepSeek integration (simplified).
   Builds prompt, constructs ?q= URL, cleans pasted response.
   ========================================================================= */

const DEEPSEEK_BASE = 'https://chat.deepseek.com/';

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

export function buildDeepSeekUrl(prompt) {
  return `${DEEPSEEK_BASE}?q=${encodeURIComponent(prompt)}`;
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
