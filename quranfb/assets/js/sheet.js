/**
 * sheet.js — bottom-sheet / dialog primitive used by every panel.
 */
import { el, icon, $ } from './utils.js';

const layer = () => document.getElementById('sheet-layer');

let activeSheet = null;
const dialogs = [];
let lastFocused = null;

function lock() {
  if (!lastFocused) lastFocused = document.activeElement;
}

function unlockIfEmpty() {
  const host = layer();
  if (!host) return;
  const empty = !activeSheet && !dialogs.length;
  host.hidden = empty;
  if (empty && lastFocused && document.contains(lastFocused)) {
    try { lastFocused.focus({ preventScroll: true }); } catch { /* ignore */ }
    lastFocused = null;
  }
}

/**
 * @param {{title:string, sub?:Node|string, body:Node|Node[], foot?:Node|Node[],
 *          wide?:boolean, side?:boolean, onClose?:Function, closable?:boolean}} options
 */
export function openSheet(options) {
  const host = layer();
  if (!host) return null;
  lock();
  closeSheet({ silent: true });

  const {
    title,
    sub = null,
    body,
    foot = null,
    wide = false,
    closable = true,
    onClose = null,
  } = options;

  const bodyEl = el('div', { class: 'sheet__body' });
  const footEl = el('div', { class: 'sheet__foot' });
  const titleEl = el('h2', { class: 'sheet__title', text: title || '' });
  const subEl = el('div', { class: 'sheet__sub' });

  if (body) bodyEl.append(...(Array.isArray(body) ? body : [body]));
  if (foot) footEl.append(...(Array.isArray(foot) ? foot : [foot]));
  if (sub) subEl.append(...(Array.isArray(sub) ? sub : [sub]));

  const closeBtn = closable
    ? el('button', {
        class: 'sheet__close',
        type: 'button',
        'aria-label': 'بستن',
        on: { click: () => closeSheet() },
      }, icon('close'))
    : null;

  const head = el('div', { class: 'sheet__head' },
    el('div', { class: 'sheet__titles' }, titleEl, subEl),
    closeBtn,
  );

  const sheet = el('div', {
    class: 'sheet' + (wide ? ' sheet--wide' : ''),
    role: 'dialog',
    'aria-modal': 'true',
    'aria-label': title || 'پنل',
  }, el('div', { class: 'sheet__grip' }), head, bodyEl, foot ? footEl : null);

  const backdrop = el('div', {
    class: 'sheet-backdrop',
    on: { click: () => closable && closeSheet() },
  });

  host.hidden = false;
  host.setAttribute('data-open', 'true');
  host.append(backdrop, sheet);

  activeSheet = { sheet, backdrop, onClose, titleEl, subEl, bodyEl, footEl, closable };

  const focusTarget = sheet.querySelector('input, textarea, button.btn--primary, button');
  if (focusTarget) setTimeout(() => { try { focusTarget.focus({ preventScroll: true }); } catch { /* ignore */ } }, 60);

  return {
    root: sheet,
    body: bodyEl,
    foot: footEl,
    setTitle(text) { titleEl.textContent = text; },
    setSub(node) { subEl.replaceChildren(...(Array.isArray(node) ? node : node ? [node] : [])); },
    setFoot(node) {
      footEl.replaceChildren(...(Array.isArray(node) ? node : node ? [node] : []));
      if (!footEl.isConnected && node) sheet.append(footEl);
    },
    setBody(node) { bodyEl.replaceChildren(...(Array.isArray(node) ? node : [node])); },
    close() { closeSheet(); },
  };
}

export function closeSheet({ silent = false } = {}) {
  const host = layer();
  const current = activeSheet;
  if (!current) { unlockIfEmpty(); return; }
  activeSheet = null;
  current.sheet.style.animation = 'none';
  current.sheet.style.transform = 'translateY(18px)';
  current.sheet.style.opacity = '0';
  current.backdrop.style.opacity = '0';
  current.sheet.style.transition = 'transform 160ms ease, opacity 160ms ease';
  setTimeout(() => {
    current.sheet.remove();
    current.backdrop.remove();
  }, 150);
  if (host) host.removeAttribute('data-open');
  if (!silent) {
    try { current.onClose?.(); } catch (err) { console.error(err); }
  }
  unlockIfEmpty();
}

export function isSheetOpen() {
  return Boolean(activeSheet);
}

export function refreshSheetFoot() {
  return activeSheet?.footEl || null;
}

/**
 * Small modal dialog above the sheet. Resolves true on confirm.
 * @returns {Promise<boolean>}
 */
export function openDialog({
  title,
  message,
  confirmLabel = 'تأیید',
  cancelLabel = 'انصراف',
  danger = false,
}) {
  const host = layer();
  if (!host) return Promise.resolve(false);
  lock();
  host.hidden = false;

  return new Promise((resolve) => {
    const finish = (value) => {
      overlay.remove();
      const index = dialogs.indexOf(entry);
      if (index >= 0) dialogs.splice(index, 1);
      unlockIfEmpty();
      resolve(value);
    };

    const body = el('div', { class: 'sheet__body' }, el('p', { text: message }));
    const entry = { close: () => finish(false) };

    const sheet = el('div', {
      class: 'sheet sheet--narrow',
      role: 'alertdialog',
      'aria-modal': 'true',
      'aria-label': title || 'تأیید',
      style: { width: 'min(420px, 100%)', marginBottom: '0' },
    },
    el('div', { class: 'sheet__head' }, el('div', { class: 'sheet__titles' }, el('h2', { class: 'sheet__title', text: title }))),
    body,
    el('div', { class: 'sheet__foot' },
      el('button', {
        class: 'btn ' + (danger ? 'btn--danger' : 'btn--primary'),
        type: 'button',
        on: { click: () => finish(true) },
      }, confirmLabel),
      el('button', {
        class: 'btn btn--ghost',
        type: 'button',
        on: { click: () => finish(false) },
      }, cancelLabel),
    ),
    );

    const overlay = el('div', {
      style: {
        position: 'absolute', inset: '0', display: 'flex', alignItems: 'center',
        justifyContent: 'center', padding: '16px', background: 'var(--overlay)',
        backdropFilter: 'blur(3px)', pointerEvents: 'auto', zIndex: '5',
      },
      on: {
        click: (event) => { if (event.target === overlay) finish(false); },
      },
    }, sheet);

    dialogs.push(entry);
    host.append(overlay);
    setTimeout(() => sheet.querySelector('button')?.focus(), 40);
  });
}

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (dialogs.length) {
    event.preventDefault();
    dialogs[dialogs.length - 1].close();
    return;
  }
  if (activeSheet?.closable) {
    event.preventDefault();
    closeSheet();
  }
});
