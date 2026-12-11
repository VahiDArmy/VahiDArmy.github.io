import { CACHE } from './config.js';

export const clamp = (n, a, b) => Math.min(Math.max(n, a), b);
export const wait  = (ms) => new Promise(r => setTimeout(r, ms));
export const rand  = (a, b) => a + Math.random() * (b - a);
export const randInt = (a, b) => Math.floor(rand(a, b + 1));

export function debounce(fn, ms) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

export function prefersReducedMotion() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

export function toArabicDigits(input) {
  const map = '٠١٢٣٤٥٦٧٨٩';
  return String(input).replace(/[0-9]/g, d => map[+d]);
}

export function padArabic(n, width = 2) {
  return toArabicDigits(String(n).padStart(width, '0'));
}

export function readJSON(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
  catch { return fallback; }
}
export function writeJSON(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
}

export function daySerial(date = new Date()) {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
}

const TRANSLIT = {
  'ا':'a','أ':'a','إ':'i','آ':'ā','ٱ':'a','ب':'b','ت':'t','ث':'th',
  'ج':'j','ح':'ḥ','خ':'kh','د':'d','ذ':'dh','ر':'r','ز':'z','س':'s',
  'ش':'sh','ص':'ṣ','ض':'ḍ','ط':'ṭ','ظ':'ẓ','ع':'ʿ','غ':'gh','ف':'f',
  'ق':'q','ك':'k','ل':'l','م':'m','ن':'n','ه':'h','و':'w','ي':'y',
  'ى':'ā','ة':'h','ء':'ʾ','ئ':'ʾ','ؤ':'ʾ',
  'َ':'a','ُ':'u','ِ':'i','ً':'an','ٌ':'un','ٍ':'in','ْ':'','ّ':'','ٰ':'ā','ـ':'',
};

export function transliterateArabic(text) {
  let out = '';
  for (const ch of text) {
    if (TRANSLIT[ch] !== undefined) out += TRANSLIT[ch];
    else if (/\s/.test(ch)) out += ' ';
  }
  return out.trim();
}

// ---- Tiny DOM + store ----

export const el = (sel, root = document) => root.querySelector(sel);
export const els = (sel, root = document) => [...root.querySelectorAll(sel)];

export function on(target, event, handler, opts) {
  target.addEventListener(event, handler, opts);
  return () => target.removeEventListener(event, handler, opts);
}

export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c =>
    ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
}

export function createStore(initial = {}) {
  let state = { ...initial };
  const subs = new Set();
  return {
    get: () => state,
    set(patch) {
      const keys = Object.keys(patch);
      const prev = state;
      state = { ...state, ...patch };
      const changed = { keys, prev };
      subs.forEach(fn => fn(state, changed));
    },
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
  };
}

export const store = createStore({});
