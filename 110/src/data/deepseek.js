/* ─────────────────────────────────────────────────────────────
   DeepSeek via URL
   - long-press روی دکمه هوش مصنوعی → باز کردن chat.deepseek.com/?q=...
   - پاسخ به‌صورت URL برمی‌گردد
   - پارسر آن را از URL می‌خواند و به JSON آرایه‌ی glosses تبدیل می‌کند

   Site root: https://vahidarmy.github.io/110/

   Primary (safe) URL format DeepSeek should produce:
     <https://vahidarmy.github.io/110/?s=59&v=59&g=GLOSS1|GLOSS2|...#/quran/59/59>

   - Each GLOSS is Persian text, spaces replaced by "+"
   - Tokens separated by "|"
   - Empty gloss (waqf) => empty between bars "||"
   - NO base64, NO percent-encoding by the LLM (browser does UTF-8 encode)

   Legacy base64 format is still parsed as fallback, but with fatal UTF-8:
     ?wbw=<BASE64URL>#/quran/<surah>/<ayah>
   ───────────────────────────────────────────────────────────── */

const PARAM_KEYS_B64 = ['wbw', 'answer', 'data', 'd'];
const PARAM_KEYS_RAW = ['g', 'ds', 'glosses'];
const SITE_ORIGIN = 'https://vahidarmy.github.io/110';

/* ── ساخت prompt ── */
export function buildDeepSeekPrompt({ surah, ayah, arabic, tokens }) {
  const list = Array.isArray(tokens) ? tokens : [];
  const n = list.length;
  const example = [
    `https://${'vahidarmy.github.io/110'}/?s=${surah}&v=${ayah}&g=کلمه۱+کلمه۲|کلمه۳|...|کلمه${n}#/quran/${surah}/${ayah}`
  ];

  return [
    'You are a precise Arabic-to-Persian word-by-word gloss engine for ONE Quranic ayah.',
    '',
    'TASK:',
    '1) Give a short Persian (Farsi) gloss of 1-3 words for every Arabic token.',
    '2) Return the result ONLY as ONE clickable URL wrapped in angle brackets <...>. No explanation.',
    '',
    'URL FORMAT (exactly one line):',
    `<${SITE_ORIGIN}/?s=${surah}&v=${ayah}&g=GLOSS1|GLOSS2|...|GLOSS${n}#/quran/${surah}/${ayah}>`,
    '',
    'HOW TO BUILD THE g= PART:',
    '- Write each Persian gloss in plain Persian letters (NOT base64, NOT percent-encoding).',
    '- Replace every space inside a gloss with a plus sign "+".',
    '- Separate glosses with a vertical bar "|" (pipe).',
    '- For standalone waqf/punctuation tokens (ۚ ۖ ۗ ۞ ۛ) leave the slot empty, e.g. `...|کلمه| |کلمه...` → actually just `||` (two pipes with nothing between).',
    `- There must be exactly ${n} slots separated by ${Math.max(0, n - 1)} pipes.`,
    '- Do NOT merge, split, drop, or reorder tokens.',
    '- Do NOT use base64. Do NOT use % encoding. Just plain Persian + "+" + "|".',
    '',
    `SURAH: ${surah}`,
    `AYAH: ${ayah}`,
    `TOKENS (JSON array, length ${n}):`,
    JSON.stringify(list),
    '',
    `ARABIC: ${arabic}`,
    '',
    'Example shape:',
    example[0]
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

/* ── decode legacy base64 with fatal UTF-8 ── */
function decodeBase64UrlToJson(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;
  try {
    const b64 = s.replace(/-/g, '+').replace(/_/g, '/').replace(/\s+/g, '');
    const pad = b64.length % 4 ? '='.repeat(4 - (b64.length % 4)) : '';
    const bin = atob(b64 + pad);
    const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
    /* fatal: true → اگر UTF-8 خراب بود throw می‌کند و خرابی بی‌صدا اعمال نمی‌شود */
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function decodePayload(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;

  if (s.startsWith('{') || s.startsWith('[')) {
    try { return JSON.parse(s); } catch {}
  }

  try {
    const dec = decodeURIComponent(s);
    if (dec.startsWith('{') || dec.startsWith('[')) {
      return JSON.parse(dec);
    }
  } catch {}

  return decodeBase64UrlToJson(s);
}

/* ── parse raw g=... format ── */
function parseRawGlosses(raw) {
  if (typeof raw !== 'string') return null;
  if (!raw.trim()) return null;

  /* split by | */
  let parts = raw.split('|');

  /* اگر + هنوز decode نشده بود (مثلاً URLSearchParams استفاده نشده) */
  parts = parts.map(x => String(x || '').replace(/\+/g, ' ').trim());

  /* اگر کاربر به‌جای + از _ استفاده کرده بود (احتیاط) */
  /* توجه: فقط اگر هیچ + یا فاصله‌ای در رشته نبود، _ را فاصله کنیم */
  if (!raw.includes('+') && raw.includes('_')) {
    parts = parts.map(x => x.replace(/_/g, ' ').trim());
  }

  return parts;
}

/* ── normalize ── */
function parseHashTarget() {
  const m = String(location.hash || '').match(/#\/quran\/(\d+)\/(\d+)/);
  if (!m) return null;
  return { surah: Number(m[1]), ayah: Number(m[2]) };
}

function normalizeFromObject(obj) {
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

function normalizeFromRawGlosses(glosses, sRaw, vRaw) {
  if (!Array.isArray(glosses) || !glosses.length) return null;

  let surah = Number(sRaw);
  let ayah = Number(vRaw);

  const h = parseHashTarget();
  if ((!Number.isFinite(surah) || surah <= 0) && h) surah = h.surah;
  if ((!Number.isFinite(ayah) || ayah <= 0) && h) ayah = h.ayah;

  if (!Number.isFinite(ayah) || ayah <= 0) return null;

  return {
    surah: Number.isFinite(surah) && surah > 0 ? surah : null,
    ayah,
    glosses: glosses.map(x => String(x == null ? '' : x).trim())
  };
}

/* ── خواندن پاسخ از URL فعلی ── */
export function getPendingExternalAnswer() {
  /* 1) پارامترهای اصلی location.search */
  try {
    const usp = new URLSearchParams(location.search);

    /* 1a) فرمت امن جدید: g / ds / glosses */
    for (const key of PARAM_KEYS_RAW) {
      if (usp.has(key)) {
        const glosses = parseRawGlosses(usp.get(key));
        const ans = normalizeFromRawGlosses(glosses, usp.get('s'), usp.get('v'));
        if (ans) return ans;
      }
    }

    /* 1b) فرمت قدیمی base64 / JSON */
    for (const key of PARAM_KEYS_B64) {
      if (!usp.has(key)) continue;
      const parsed = decodePayload(usp.get(key));
      const ans = normalizeFromObject(parsed);
      if (ans) return ans;
    }
  } catch {}

  /* 2) query داخل hash: #/quran/100/5?g=... */
  const h = String(location.hash || '');
  const qi = h.indexOf('?');
  if (qi !== -1) {
    try {
      const hq = new URLSearchParams(h.slice(qi + 1));

      for (const key of PARAM_KEYS_RAW) {
        if (hq.has(key)) {
          const glosses = parseRawGlosses(hq.get(key));
          const ans = normalizeFromRawGlosses(glosses, hq.get('s'), hq.get('v'));
          if (ans) return ans;
        }
      }

      for (const key of PARAM_KEYS_B64) {
        if (!hq.has(key)) continue;
        const parsed = decodePayload(hq.get(key));
        const ans = normalizeFromObject(parsed);
        if (ans) return ans;
      }
    } catch {}
  }

  /* 3) مسیر fallback: /110/<base64> یا /100/<base64> */
  try {
    const pm = String(location.pathname || '').match(/\/(110|100)\/([^/]+)\/?$/);
    if (pm) {
      const parsed = decodePayload(decodeURIComponent(pm[2]));
      const ans = normalizeFromObject(parsed);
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

    for (const key of [...PARAM_KEYS_RAW, ...PARAM_KEYS_B64, 's', 'v']) {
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
      for (const key of [...PARAM_KEYS_RAW, ...PARAM_KEYS_B64, 's', 'v']) hq.delete(key);
      const rest = hq.toString();
      hash = rest ? `${base}?${rest}` : base;
      changed = true;
    }

    if (!changed) return;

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
