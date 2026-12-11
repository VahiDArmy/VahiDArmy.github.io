/* =========================================================================
   utils.js — small, dependency-free helpers.
   ========================================================================= */

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export const lerp = (a, b, t) => a + (b - a) * t;

export const invLerp = (a, b, v) => (b - a === 0 ? 0 : (v - a) / (b - a));

export const mapRange = (v, a1, b1, a2, b2) =>
  lerp(a2, b2, clamp(invLerp(a1, b1, v), 0, 1));

export const round = (v, p = 2) => {
  const f = Math.pow(10, p);
  return Math.round(v * f) / f;
};

export const rand = (min, max) => min + Math.random() * (max - min);

export const randInt = (min, max) => Math.floor(rand(min, max + 1));

export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export const mod = (n, m) => ((n % m) + m) % m;

export const noop = () => {};

/* ---- DOM ---------------------------------------------------------------- */

export const qs = (sel, root = document) => root.querySelector(sel);

export const qsa = (sel, root = document) => Array.from(root.querySelectorAll(sel));

export function create(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k === 'html') node.innerHTML = v;
    else if (k === 'dataset') Object.assign(node.dataset, v);
    else if (k === 'style' && typeof v === 'object') Object.assign(node.style, v);
    else if (k.startsWith('on') && typeof v === 'function') {
      node.addEventListener(k.slice(2).toLowerCase(), v);
    } else node.setAttribute(k, v === true ? '' : v);
  }
  for (const child of [].concat(children)) {
    if (child == null) continue;
    node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return node;
}

export function clear(node) {
  while (node && node.firstChild) node.removeChild(node.firstChild);
}

export function on(target, type, handler, opts) {
  if (!target) return noop;
  target.addEventListener(type, handler, opts);
  return () => target.removeEventListener(type, handler, opts);
}

export function delegate(root, type, selector, handler, opts) {
  const listener = (evt) => {
    const match = evt.target.closest(selector);
    if (match && root.contains(match)) handler(evt, match);
  };
  root.addEventListener(type, listener, opts);
  return () => root.removeEventListener(type, listener, opts);
}

export function raf(fn) {
  let id = 0;
  const loop = (t) => {
    fn(t);
    id = requestAnimationFrame(loop);
  };
  id = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(id);
}

export function debounce(fn, wait = 120) {
  let timer = 0;
  return function debounced(...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), wait);
  };
}

export function throttle(fn, wait = 60) {
  let last = 0;
  let timer = 0;
  return function throttled(...args) {
    const now = Date.now();
    const remaining = wait - (now - last);
    if (remaining <= 0) {
      last = now;
      fn.apply(this, args);
    } else if (!timer) {
      timer = setTimeout(() => {
        timer = 0;
        last = Date.now();
        fn.apply(this, args);
      }, remaining);
    }
  };
}

export function nextFrame(fn) {
  requestAnimationFrame(() => requestAnimationFrame(fn));
}

export function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function once(target, type, opts) {
  return new Promise((resolve) => {
    target.addEventListener(type, resolve, { once: true, ...opts });
  });
}

/* ---- Motion preference -------------------------------------------------- */

export function prefersReducedMotion() {
  return (
    typeof matchMedia === 'function' &&
    matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function isTouch() {
  return (
    typeof matchMedia === 'function' &&
    matchMedia('(hover: none)').matches
  );
}

/* ---- Dates -------------------------------------------------------------- */

const MS_DAY = 86400000;

export function startOfDay(date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function daySerial(date = new Date()) {
  const d = startOfDay(date);
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / MS_DAY);
}

export function dateKey(date = new Date()) {
  const d = startOfDay(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function dateFromKey(key) {
  const [y, m, d] = String(key).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function serialToDate(serial) {
  return new Date(serial * MS_DAY);
}

/* ---- Numerals ----------------------------------------------------------- */

const AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function toArabicDigits(input) {
  return String(input).replace(/[0-9]/g, (d) => AR_DIGITS[Number(d)]);
}

export function padArabic(num, width = 3) {
  return toArabicDigits(String(num).padStart(width, '0'));
}

/* ---- Text --------------------------------------------------------------- */

export function splitArabicWords(text) {
  if (!text) return [];
  return String(text)
    .replace(/[\u064B-\u065F\u0670]/g, (m) => m) // keep diacritics
    .split(/\s+/)
    .filter(Boolean);
}

export function normalizeArabic(text) {
  return String(text || '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function truncate(text, max = 80) {
  const s = String(text || '');
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

/* ---- Geometry ----------------------------------------------------------- */

export function rectOf(el) {
  const r = el.getBoundingClientRect();
  return { top: r.top, left: r.left, width: r.width, height: r.height,
           right: r.right, bottom: r.bottom, cx: r.left + r.width / 2,
           cy: r.top + r.height / 2 };
}

export function viewport() {
  return {
    w: window.innerWidth,
    h: window.innerHeight,
    vw: window.innerWidth / 100,
    vh: window.innerHeight / 100,
  };
}

/* ---- Storage ------------------------------------------------------------ */

export function readJSON(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function readRaw(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeRaw(key, value) {
  try {
    localStorage.setItem(key, String(value));
    return true;
  } catch {
    return false;
  }
}

/* ---- Misc --------------------------------------------------------------- */

export function stableHash(str) {
  let h = 2166136261;
  const s = String(str);
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function uid(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function log(...args) {
  // Intentionally silent in production builds.
  if (typeof console !== 'undefined' && console.__debug) {
    console.log(...args);
  }
}
