/* =========================================================================
   popup.js — the tiny gloss box. Position, flip, clamp, hide.
   ========================================================================= */

import { LIMITS, TIMING } from './config.js';
import { clamp, rectOf, viewport } from './utils.js';

export function createPopup(root, arrowEl, tlEl, trEl) {
  if (!root) return { show() {}, hide() {}, isOpen: () => false };

  let anchorEl = null;
  let open = false;
  let hideTimer = 0;

  function measure() {
    // Temporarily make visible-but-transparent to measure real size.
    const prevVisibility = root.style.visibility;
    const prevOpacity = root.style.opacity;
    root.style.visibility = 'hidden';
    root.style.opacity = '0';
    root.hidden = false;
    const r = root.getBoundingClientRect();
    root.style.visibility = prevVisibility;
    root.style.opacity = prevOpacity;
    return r;
  }

  function place(anchor) {
    const a = rectOf(anchor);
    const vp = viewport();
    const box = root.getBoundingClientRect();
    const bw = box.width || 120;
    const bh = box.height || 44;

    const gap = LIMITS.POPUP_GAP;
    const pad = LIMITS.POPUP_EDGE_PAD;

    let above = true;
    let top = a.top - bh - gap;
    if (top < pad) {
      above = false;
      top = a.bottom + gap;
    }

    if (top + bh > vp.h - pad) {
      top = Math.max(pad, vp.h - bh - pad);
    }

    let left = a.cx - bw / 2;
    let clamped = false;
    if (left < pad) {
      left = pad;
      clamped = true;
    }
    if (left + bw > vp.w - pad) {
      left = vp.w - bw - pad;
      clamped = true;
    }

    root.style.left = `${Math.round(left)}px`;
    root.style.top = `${Math.round(top)}px`;
    root.classList.toggle('is-above', above);
    root.classList.toggle('is-below', !above);
    root.classList.toggle('is-clamped', clamped);

    if (arrowEl) {
      const arrowX = clamp(a.cx - left, 12, bw - 12);
      arrowEl.style.left = `${Math.round(arrowX)}px`;
    }
  }

  function show(payload, anchor) {
    if (!anchor) return;
    clearTimeout(hideTimer);
    anchorEl = anchor;

    if (tlEl) tlEl.textContent = payload.tl || '';
    if (trEl) trEl.textContent = payload.tr || '';

    if (!payload.tr && !payload.tl) {
      hide();
      return;
    }

    root.hidden = false;
    root.classList.remove('is-visible');

    // Force reflow so the measure pass sees the new content.
    void root.offsetWidth;

    measure();
    place(anchor);

    requestAnimationFrame(() => {
      root.classList.add('is-visible');
      place(anchor);
    });

    open = true;
  }

  function hide(immediate = false) {
    if (!open && root.hidden) return;
    open = false;
    anchorEl = null;
    root.classList.remove('is-visible');
    clearTimeout(hideTimer);
    const delay = immediate ? 0 : TIMING.POPUP_HIDE;
    hideTimer = setTimeout(() => {
      if (!open) root.hidden = true;
    }, delay);
  }

  function reposition() {
    if (!open || !anchorEl || !anchorEl.isConnected) {
      if (open) hide(true);
      return;
    }
    place(anchorEl);
  }

  return {
    show,
    hide,
    reposition,
    isOpen: () => open,
    getAnchor: () => anchorEl,
  };
}
