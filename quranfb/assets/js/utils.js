/**
 * utils.js — DOM helpers, icons, digits, storage, toasts, misc.
 */

/* ------------------------------ DOM ------------------------------ */

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

/**
 * Tiny hyperscript helper.
 * el('div', { class: 'x', text: 'hi', on: { click: fn } }, child1, 'text')
 */
export function el(tag, props, ...children) {
  const node = document.createElement(tag);
  if (props && typeof props === 'object') {
    for (const [key, value] of Object.entries(props)) {
      if (value === null || value === undefined || value === false) continue;
      if (key === 'class') node.className = value;
      else if (key === 'text') node.textContent = String(value);
      else if (key === 'html') node.innerHTML = value;
      else if (key === 'dataset') Object.assign(node.dataset, value);
      else if (key === 'style' && typeof value === 'object') Object.assign(node.style, value);
      else if (key === 'on' && typeof value === 'object') {
        for (const [evt, fn] of Object.entries(value)) node.addEventListener(evt, fn);
      } else if (key === 'attrs' && typeof value === 'object') {
        for (const [attr, val] of Object.entries(value)) {
          if (val === null || val === undefined || val === false) continue;
          node.setAttribute(attr, val === true ? '' : String(val));
        }
      } else if (key in node && typeof value !== 'object') {
        try { node[key] = value; } catch { node.setAttribute(key, String(value)); }
      } else {
        node.setAttribute(key, String(value));
      }
    }
  }
  append(node, children);
  return node;
}

function append(node, children) {
  for (const child of children.flat(4)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
}

export function clear(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
  return node;
}

export function replace(node, ...children) {
  clear(node);
  append(node, children);
  return node;
}

/* ------------------------------ icons ------------------------------ */

const ICONS = {
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  share: '<circle cx="6" cy="12" r="2.4"/><circle cx="18" cy="6" r="2.4"/><circle cx="18" cy="18" r="2.4"/><path d="M8.2 10.9l7.6-3.8M8.2 13.1l7.6 3.8"/>',
  bookmark: '<path d="M6 4h12v16l-6-4-6 4z"/>',
  sparkles: '<path d="M12 3l1.7 4.6L18 9.3l-4.3 1.7L12 15.6l-1.7-4.6L6 9.3l4.3-1.7z"/><path d="M18.4 14.6l.8 2.1 2.1.8-2.1.8-.8 2.1-.8-2.1-2.1-.8 2.1-.8z"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.6-5.9M20 4v4.4h-4.4"/>',
  trash: '<path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  chevronUp: '<path d="M6 14l6-6 6 6"/>',
  chevronDown: '<path d="M6 10l6 6 6-6"/>',
  arrowUp: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  arrowDown: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  arrowStart: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  history: '<path d="M12 7v5l3 2"/><path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3 8.9M3 4v5h5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.6v.2"/>',
  warning: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17.2v.1"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z"/>',
  external: '<path d="M14 4h6v6M20 4l-8 8M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  wand: '<path d="M15 4l1.2 3L19 8l-2.8 1L15 12l-1.2-3L11 8l2.8-1zM9.5 9.5L4 15l2 2 5.5-5.5z"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
  play: '<path d="M8 5l11 7-11 7z"/>',
  gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.6v2.6M12 18.8v2.6M4.3 7.8l2.2 1.3M17.5 14.9l2.2 1.3M4.3 16.2l2.2-1.3M17.5 9.1l2.2-1.3"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>',
  save: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>',
  edit: '<path d="M4 20h4l10-10-4-4L4 16z"/><path d="M14 6l4 4"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  database: '<ellipse cx="12" cy="6" rx="7.5" ry="3"/><path d="M4.5 6v12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3V6M4.5 12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3"/>',
  key: '<circle cx="8" cy="15" r="4.2"/><path d="M11 12l8-8M16.5 6.5l1.8 1.8M19 4l1.8 1.8"/>',
  filter: '<path d="M4 6h16l-6 7v6l-4 2v-8z"/>',
};

export function icon(name, size = 20) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  if (size !== 20) { svg.setAttribute('width', size); svg.setAttribute('height', size); }
  svg.innerHTML = ICONS[name] || ICONS.info;
  return svg;
}

export function iconButton(name, { label, title, onClick, active = false, className = 'mini-btn' } = {}) {
  const btn = el('button', {
    class: className + (active ? ' is-on' : ''),
    type: 'button',
    'aria-label': label || title || name,
    title: title || label || '',
    on: onClick ? { click: onClick } : undefined,
  }, icon(name));
  return btn;
}

/* ------------------------------ text ------------------------------ */

const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function faNum(value) {
  return String(value).replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);
}

export function faNumFixed(value, digits = 0) {
  return faNum(Number(value).toFixed(digits));
}

export function pct(part, total) {
  if (!total) return '۰٪';
  return faNum(Math.round((part / total) * 100)) + '٪';
}

export function cap(text, max = 90) {
  const t = String(text || '').trim();
  return t.length > max ? t.slice(0, max - 1).trimEnd() + '…' : t;
}

export function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* ------------------------------ misc ------------------------------ */

export function debounce(fn, wait = 180) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

export function throttle(fn, wait = 200) {
  let last = 0;
  let timer;
  return (...args) => {
    const now = Date.now();
    const remaining = wait - (now - last);
    if (remaining <= 0) {
      clearTimeout(timer);
      last = now;
      fn(...args);
    } else if (!timer) {
      timer = setTimeout(() => {
        last = Date.now();
        timer = null;
        fn(...args);
      }, remaining);
    }
  };
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function timeAgo(iso) {
  if (!iso) return '';
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const diff = Math.max(0, Date.now() - then);
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'همین حالا';
  if (min < 60) return `${faNum(min)} دقیقه پیش`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${faNum(hours)} ساعت پیش`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${faNum(days)} روز پیش`;
  try {
    return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium' }).format(new Date(then));
  } catch {
    return new Date(then).toLocaleDateString();
  }
}

export function formatDate(iso) {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return new Date(iso).toLocaleString();
  }
}

/* ------------------------------ storage ------------------------------ */

const hasStorage = (() => {
  try {
    const k = '__qrn_probe__';
    localStorage.setItem(k, '1');
    localStorage.removeItem(k);
    return true;
  } catch {
    return false;
  }
})();

const memory = new Map();

export const storage = {
  get(key, fallback = null) {
    try {
      const raw = hasStorage ? localStorage.getItem(key) : memory.get(key);
      if (raw == null) return fallback;
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    const raw = JSON.stringify(value);
    try {
      if (hasStorage) localStorage.setItem(key, raw);
      else memory.set(key, raw);
      return true;
    } catch (err) {
      console.warn('[storage] write failed', err);
      return false;
    }
  },
  remove(key) {
    try {
      if (hasStorage) localStorage.removeItem(key);
      else memory.delete(key);
    } catch { /* ignore */ }
  },
  available: hasStorage,
};

/* ------------------------------ toasts ------------------------------ */

const TOAST_LIMIT = 4;

export function toast(message, options = {}) {
  const host = document.getElementById('toasts');
  if (!host) return () => {};
  const { type = 'info', timeout = 4200, action = null } = options;

  while (host.children.length >= TOAST_LIMIT) host.firstElementChild?.remove();

  const node = el('div', { class: `toast toast--${type}` },
    el('span', { class: 'toast__text', text: message }),
    action
      ? el('button', {
          class: 'toast__action',
          type: 'button',
          on: {
            click: () => {
              try { action.onClick?.(); } finally { dismiss(); }
            },
          },
        }, action.label)
      : null,
  );
  host.append(node);

  let timer = null;
  const dismiss = () => {
    clearTimeout(timer);
    if (!node.isConnected) return;
    node.classList.add('is-leaving');
    setTimeout(() => node.remove(), 220);
  };
  node.addEventListener('click', (event) => {
    if (event.target.closest('.toast__action')) return;
    dismiss();
  });
  timer = setTimeout(dismiss, timeout);
  return dismiss;
}

/* ------------------------------ clipboard ------------------------------ */

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = el('textarea', { style: { position: 'fixed', opacity: '0', top: '-1000px' } });
      area.value = text;
      document.body.append(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

export function downloadFile(filename, content, type = 'application/json') {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = el('a', { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ------------------------------ events ------------------------------ */

export const bus = new EventTarget();

export function emit(name, detail) {
  bus.dispatchEvent(new CustomEvent(name, { detail }));
}

export function on(name, handler) {
  bus.addEventListener(name, handler);
  return () => bus.removeEventListener(name, handler);
}
