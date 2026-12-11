/* =========================================================================
   dom.js — cached element registry + DOM helpers shared across modules.
   Re-exports on/delegate from utils so consumers have a single import site.
   ========================================================================= */

import { qs, clear, create } from './utils.js';

const cache = new Map();

export function el(selector) {
  if (cache.has(selector)) {
    const node = cache.get(selector);
    if (node && node.isConnected) return node;
    cache.delete(selector);
  }
  const node = qs(selector);
  if (node) cache.set(selector, node);
  return node;
}

export function els(selector) {
  return Array.from(document.querySelectorAll(selector));
}

// Re-export the event helpers so modules can import everything DOM-related
// from one place. Without `on` and `delegate` here, every consumer that
// imports them from './dom.js' fails to resolve at module-load time.
export { clear, create, on, delegate } from './utils.js';

export function setText(node, text) {
  if (!node) return;
  const value = text == null ? '' : String(text);
  if (node.textContent !== value) node.textContent = value;
}

export function setAttr(node, name, value) {
  if (!node) return;
  if (value === null || value === undefined || value === false) {
    node.removeAttribute(name);
  } else {
    node.setAttribute(name, value === true ? '' : String(value));
  }
}

export function toggleClass(node, name, force) {
  if (!node) return;
  if (force === undefined) node.classList.toggle(name);
  else node.classList.toggle(name, !!force);
}

export function setData(node, key, value) {
  if (!node) return;
  if (value === null || value === undefined) delete node.dataset[key];
  else node.dataset[key] = String(value);
}

export function setVar(node, name, value) {
  if (!node) return;
  node.style.setProperty(name, value);
}

export function appendChildren(node, children) {
  if (!node) return;
  for (const child of [].concat(children)) {
    if (child) node.appendChild(child);
  }
}

export function replaceChildren(node, children) {
  if (!node) return;
  clear(node);
  appendChildren(node, children);
}

export function createFragment(children) {
  const frag = document.createDocumentFragment();
  for (const child of [].concat(children)) if (child) frag.appendChild(child);
  return frag;
}

export function svgIcon(pathData, opts = {}) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', opts.viewBox || '0 0 24 24');
  svg.setAttribute('width', opts.width || 18);
  svg.setAttribute('height', opts.height || 18);
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', opts.strokeWidth || 1.3);
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', pathData);
  svg.appendChild(path);
  return svg;
}

export function measureAsync(node) {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      resolve(node ? node.getBoundingClientRect() : null);
    });
  });
}

export function isVisible(node) {
  if (!node) return false;
  const r = node.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight;
}
