/* ─────────────────────────────────────────────────────────────
   DeepSeek via URL
   - long-press روی دکمه هوش مصنوعی → باز کردن chat.deepseek.com/?q=...
   - پاسخ به‌صورت URL برمی‌گردد
   - پارسر آن را از URL می‌خواند و به همان JSON آرایه‌ی glosses تبدیل می‌کند

   Site root: https://vahidarmy.github.io/110/
   URL format DeepSeek should produce:
     https://vahidarmy.github.io/110/?wbw=<BASE64URL>#/quran/<surah>/<ayah>
   (اگر index.html هم اضافه کند — مثلاً /110/index.html?wbw=... — پارسر می‌خواند.)
   ───────────────────────────────────────────────────────────── */

const PARAM_KEYS = ['wbw', 'answer', 'data', 'd'];
const SITE_ORIGIN = 'https://vahidarmy.github.io/110';

/* ── ساخت prompt ── */
export function buildDeepSeekPrompt({ surah, ayah, arabic, tokens }) {
  const list = Array.isArray(tokens) ? tokens : [];
  return [
    'You are a precise Arabic-to-Persian word-by-word gloss engine for ONE Quranic ayah.',
    '',
    'TASK:',
    '1) Give a short Persian (Farsi) gloss of 1-3 words for every Arabic token.',
    '2) Return the result ONLY as ONE URL. No markdown, no explanation, no code fence.',
    '',
    'URL FORMAT (exactly one line):',
    `${SITE_ORIGIN}/?wbw=<PAYLOAD>#/quran/${surah}/${ayah}`,
    '',
    '<PAYLOAD> must be base64url (RFC 4648 §5, no "=" padding) of the UTF-8 JSON:',
    `{"s":${surah},"v":${ayah},"g":["gloss1","gloss2",...]}`,
    '',
    'RULES:',
    '- "g" MUST have exactly the same length and order as TOKENS.',
    '- Never merge, split, drop, or reorder tokens.',
    '- For standalone waqf/punctuation marks (ۚ ۖ ۗ ۞ ۛ) output an empty string "".',
    '- Output ONLY the URL — nothing before it and nothing after it.',
    '',
    `SURAH: ${surah}`,
    `AYAH: ${ayah}`,
    `TOKENS (JSON array, length ${list.length}):`,
    JSON.stringify(list),
    '',
    `ARABIC: ${arabic}`
  ].join('\n');
}

export function buildDeepSeekUrl(prompt) {
  return `https://chat.deepseek.com/?q=${encodeURIComponent(prompt)}`;
}

export function openDeepSeekForAyah({ surah, ayah, arabic, tokens }) {
  const prompt = buildDeepSeekPrompt({ surah, ayah, arabic, tokens });
  const url = buildDeepSeekUrl(prompt);
  let win = null;
  try {
    win = window.open(url, '_blank', 'noopener,noreferrer');
  } catch {
    win = null;
  }
  return { url, prompt, win };
}

/* ── decode payload ── */
function decodeBase64UrlToJson(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;
  try {
    const b64 = s.replace(/-/g, '+').replace(/_/g, '/').replace(/\s+/g, '');
    const pad = b64.length % 4 ? '='.repeat(4 - (b64.length % 4)) : '';
    const bin = atob(b64 + pad);
    const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
    const text = new TextDecoder('utf-8').decode(bytes);
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function decodePayload(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;

  /* JSON مستقیم */
  if (s.startsWith('{') || s.startsWith('[')) {
    try { return JSON.parse(s); } catch {}
  }

  /* JSON با percent-encoding */
  try {
    const dec = decodeURIComponent(s);
    if (dec.startsWith('{') || dec.startsWith('[')) {
      return JSON.parse(dec);
    }
  } catch {}

  /* base64url */
  const fromB64 = decodeBase64UrlToJson(s);
  if (fromB64) return fromB64;

  return null;
}

/* ── normalize ── */
function parseHashTarget() {
  const m = String(location.hash || '').match(/#\/quran\/(\d+)\/(\d+)/);
  if (!m) return null;
  return { surah: Number(m[1]), ayah: Number(m[2]) };
}

function normalizeAnswer(obj) {
  if (Array.isArray(obj)) {
    const h = parseHashTarget();
    if (!h) return null;
    return {
      surah: h.surah,
      ayah: h.ayah,
      glosses: obj.map(x => String(x == null ? '' : x).trim())
    };
  }

  if (!obj || typeof obj !== 'object') return null;

  const surahRaw = obj.s ?? obj.surah ?? obj.sura ?? null;
  const ayahRaw = obj.v ?? obj.ayah ?? obj.a ?? null;
  const g = obj.g ?? obj.glosses ?? obj.words ?? obj.meanings ?? obj.answer ?? null;

  if (!Array.isArray(g)) return null;

  const surah = Number(surahRaw);
  const ayah = Number(ayahRaw);
  if (!Number.isFinite(ayah) || ayah <= 0) return null;

  return {
    surah: Number.isFinite(surah) && surah > 0 ? surah : null,
    ayah,
    glosses: g.map(x => String(x == null ? '' : x).trim())
  };
}

/* ── خواندن پاسخ از URL فعلی ── */
export function getPendingExternalAnswer() {
  /* 1) query اصلی: ?wbw=... */
  try {
    const usp = new URLSearchParams(location.search);
    for (const key of PARAM_KEYS) {
      if (!usp.has(key)) continue;
      const parsed = decodePayload(usp.get(key));
      const ans = normalizeAnswer(parsed);
      if (ans) return ans;
    }
  } catch {}

  /* 2) query داخل hash: #/quran/100/5?wbw=... */
  const h = String(location.hash || '');
  const qi = h.indexOf('?');
  if (qi !== -1) {
    try {
      const hq = new URLSearchParams(h.slice(qi + 1));
      for (const key of PARAM_KEYS) {
        if (!hq.has(key)) continue;
        const parsed = decodePayload(hq.get(key));
        const ans = normalizeAnswer(parsed);
        if (ans) return ans;
      }
    } catch {}
  }

  /* 3) مسیر fallback: /110/<base64> یا /100/<base64> (اگر 404.html redirect داشته باشید) */
  try {
    const pm = String(location.pathname || '').match(/\/(110|100)\/([^/]+)\/?$/);
    if (pm) {
      const parsed = decodePayload(decodeURIComponent(pm[2]));
      const ans = normalizeAnswer(parsed);
      if (ans) return ans;
    }
  } catch {}

  return null;
}

/* ── پاک کردن پاسخ از URL بعد از اعمال ── */
export function clearExternalAnswerFromUrl() {
  try {
    const url = new URL(location.href);
    let changed = false;

    for (const key of PARAM_KEYS) {
      if (url.searchParams.has(key)) {
        url.searchParams.delete(key);
        changed = true;
      }
    }

    let hash = url.hash || '';
    const qi = hash.indexOf('?');
    if (qi !== -1) {
      const base = hash.slice(0, qi);
      const hq = new URLSearchParams(hash.slice(qi + 1));
      for (const key of PARAM_KEYS) hq.delete(key);
      const rest = hq.toString();
      hash = rest ? `${base}?${rest}` : base;
      changed = true;
    }

    if (!changed) return;

    /* pathname را دست‌نخورده نگه می‌داریم (شامل /110/ یا /110/index.html) */
    const clean = url.pathname + (url.search || '') + hash;
    history.replaceState(null, '', clean);
  } catch {}
}

/* ── خواندن + پاک کردن یکجا ── */
export function consumeExternalAnswer() {
  const ans = getPendingExternalAnswer();
  if (!ans) return null;
  clearExternalAnswerFromUrl();
  return ans;
}
