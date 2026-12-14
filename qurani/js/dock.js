/* =========================================================================
   dock.js — bottom rail wiring. Icons only; no labels anywhere.
   ========================================================================= */

import { on, delegate } from './dom.js';

export function createDock(root, { onPrev, onNext, onToday }) {
  if (!root) return { setAtToday() {} };

  const todayBtn = root.querySelector('[data-action="today"]');

  delegate(root, 'click', '.dock__btn', (evt, btn) => {
    const action = btn.dataset.action;
    if (action === 'prev' && typeof onPrev === 'function') onPrev();
    if (action === 'next' && typeof onNext === 'function') onNext();
    if (action === 'today' && typeof onToday === 'function') onToday();
  });

  function setAtToday(atToday) {
    if (!todayBtn) return;
    todayBtn.dataset.atToday = atToday ? 'true' : 'false';
  }

  // Swipe navigation on touch.
  let startX = 0;
  let startY = 0;
  let tracking = false;

  on(document, 'touchstart', (evt) => {
    if (!evt.touches || evt.touches.length !== 1) return;
    if (evt.target.closest('.word') || evt.target.closest('.dock')) return;
    startX = evt.touches[0].clientX;
    startY = evt.touches[0].clientY;
    tracking = true;
  }, { passive: true });

  on(document, 'touchend', (evt) => {
    if (!tracking) return;
    tracking = false;
    const touch = evt.changedTouches && evt.changedTouches[0];
    if (!touch) return;

    const dx = touch.clientX - startX;
    const dy = touch.clientY - startY;

    if (Math.abs(dx) < 56) return;
    if (Math.abs(dy) > Math.abs(dx) * 0.7) return;

    // RTL Swipe logic: swiping right (positive dx) goes to Previous, 
    // swiping left (negative dx) goes to Next.
    if (dx > 0 && typeof onPrev === 'function') onPrev();
    if (dx < 0 && typeof onNext === 'function') onNext();
  }, { passive: true });

  return { setAtToday };
}
