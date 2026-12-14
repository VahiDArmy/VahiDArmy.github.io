/* =========================================================================
   share.js — decode a section from the location.
   Accepts three forms, in priority order:

   1) ?p=<payload>        from 404.html redirect (path-based shares)
   2) ?ar=<words>         direct query form
   3) /<base>/<payload>   raw path (when a host serves index.html for it)

   Payload shape (all forms): comma-separated Arabic words in reading order.
   Glosses: comma-separated, same order, in ?fa=; spaces inside a gloss are
   written as `+` (URLSearchParams turns them back into spaces on read).
   ========================================================================= */

import { normalizeArabic } from './utils.js';

const MAX_WORDS = 600;
const MAX_CHARS = 24000;

const ARABIC_RE =
  /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

function splitList(raw) {
  if (!raw) return [];
  return raw
    .split(',')
    .map((part) => normalizeArabic(part))
    .filter(Boolean);
}

function looksArabic(str) {
  return typeof str === 'string' && ARABIC_RE.test(str);
}

function extractPayloadFromPath(pathname) {
  // Strip leading/trailing slashes.
  const trimmed = String(pathname || '').replace(/^\/+|\/+$/g, '');
  const segments = trimmed.split('/');
  if (segments.length < 2) return '';
  // Everything after the first segment (the repo name) is the payload.
  const payload = segments.slice(1).join('/');
  if (!payload) return '';
  if (payload.endsWith('.html')) return '';
  if (payload.indexOf('/') !== -1) return '';
  let decoded = payload;
  try { decoded = decodeURIComponent(payload); } catch { /* keep as-is */ }
  if (!looksArabic(decoded)) return '';
  return decoded;
}

export function decodeShareFromLocation(search, pathname) {
  const qs =
    typeof search === 'string'
      ? search
      : typeof window !== 'undefined'
        ? window.location.search
        : '';

  const path =
    typeof pathname === 'string'
      ? pathname
      : typeof window !== 'undefined'
        ? window.location.pathname
        : '';

  let params;
  try {
    params = new URLSearchParams(qs || '');
  } catch {
    return null;
  }

  let arRaw = params.get('p') || params.get('ar') || '';
  if (!arRaw) arRaw = extractPayloadFromPath(path);
  if (!arRaw) return null;
  if (arRaw.length > MAX_CHARS) return null;

  const arList = splitList(arRaw);
  if (!arList.length || arList.length > MAX_WORDS) return null;

  const faRaw = params.get('fa') || '';
  if (faRaw.length > MAX_CHARS) return null;
  const faList = splitList(faRaw);

  const words = arList.map((ar, i) => ({
    ar,
    tr: faList[i] || '',
    tl: '',
    i,
  }));

  const arabic = words.map((w) => w.ar).join(' ');
  const translation = words
    .map((w) => w.tr)
    .filter(Boolean)
    .join(' ');

  return {
    id: 'shared',
    index: 0,
    sectionId: null,
    surah: null,
    ayah: null,
    surahName: '',
    arabic,
    translation,
    transliteration: '',
    words,
  };
}
