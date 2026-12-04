/* =========================================================================
   ui.js — tiny rendering helpers shared by every view
   ========================================================================= */

const HTML_ESCAPES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
};

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);
}

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

export function toFa(value) {
  return String(value ?? '').replace(/[0-9]/g, (d) => FA_DIGITS[Number(d)]);
}

export function faNumber(value) {
  return toFa(Number(value).toLocaleString('en-US'));
}

/* ---- icons ------------------------------------------------------------ */

const ICONS = {
  home: '<path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1Z"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v15H6.5A2.5 2.5 0 0 0 4 20.5Z"/><path d="M4 5.5v15"/><path d="M8 7.5h7"/>',
  bookmark: '<path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1Z"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6h.09A1.7 1.7 0 0 0 10 3.05V3a2 2 0 1 1 4 0v.09A1.7 1.7 0 0 0 15 4.6a1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9v.09a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1Z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z"/>',
  sparkles: '<path d="M12 3l1.7 4.3L18 9l-4.3 1.7L12 15l-1.7-4.3L6 9l4.3-1.7Z"/><path d="M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8Z"/><path d="M5 14.5l.6 1.5 1.5.6-1.5.6L5 18.7l-.6-1.5L2.9 16.6l1.5-.6Z"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  check: '<path d="m4.5 12.5 5 5L20 7"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 5.5A2.5 2.5 0 0 0 12.5 3H6a3 3 0 0 0-3 3v6.5A2.5 2.5 0 0 0 5.5 15"/>',
  trash: '<path d="M4 7h16"/><path d="M9.5 7V5.5A1.5 1.5 0 0 1 11 4h2a1.5 1.5 0 0 1 1.5 1.5V7"/><path d="M6.5 7l.8 12a2 2 0 0 0 2 1.9h5.4a2 2 0 0 0 2-1.9l.8-12"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 6"/><path d="M20 4v7h-7"/>',
  chevronRight: '<path d="m9 5 7 7-7 7"/>',
  chevronLeft: '<path d="m15 5-7 7 7 7"/>',
  arrowLeft: '<path d="M20 12H4"/><path d="m10 6-6 6 6 6"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9"/><path d="m16 4 4 4"/><path d="m14 6 4 4"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 8l-4 4 4 4"/><path d="M6 12h9"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6.5 7.6 5.6a1.5 1.5 0 0 0 1.8 0l7.6-5.6"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a15 15 0 0 1 0 18a15 15 0 0 1 0-18Z"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 16 9 5 9-5"/>',
  minus: '<path d="M5 12h14"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  type: '<path d="M4 6h16"/><path d="M12 6v14"/><path d="M8 20h8"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><path d="M12 7.5h.01"/>',
  download: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M4 20h16"/>',
  pin: '<circle cx="12" cy="10" r="3.2"/><path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11Z"/>',
  spark: '<path d="M12 2.5 14.4 9l6.6 2.4L14.4 14 12 20.5 9.6 14 3 11.4 9.6 9Z"/>'
};

export function icon(name, cls = '') {
  const body = ICONS[name] ?? '';
  return `<svg class="ico${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
}

/* ---- toasts ----------------------------------------------------------- */

export function toast(message, kind = 'info', ms = 3400) {
  const host = document.getElementById('toasts');
  if (!host) return;
  const el = document.createElement('div');
  el.className = `toast toast--${kind}`;
  el.innerHTML = `<span class="toast__dot"></span><span class="toast__text">${esc(message)}</span>`;
  host.appendChild(el);
  requestAnimationFrame(() => el.classList.add('is-in'));
  window.setTimeout(() => {
    el.classList.remove('is-in');
    window.setTimeout(() => el.remove(), 280);
  }, ms);
}

/* ---- overlay / sheet -------------------------------------------------- */

let overlayEl = null;
let lastFocus = null;

export function openSheet({ title = '', html = '', size = 'normal', onMount } = {}) {
  closeSheet();
  lastFocus = document.activeElement;
  const root = document.getElementById('overlay-root');
  overlayEl = document.createElement('div');
  overlayEl.className = 'overlay';
  overlayEl.innerHTML = `
    <div class="overlay__backdrop" data-close="1"></div>
    <section class="sheet sheet--${esc(size)}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <header class="sheet__head">
        <h2 class="sheet__title">${esc(title)}</h2>
        <button class="iconbtn" type="button" data-close="1" aria-label="بستن">${icon('close')}</button>
      </header>
      <div class="sheet__body">${html}</div>
    </section>`;
  root.appendChild(overlayEl);
  requestAnimationFrame(() => overlayEl?.classList.add('is-open'));
  document.body.classList.add('no-scroll');
  overlayEl.addEventListener('click', (event) => {
    if (event.target.closest('[data-close]')) closeSheet();
  });
  onMount?.(overlayEl);
  return overlayEl;
}

export function closeSheet() {
  if (!overlayEl) return;
  const el = overlayEl;
  overlayEl = null;
  el.classList.remove('is-open');
  document.body.classList.remove('no-scroll');
  window.setTimeout(() => el.remove(), 240);
  if (lastFocus && typeof lastFocus.focus === 'function' && document.contains(lastFocus)) {
    try { lastFocus.focus({ preventScroll: true }); } catch { /* ignore */ }
  }
  lastFocus = null;
}

export function isSheetOpen() {
  return Boolean(overlayEl);
}

/* ---- popover (compact, anchored, no backdrop) ------------------------- */

let popoverEl = null;
let popoverAnchor = null;
let popoverFx = null;
let popoverPrefer = 'below';

function placePopover() {
  if (!popoverEl) return;
  const anchor = popoverAnchor;
  if (!anchor || !document.contains(anchor)) {
    closePopover();
    return;
  }

  const pad = 10;
  const gap = 9;
  const rect = anchor.getBoundingClientRect();
  const box = popoverEl.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  if (rect.bottom < 0 || rect.top > vh) {
    closePopover();
    return;
  }

  const topbar = document.querySelector('.topbar');
  const tabbar = document.querySelector('.tabbar');
  const topGuard = pad + (topbar ? topbar.getBoundingClientRect().height : 0);
  const bottomGuard = pad + (tabbar && tabbar.getBoundingClientRect().height > 0
    ? tabbar.getBoundingClientRect().height
    : 0);

  let left = rect.left + rect.width / 2 - box.width / 2;
  left = Math.max(pad, Math.min(left, vw - box.width - pad));

  const roomAbove = rect.top - box.height - gap >= topGuard;
  const roomBelow = rect.bottom + box.height + gap <= vh - bottomGuard;

  let top = rect.bottom + gap;
  let above = false;
  if (popoverPrefer === 'above' ? roomAbove : !roomBelow) {
    if (roomAbove) {
      top = rect.top - box.height - gap;
      above = true;
    } else {
      top = Math.max(topGuard, vh - bottomGuard - box.height);
    }
  } else if (!roomBelow) {
    top = Math.min(top, Math.max(topGuard, vh - bottomGuard - box.height));
  }

  popoverEl.style.left = `${Math.round(left)}px`;
  popoverEl.style.top = `${Math.round(top)}px`;
  popoverEl.style.setProperty('--arrow', `${Math.round(rect.left + rect.width / 2 - left)}px`);
  popoverEl.classList.toggle('is-above', above);
}

export function openPopover({ anchor, html = '', prefer = 'below', onMount, onClose } = {}) {
  const toggle = Boolean(popoverEl && popoverAnchor === anchor);
  closePopover();
  if (!anchor || toggle) return null;

  popoverAnchor = anchor;
  popoverPrefer = prefer === 'above' ? 'above' : 'below';
  const el = document.createElement('div');
  el.className = 'popover';
  el.innerHTML = `<div class="popover__card" role="dialog">${html}</div>`;
  document.body.appendChild(el);
  popoverEl = el;
  placePopover();
  requestAnimationFrame(() => el.classList.add('is-open'));

  let raf = 0;
  const onFrame = () => {
    if (raf) return;
    raf = window.requestAnimationFrame(() => {
      raf = 0;
      placePopover();
    });
  };
  const onPointerDown = (event) => {
    if (el.contains(event.target)) return;
    if (anchor.contains(event.target)) return;
    closePopover();
  };
  const onKeyDown = (event) => {
    if (event.key === 'Escape') closePopover();
  };

  document.addEventListener('pointerdown', onPointerDown, true);
  document.addEventListener('keydown', onKeyDown);
  window.addEventListener('scroll', onFrame, { passive: true, capture: true });
  window.addEventListener('resize', onFrame);

  popoverFx = { onPointerDown, onKeyDown, onFrame, onClose, stop: () => window.cancelAnimationFrame(raf) };
  onMount?.(el);
  return el;
}

export function reflowPopover() {
  placePopover();
}

export function closePopover() {
  if (!popoverEl) return;
  const el = popoverEl;
  const fx = popoverFx;
  popoverEl = null;
  popoverAnchor = null;
  popoverFx = null;
  if (fx) {
    document.removeEventListener('pointerdown', fx.onPointerDown, true);
    document.removeEventListener('keydown', fx.onKeyDown);
    window.removeEventListener('scroll', fx.onFrame, true);
    window.removeEventListener('resize', fx.onFrame);
    fx.stop();
  }
  el.classList.remove('is-open');
  window.setTimeout(() => el.remove(), 180);
  fx?.onClose?.();
}

/* ---- primitives ------------------------------------------------------- */

export function skeleton(lines = 3) {
  return `<div class="skeleton">${Array.from({ length: lines }, (_, i) =>
    `<span class="skeleton__line" style="width:${92 - i * 11}%"></span>`).join('')}</div>`;
}

export function emptyState({ iconName = 'info', title, text, action = '' }) {
  return `<div class="empty">
    <span class="empty__icon">${icon(iconName)}</span>
    <h3 class="empty__title">${esc(title)}</h3>
    ${text ? `<p class="empty__text">${esc(text)}</p>` : ''}
    ${action}
  </div>`;
}

export function divider(ornament = true) {
  return `<div class="divider${ornament ? ' divider--ornament' : ''}" aria-hidden="true">
    <span class="divider__line"></span>
    ${ornament ? '<span class="divider__star"></span>' : ''}
    <span class="divider__line"></span>
  </div>`;
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

export function debounce(fn, wait = 220) {
  let timer = 0;
  return (...args) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => fn(...args), wait);
  };
}

export function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}
