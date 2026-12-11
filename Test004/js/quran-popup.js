/* =========================================================================
   quran-popup.js — word gloss popup with translate / approve / edit.
   Positioning logic mirrors the original popup.js.
   The selected Arabic word is NOT repeated here (it's visible in the verse).
   Action buttons are icon-only (aria-label + title carry the meaning).
   ========================================================================= */

import { LIMITS, TIMING } from './quran-config.js';
import { clamp, rectOf, viewport } from './utils.js';

/* ---- Icons -------------------------------------------------------------- */
function iconWand() {
  return '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'
    + '<path d="M15 4V2M15 10V8M11 6h2M19 6h-2"/>'
    + '<path d="M18 13l-8.5 8.5a2.12 2.12 0 0 1-3-3L15 10"/>'
    + '</svg>';
}
function iconCheck() {
  return '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'
    + '<polyline points="20 6 9 17 4 12"/>'
    + '</svg>';
}
function iconPencil() {
  return '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'
    + '<path d="M12 20h9"/>'
    + '<path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/>'
    + '</svg>';
}
function iconX() {
  return '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'
    + '<line x1="18" y1="6" x2="6" y2="18"/>'
    + '<line x1="6" y1="6" x2="18" y2="18"/>'
    + '</svg>';
}

export function createQuranPopup({
  popupEl, arrowEl, tlEl, trEl, actionsEl,
}, {
  onTranslateAyah, onApprove, onEdit,
}) {
  if (!popupEl) return { show() {}, hide() {}, reposition() {}, isOpen: () => false, update() {} };

  let anchorEl = null;
  let open = false;
  let hideTimer = 0;
  let state = 'preview'; // preview | translating | editing | error
  let payload = null;
  let errorMsg = '';

  function place() {
    if (!anchorEl || !anchorEl.isConnected) return;
    const a = rectOf(anchorEl);
    const vp = viewport();
    const box = popupEl.getBoundingClientRect();
    const bw = box.width || 140;
    const bh = box.height || 48;

    const gap = LIMITS.POPUP_GAP;
    const pad = LIMITS.POPUP_EDGE_PAD;

    let above = true;
    let top = a.top - bh - gap;
    if (top < pad) {
      above = false;
      top = a.bottom + gap;
    }
    if (top + bh > vp.h - pad) top = Math.max(pad, vp.h - bh - pad);

    let left = a.cx - bw / 2;
    let clamped = false;
    if (left < pad) { left = pad; clamped = true; }
    if (left + bw > vp.w - pad) { left = vp.w - bw - pad; clamped = true; }

    popupEl.style.left = `${Math.round(left)}px`;
    popupEl.style.top = `${Math.round(top)}px`;
    popupEl.classList.toggle('is-above', above);
    popupEl.classList.toggle('is-below', !above);
    popupEl.classList.toggle('is-clamped', clamped);

    if (arrowEl) {
      const arrowX = clamp(a.cx - left, 12, bw - 12);
      arrowEl.style.left = `${Math.round(arrowX)}px`;
    }
  }

  function render() {
    if (!payload) return;

    // The selected Arabic word is already visible (highlighted) in the verse —
    // don't repeat it inside the popup.
    if (tlEl) tlEl.textContent = '';

    trEl.textContent = payload.tr || '';
    trEl.style.display = payload.tr ? '' : 'none';

    actionsEl.innerHTML = '';

    if (state === 'translating') {
      const s = document.createElement('span');
      s.className = 'popup__loading';
      s.textContent = 'Translating…';
      actionsEl.appendChild(s);
      return;
    }

    if (state === 'error') {
      const s = document.createElement('span');
      s.className = 'popup__error';
      s.textContent = errorMsg || 'Failed';
      actionsEl.appendChild(s);
      actionsEl.appendChild(mkBtn('تلاش دوباره', 'primary', beginTranslate, iconWand()));
      return;
    }

    if (state === 'editing') {
      trEl.style.display = 'none';
      const ta = document.createElement('textarea');
      ta.className = 'popup__edit';
      ta.value = payload.tr || '';
      ta.rows = 2;
      ta.maxLength = 60;
      ta.dir = 'auto';
      actionsEl.appendChild(ta);
      actionsEl.appendChild(mkBtn('ذخیره', 'primary', () => commitEdit(ta.value), iconCheck()));
      actionsEl.appendChild(mkBtn('انصراف', '', () => { state = 'preview'; render(); place(); }, iconX()));
      setTimeout(() => { ta.focus(); ta.select(); }, 30);
      return;
    }

    // preview
    if (!payload.tr) {
      actionsEl.appendChild(mkBtn('ترجمه', 'primary', beginTranslate, iconWand()));
    } else {
      const status = payload.status || 'ai';
      actionsEl.appendChild(mkBadge(status));
      if (status === 'ai') {
        actionsEl.appendChild(mkBtn('تأیید', 'primary', doApprove, iconCheck()));
      }
      actionsEl.appendChild(mkBtn('ویرایش', '', beginEdit, iconPencil()));
    }
  }

  function mkBtn(label, variant, handler, iconHtml) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `popup__btn ${variant === 'primary' ? 'popup__btn--primary' : ''}`.trim();
    b.setAttribute('aria-label', label);
    b.title = label;
    b.innerHTML = iconHtml;
    b.addEventListener('click', (e) => { e.stopPropagation(); handler(); });
    return b;
  }

  function mkBadge(status) {
    const s = document.createElement('span');
    s.className = `popup__badge popup__badge--${status}`;
    s.textContent = status === 'ai' ? 'AI' : status === 'edited' ? '✓' : '✓';
    return s;
  }

  async function beginTranslate() {
    if (!payload) return;
    state = 'translating';
    errorMsg = '';
    render(); place();
    try {
      const result = await onTranslateAyah(payload);
      payload.tr = result.tr || payload.tr;
      payload.status = result.status || 'ai';
      state = 'preview';
      render(); place();
    } catch (err) {
      errorMsg = (err && err.message) || 'Failed';
      state = 'error';
      render(); place();
    }
  }

  function beginEdit() {
    state = 'editing';
    render(); place();
  }

  async function commitEdit(value) {
    const trimmed = String(value || '').trim();
    if (!trimmed) {
      errorMsg = 'Translation is required';
      state = 'error';
      render(); place();
      return;
    }
    if (trimmed.length > 60) {
      errorMsg = 'Max 60 characters';
      state = 'error';
      render(); place();
      return;
    }
    try {
      const result = await onEdit(payload, trimmed);
      payload.tr = result.tr || trimmed;
      payload.status = 'edited';
      state = 'preview';
      render(); place();
    } catch (err) {
      errorMsg = (err && err.message) || 'Failed';
      state = 'error';
      render(); place();
    }
  }

  async function doApprove() {
    if (!payload) return;
    try {
      const result = await onApprove(payload);
      payload.status = result.status || 'approved';
      state = 'preview';
      render(); place();
    } catch (err) {
      errorMsg = (err && err.message) || 'Failed';
      state = 'error';
      render(); place();
    }
  }

  function show(next, anchor) {
    if (!anchor) return;
    clearTimeout(hideTimer);
    anchorEl = anchor;
    payload = next;
    state = 'preview';
    errorMsg = '';

    popupEl.hidden = false;
    popupEl.classList.remove('is-visible');
    void popupEl.offsetWidth;

    render();
    place();
    requestAnimationFrame(() => {
      popupEl.classList.add('is-visible');
      place();
    });
    open = true;
  }

  function hide(immediate = false) {
    if (!open && popupEl.hidden) return;
    open = false;
    anchorEl = null;
    payload = null;
    state = 'preview';
    errorMsg = '';
    popupEl.classList.remove('is-visible');
    clearTimeout(hideTimer);
    const delay = immediate ? 0 : TIMING.POPUP_HIDE;
    hideTimer = setTimeout(() => { if (!open) popupEl.hidden = true; }, delay);
  }

  function reposition() {
    if (!open || !anchorEl || !anchorEl.isConnected) {
      if (open) hide(true);
      return;
    }
    place();
  }

  function update(patch) {
    if (!payload) return;
    Object.assign(payload, patch);
    if (state !== 'editing') state = 'preview';
    render(); place();
  }

  return { show, hide, reposition, update, isOpen: () => open };
}
