/* =========================================================================
   translation.js — collapsed-by-default gloss. No labels, just a chevron.
   ========================================================================= */

import { on } from './dom.js';
import { nextFrame } from './utils.js';

export function createTranslationView(root, toggleBtn, textEl) {
  if (!root) return { setText() {}, open() {}, close() {}, toggle() {}, isOpen: () => false };

  let open = false;
  let currentText = '';

  function sync() {
    root.dataset.open = open ? 'true' : 'false';
    if (toggleBtn) toggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  function setText(text) {
    currentText = text || '';
    if (!textEl) return;
    textEl.textContent = currentText;
    if (!currentText) {
      close(true);
    }
  }

  function openPanel(silent = false) {
    if (open) return;
    open = true;
    if (!silent) nextFrame(() => {});
    sync();
  }

  function closePanel(immediate = false) {
    if (!open) return;
    open = false;
    sync();
    if (immediate && textEl) {
      textEl.style.transition = 'none';
      void textEl.offsetWidth;
      textEl.style.transition = '';
    }
  }

  function toggle() {
    if (open) closePanel();
    else openPanel();
  }

  if (toggleBtn) {
    on(toggleBtn, 'click', (evt) => {
      evt.preventDefault();
      toggle();
    });
  }

  sync();

  return {
    setText,
    open: openPanel,
    close: closePanel,
    toggle,
    isOpen: () => open,
    getText: () => currentText,
  };
}
