/* =========================================================================
   quran-popup.js — word gloss popup with translate / regenerate / approve /
   edit / deepseek. Positioning mirrors original popup.js. Uses bottom tab bar.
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
function iconRefresh() {
  return '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'
    + '<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/>'
    + '<path d="M21 3v5h-5"/>'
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
function iconDeepSeek() {
  return '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'
    + '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>'
    + '<circle cx="9" cy="10" r="1" fill="currentColor"/>'
    + '<circle cx="15" cy="10" r="1" fill="currentColor"/>'
    + '</svg>';
}

export function createQuranPopup({
  popupEl, arrowEl, tlEl, trEl, actionsEl,
}, {
  onTranslateAyah, onRegenerate, onApprove, onEdit, onDeepSeek = () => {},
}) {
  if (!popupEl) return { show() {}, hide() {}, reposition() {}, isOpen: () => false, update() {} };

  let anchorEl = null;
  let open = false;
  let hideTimer = 0;
  let state = 'preview';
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

    const existingEdit = popupEl.querySelector('.popup__edit');
    if (existingEdit) existingEdit.remove();

    if (tlEl) tlEl.textContent = '';

    if (state === 'editing') {
      trEl.style.display = 'none';
      const ta = document.createElement('textarea');
      ta.className = 'popup__edit';
      ta.value = payload.tr || '';
      ta.rows = 2;
      ta.maxLength = 60;
      ta.dir = 'auto';
      actionsEl.parentNode.insertBefore(ta, actionsEl);
      setTimeout(() => { ta.focus(); ta.select(); }, 30);
    } else {
      trEl.style.display = payload.tr ? '' : 'none';
      trEl.textContent = payload.tr || '';
    }

    actionsEl.innerHTML = '';

    if (state === 'translating') {
      trEl.style.display = '';
      trEl.textContent = 'Translating…';
      trEl.style.opacity = '0.6';
      return;
    }

    trEl.style.opacity = '';

    if (state === 'error') {
      trEl.textContent = errorMsg || 'Failed';
      trEl.style.display = '';
      const retryAction = payload.tr ? beginRegenerate : beginTranslate;
      actionsEl.appendChild(mkTab('تلاش دوباره', 'primary', retryAction, iconWand()));
      return;
    }

    if (state === 'editing') {
      actionsEl.appendChild(mkTab('ذخیره', 'primary', () => {
        const ta = popupEl.querySelector('.popup__edit');
        if (ta) commitEdit(ta.value);
      }, iconCheck()));
      actionsEl.appendChild(mkTab('انصراف', '', () => { state = 'preview'; render(); place(); }, iconX()));
      return;
    }

    // preview
    if (!payload.tr) {
      actionsEl.appendChild(mkTab('ترجمه', 'primary', beginTranslate, iconWand()));
      actionsEl.appendChild(mkTab('DeepSeek', '', () => onDeepSeek(payload), iconDeepSeek()));
    } else {
      const status = payload.status || 'ai';
      actionsEl.appendChild(mkTab('تولید مجدد', '', beginRegenerate, iconRefresh()));
      actionsEl.appendChild(mkTab('DeepSeek', '', () => onDeepSeek(payload), iconDeepSeek()));
      if (status === 'ai') {
        actionsEl.appendChild(mkTab('تأیید', '', doApprove, iconCheck()));
      }
      actionsEl.appendChild(mkTab('ویرایش', '', beginEdit, iconPencil()));
    }

    place();
  }

  function mkTab(label, variant, handler, iconHtml) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `popup__tab ${variant === 'primary' ? 'popup__tab--primary' : ''}`.trim();
    b.setAttribute('aria-label', label);
    b.title = label;
    b.innerHTML = iconHtml;
    b.addEventListener('click', (e) => { e.stopPropagation(); handler(); });
    return b;
  }

  async function beginTranslate() {
    if (!payload) return;
    state = 'translating'; errorMsg = '';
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

  async function beginRegenerate() {
    if (!payload) return;
    state = 'translating'; errorMsg = '';
    render(); place();
    try {
      const result = await onRegenerate(payload);
      payload.tr = result.tr;
      payload.status = result.status || 'ai';
      state = 'preview';
      render(); place();
    } catch (err) {
      errorMsg = (err && err.message) || 'Failed';
      state = 'error';
      render(); place();
    }
  }

  function beginEdit() { state = 'editing'; render(); place(); }

  async function commitEdit(value) {
    const trimmed = String(value || '').trim();
    if (!trimmed) { errorMsg = 'Translation is required'; state = 'error'; render(); place(); return; }
    if (trimmed.length > 60) { errorMsg = 'Max 60 characters'; state = 'error'; render(); place(); return; }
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
