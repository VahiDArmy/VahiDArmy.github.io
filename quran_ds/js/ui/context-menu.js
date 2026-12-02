
```js
import { el, icon, on } from '../utils/dom.js';

let menuEl = null;
let currentItems = [];
let onCloseHandler = null;
let open = false;
let cleanupFns = [];

function ensureMenuEl() {
  if (menuEl) return menuEl;
  menuEl = document.getElementById('context-menu');
  if (!menuEl) {
    menuEl = el('div', { id: 'context-menu', class: 'ctx-menu', role: 'menu', hidden: true });
    document.body.appendChild(menuEl);
  }
  return menuEl;
}

function buildItem(item, close) {
  if (item == null || item === false) return null;
  if (item === '-' || item.type === 'separator') {
    return el('hr', { class: 'ctx-menu__sep' });
  }
  if (item.type === 'header') {
    return el('div', { class: 'ctx-menu__header' }, item.label || '');
  }

  const isDanger = item.danger ? ' ctx-menu__item--danger' : '';
  const node = el(
    'button',
    {
      class: `ctx-menu__item${isDanger}`,
      type: 'button',
      role: 'menuitem',
      disabled: item.disabled === true,
      onClick: (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (item.disabled) return;
        close();
        try { item.onClick && item.onClick(); } catch (err) { console.error(err); }
      },
    },
    item.icon
      ? el('span', { class: 'ctx-menu__icon' }, typeof item.icon === 'string' ? icon(item.icon, 18) : item.icon)
      : null,
    el('span', { class: 'ctx-menu__label' }, item.label || ''),
    item.kbd ? el('span', { class: 'ctx-menu__kbd' }, item.kbd) : null,
    item.trailing || null
  );

  if (item.sub) {
    return el('div', { class: 'ctx-menu__group' }, node, el('div', { class: 'ctx-menu__sub' }, item.sub));
  }
  return node;
}

function positionMenu(menu, x, y) {
  menu.style.visibility = 'hidden';
  menu.hidden = false;
  const rect = menu.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const margin = 8;

  let left = x;
  let top = y;

  if (left + rect.width + margin > vw) left = Math.max(margin, x - rect.width);
  if (left < margin) left = margin;
  if (top + rect.height + margin > vh) top = Math.max(margin, y - rect.height);
  if (top < margin) top = margin;

  menu.style.left = `${Math.round(left)}px`;
  menu.style.top = `${Math.round(top)}px`;
  menu.style.visibility = '';
}

export function showContextMenu(x, y, items, { onClose = null } = {}) {
  const menu = ensureMenuEl();
  hideContextMenu({ silent: true });

  currentItems = items;
  onCloseHandler = onClose;
  open = true;

  const close = () => hideContextMenu();

  const frag = document.createDocumentFragment();
  for (const item of items) {
    const node = buildItem(item, close);
    if (node) frag.appendChild(node);
  }
  menu.replaceChildren(frag);

  const isMobile = window.matchMedia('(max-width: 600px)').matches;
  if (isMobile) {
    menu.style.left = '';
    menu.style.top = '';
    menu.hidden = false;
  } else {
    positionMenu(menu, x, y);
  }

  const offDoc = on(document, 'pointerdown', (e) => {
    if (!menu.contains(e.target)) close();
  }, { capture: true });
  const offKey = on(document, 'keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const focusable = Array.from(menu.querySelectorAll('button:not([disabled])'));
      if (!focusable.length) return;
      const idx = focusable.indexOf(document.activeElement);
      let next = idx;
      if (e.key === 'ArrowDown') next = idx < 0 ? 0 : (idx + 1) % focusable.length;
      else next = idx <= 0 ? focusable.length - 1 : idx - 1;
      focusable[next].focus();
      e.preventDefault();
    }
  });
  const offScroll = on(window, 'scroll', () => { if (!isMobile) close(); }, { passive: true, capture: true });
  const offResize = on(window, 'resize', () => close());

  cleanupFns = [offDoc, offKey, offScroll, offResize];

  const focusable = menu.querySelector('button:not([disabled])');
  if (focusable) setTimeout(() => focusable.focus(), 20);

  return { close };
}

export function hideContextMenu({ silent = false } = {}) {
  if (!open) return;
  open = false;
  for (const fn of cleanupFns) { try { fn(); } catch {} }
  cleanupFns = [];
  if (menuEl) {
    menuEl.hidden = true;
    menuEl.replaceChildren();
  }
  const handler = onCloseHandler;
  onCloseHandler = null;
  currentItems = [];
  if (!silent && handler) {
    try { handler(); } catch (err) { console.error(err); }
  }
}

export function isContextMenuOpen() {
  return open;
}
