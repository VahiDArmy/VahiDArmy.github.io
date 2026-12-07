/* AIFORGE — UI primitives: icons, toasts, sheets, dialogs, sparklines. */

import { escapeHtml, copyText } from './utils.js';
import { STATUS_META } from './api.js';

const PATHS = {
  chat: '<path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9 9 0 0 1-3.8-.9L3 21l1.9-5.1A8.4 8.4 0 0 1 12 3a8.4 8.4 0 0 1 9 8.5Z"/>',
  flask: '<path d="M9 3h6M10 3v6L4.6 18a2 2 0 0 0 1.7 3h11.4a2 2 0 0 0 1.7-3L14 9V3"/><path d="M7.5 15h9"/>',
  cpu: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11.5 12.5 8-8M17 6l2 2M14.5 8.5l2 2"/>',
  settings: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor" stroke="none"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/><path d="M10 11v5M14 11v5"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  github: '<path d="M15 22v-4a4 4 0 0 0-1-3c3 0 6-2 6-6a5 5 0 0 0-1.4-3.5 4.5 4.5 0 0 0-.1-3.5s-1.4-.4-4.5 1.6a15.4 15.4 0 0 0-8 0C3.5 1.1 2.1 1.5 2.1 1.5a4.5 4.5 0 0 0-.1 3.5A5 5 0 0 0 .6 8.5c0 4 3 6 6 6a4 4 0 0 0-1 3v4"/><path d="M9 18c-4.5 2-5-2-7-2"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4"/>',
  moon: '<path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.6 6.6 0 0 0 9.8 9.8Z"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4M21 3v6h-6"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
  upload: '<path d="M12 21V9M7 14l5-5 5 5M4 3h16"/>',
  brain: '<path d="M9.5 3a3 3 0 0 0-3 3 3 3 0 0 0-1 5.8A3 3 0 0 0 8 17a3 3 0 0 0 5 2.2V3.8A3 3 0 0 0 9.5 3Z"/><path d="M14.5 3a3 3 0 0 1 3 3 3 3 0 0 1 1 5.8A3 3 0 0 1 16 17a3 3 0 0 1-5 2.2"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M3 3l18 18M10.6 10.7A3 3 0 0 0 13.3 13.4M9.9 5.2A10.6 10.6 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.3 6.4A17 17 0 0 0 2 12s3.6 7 10 7a10 10 0 0 0 4.4-1"/>',
  wrench: '<path d="M14.7 6.3a4 4 0 0 0 5 5l-9.4 9.4a2.8 2.8 0 0 1-4-4Z"/><path d="M14.7 6.3 18 3l3 3-3.3 3.3"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  chevronRight: '<path d="m9 6 6 6-6 6"/>',
  chevronLeft: '<path d="m15 6-6 6 6 6"/>',
  more: '<circle cx="5" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
  sparkles: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6.3 6.3l2.8 2.8M14.9 14.9l2.8 2.8M17.7 6.3l-2.8 2.8M9.1 14.9l-2.8 2.8"/>',
  shield: '<path d="M12 2 20 5v6c0 5-3.4 9-8 11-4.6-2-8-6-8-11V5Z"/><path d="m9 12 2 2 4-4"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7Z"/>',
  cloud: '<path d="M17.5 19a4.5 4.5 0 0 0 .5-9 6 6 0 0 0-11.6-1.6A4.2 4.2 0 0 0 6.5 19Z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  external: '<path d="M15 3h6v6M21 3l-9 9"/><path d="M18 13v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h6"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  unlock: '<rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 7.5-2"/>',
  alert: '<path d="M12 3 2 21h20Z"/><path d="M12 9v5M12 17.5v.5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  wand: '<path d="m15 4 5 5M4 20 16.5 7.5M6 4l1.5 3L11 8.5 7.5 10 6 13l-1.5-3L1 8.5 4.5 7Z"/>',
  layers: '<path d="m12 2 9 5-9 5-9-5Z"/><path d="m3 12 9 5 9-5M3 17l9 5 9-5"/>',
  sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  zap: '<path d="M12 2 5 13h6l-1 9 9-12h-6Z"/>',
  filter: '<path d="M3 5h18l-7 8v6l-4 2v-8Z"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  play: '<path d="M6 4l14 8-14 8Z"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18Z"/>',
  database: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
  gitBranch: '<circle cx="6" cy="5" r="2.5"/><circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="8" r="2.5"/><path d="M6 7.5v9M8.5 8h4A5.5 5.5 0 0 1 18 10.5"/>',
  bookOpen: '<path d="M3 4h6a3 3 0 0 1 3 3v14a2.5 2.5 0 0 0-2.5-2.5H3Z"/><path d="M21 4h-6a3 3 0 0 0-3 3v14a2.5 2.5 0 0 1 2.5-2.5H21Z"/>',
  message: '<path d="M21 12a8 8 0 0 1-8 8H5l-2 2V12a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8Z"/>',
  arrowUp: '<path d="M12 20V5M6 11l6-6 6 6"/>',
  arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  activity: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/>',
  star: '<path d="m12 3 2.8 6 6.2.8-4.6 4.4 1.2 6.1L12 17.2 6.4 20.3l1.2-6.1L3 9.8l6.2-.8Z"/>',
  flame: '<path d="M12 22a7 7 0 0 0 7-7c0-5-4-6-4-11-3 1-4 4-4 6-1-1-2-2-2-4-2 2-4 5-4 9a7 7 0 0 0 7 7Z"/>',
  wifi: '<path d="M2 8.5a16 16 0 0 1 20 0M5.5 12a11 11 0 0 1 13 0M9 15.5a6 6 0 0 1 6 0"/><circle cx="12" cy="19" r="1.2" fill="currentColor" stroke="none"/>',
  wifiOff: '<path d="M3 3l18 18M2 8.5a16 16 0 0 1 6-3.7M14 4.2a16 16 0 0 1 8 4.3M5.5 12a11 11 0 0 1 4-2.4M15 9.8a11 11 0 0 1 3.5 2.2M9 15.5a6 6 0 0 1 5-1"/><circle cx="12" cy="19" r="1.2" fill="currentColor" stroke="none"/>',
  code: '<path d="m9 18-6-6 6-6M15 6l6 6-6 6"/>',
  loader: '<path d="M12 2v4M12 18v4M4.9 4.9l2.8 2.8M16.3 16.3l2.8 2.8M2 12h4M18 12h4M4.9 19.1l2.8-2.8M16.3 7.7l2.8-2.8"/>',
  logOut: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  ruler: '<path d="M3 15 15 3l6 6L9 21Z"/><path d="M7.5 10.5 9 12M11 7l1.5 1.5M14.5 3.5 16 5"/>'
};

export function icon(name) {
  const path = PATHS[name] || PATHS.info;
  return (
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
    path +
    '</svg>'
  );
}

export function hydrateIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach((el) => {
    if (!el.firstElementChild) el.innerHTML = icon(el.dataset.icon);
  });
}

/* ------------------------------------------------------------------- toasts */
export function toast(message, type = 'info', ms = 2800) {
  const host = document.getElementById('toasts');
  if (!host) return;
  const el = document.createElement('div');
  el.className = 'toast ' + type;
  const glyph = type === 'ok' ? 'check' : type === 'err' ? 'alert' : type === 'warn' ? 'alert' : 'info';
  el.innerHTML = icon(glyph) + '<span>' + escapeHtml(message) + '</span>';
  host.appendChild(el);
  const remove = () => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 260);
  };
  const timer = setTimeout(remove, ms);
  el.addEventListener('click', () => {
    clearTimeout(timer);
    remove();
  });
}

/* ------------------------------------------------------------------- sheets */
let activeSheet = null;

export function closeSheet() {
  if (activeSheet) activeSheet.close();
}

export function sheet(opts = {}) {
  closeSheet();
  const root = document.getElementById('sheetRoot');
  if (!root) return () => {};

  const wrap = document.createElement('div');
  wrap.style.cssText = 'position:absolute;inset:0';

  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';

  const panel = document.createElement('div');
  panel.className = 'sheet' + (opts.wide ? ' wide' : '');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-label', opts.title || 'Dialog');
  panel.innerHTML =
    '<div class="sheet-handle"></div>' +
    '<div class="sheet-head"><div style="flex:1;min-width:0">' +
    '<div class="sheet-title">' + escapeHtml(opts.title || '') + '</div>' +
    (opts.sub ? '<div class="sheet-sub">' + escapeHtml(opts.sub) + '</div>' : '') +
    '</div><button type="button" class="icon-btn" data-sheet-close aria-label="Close">' + icon('x') + '</button></div>' +
    '<div class="sheet-body' + (opts.flush ? ' flush' : '') + '">' + (opts.body || '') + '</div>' +
    (opts.footer ? '<div class="sheet-foot">' + opts.footer + '</div>' : '');

  wrap.append(backdrop, panel);
  root.append(wrap);
  document.body.classList.add('locked');

  let closed = false;
  const onKey = (e) => {
    if (e.key === 'Escape') close();
  };
  function close() {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKey);
    if (activeSheet && activeSheet.wrap === wrap) activeSheet = null;
    backdrop.classList.remove('open');
    panel.classList.remove('open');
    try {
      if (opts.onClose) opts.onClose();
    } catch (err) {
      console.warn(err);
    }
    setTimeout(() => {
      wrap.remove();
      if (!root.children.length) document.body.classList.remove('locked');
    }, 360);
  }

  document.addEventListener('keydown', onKey);
  backdrop.addEventListener('click', close);
  panel.querySelector('[data-sheet-close]').addEventListener('click', close);
  activeSheet = { wrap, panel, close };

  hydrateIcons(panel);
  requestAnimationFrame(() => {
    backdrop.classList.add('open');
    panel.classList.add('open');
  });
  if (opts.onMount) opts.onMount(panel, close);
  return close;
}

export function confirmDialog(opts = {}) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    sheet({
      title: opts.title || 'Are you sure?',
      body:
        '<p style="font-size:12.8px;line-height:1.65;color:var(--muted);margin-bottom:16px">' +
        escapeHtml(opts.body || '') +
        '</p><div class="btn-row" style="justify-content:flex-end">' +
        '<button type="button" class="btn ghost" data-no>' + escapeHtml(opts.cancelText || 'Cancel') + '</button>' +
        '<button type="button" class="btn ' + (opts.danger ? 'danger' : 'primary') + '" data-yes>' +
        escapeHtml(opts.confirmText || 'Confirm') + '</button></div>',
      onMount(panel, close) {
        panel.querySelector('[data-yes]').onclick = () => {
          finish(true);
          close();
        };
        panel.querySelector('[data-no]').onclick = () => {
          finish(false);
          close();
        };
      },
      onClose() {
        finish(false);
      }
    });
  });
}

/* ------------------------------------------------------------------ visuals */
export function statusBadge(status) {
  const meta = STATUS_META[status] || STATUS_META.untested;
  if (status === 'untested' || !status) return '<span class="badge">Untested</span>';
  const dot = meta.tone === 'ok' ? 'ok' : meta.tone === 'warn' ? 'warn' : meta.tone === 'err' ? 'err' : '';
  const lead =
    status === 'running'
      ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" class="spin" style="width:10px;height:10px">' +
        PATHS.loader + '</svg>'
      : '<i class="sdot ' + dot + '"></i>';
  return '<span class="badge ' + meta.tone + '">' + lead + meta.label + '</span>';
}

export function sparkline(values = [], width = 92, height = 26) {
  const nums = (values || []).filter((v) => typeof v === 'number' && isFinite(v));
  if (nums.length < 2) {
    return '<svg width="' + width + '" height="' + height + '" viewBox="0 0 ' + width + ' ' + height + '" aria-hidden="true"></svg>';
  }
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  const span = max - min || 1;
  const points = nums.map((v, i) => [
    3 + (i / (nums.length - 1)) * (width - 6),
    height - 4 - ((v - min) / span) * (height - 10)
  ]);
  const d = points.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  const gid = 'sg' + Math.random().toString(36).slice(2, 8);
  return (
    '<svg width="' + width + '" height="' + height + '" viewBox="0 0 ' + width + ' ' + height +
    '" fill="none" aria-hidden="true" style="overflow:visible">' +
    '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1">' +
    '<stop stop-color="#8b5cf6" stop-opacity=".5"/><stop offset="1" stop-color="#8b5cf6" stop-opacity="0"/>' +
    '</linearGradient></defs>' +
    '<path d="' + d + ' L ' + (width - 3) + ' ' + (height - 2) + ' L 3 ' + (height - 2) + ' Z" fill="url(#' + gid + ')"/>' +
    '<path d="' + d + '" stroke="#22d3ee" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>' +
    '</svg>'
  );
}

export function ring(percent, label) {
  const p = Math.max(0, Math.min(100, Number(percent) || 0));
  return '<span class="ring" style="--p:' + p + '"><b>' + escapeHtml(label || Math.round(p) + '%') + '</b></span>';
}

export function providerMark(provider) {
  if (!provider) return '';
  return (
    '<span class="prov-mark" style="background:' + provider.accent + ';--pc:' + provider.accent + '">' +
    escapeHtml(provider.mark || provider.name.slice(0, 2).toUpperCase()) +
    '</span>'
  );
}

export function emptyState(iconName, title, text, action = '') {
  return (
    '<div class="empty"><div class="empty-ico">' + icon(iconName) + '</div>' +
    '<h3>' + escapeHtml(title) + '</h3><p>' + escapeHtml(text) + '</p>' + action + '</div>'
  );
}

export function setBusy(button, busy, label) {
  if (!button) return;
  if (busy) {
    button.dataset.prev = button.innerHTML;
    button.disabled = true;
    button.innerHTML = '<span class="spin" style="display:grid">' + icon('loader') + '</span>' + (label || 'Working…');
  } else {
    button.disabled = false;
    if (button.dataset.prev) button.innerHTML = button.dataset.prev;
    delete button.dataset.prev;
  }
}

/* --------------------------------------------------------------- copy wiring */
document.addEventListener('click', async (event) => {
  const codeBtn = event.target.closest('[data-copy-code]');
  if (codeBtn) {
    const pre = codeBtn.closest('.code-block') && codeBtn.closest('.code-block').querySelector('pre');
    if (pre) {
      const ok = await copyText(pre.textContent);
      toast(ok ? 'Code copied' : 'Copy failed', ok ? 'ok' : 'err', 1400);
    }
    return;
  }
  const copyBtn = event.target.closest('[data-copy]');
  if (copyBtn) {
    const ok = await copyText(copyBtn.getAttribute('data-copy') || '');
    toast(ok ? 'Copied' : 'Copy failed', ok ? 'ok' : 'err', 1400);
  }
});
