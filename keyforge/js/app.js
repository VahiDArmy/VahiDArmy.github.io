/* AI Key Lab — app bootstrap (Phase 1)
   Responsibilities:
   - Tab routing (hash-based, deep-linkable)
   - View registry so later phases can mount real views
   - Command palette (Ctrl/Cmd+K)
   - Toast system
   - PWA install prompt capture + service worker registration
   - Global App API for downstream modules

   Later phases will import view modules and register them via App.registerView().
   For now, each tab renders a polished placeholder so the shell is usable.
*/

/* ------------------------------------------------------------------ */
/* DOM refs                                                            */
/* ------------------------------------------------------------------ */
const $  = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const el = {
  app:        $('#app'),
  topbar:     $('#topbar'),
  topbarTitle:$('#topbar-title'),
  btnBack:    $('#btn-back'),
  btnCommand: $('#btn-command'),
  vaultPill:  $('#vault-pill'),
  vaultDot:   $('#vault-dot'),
  vaultLabel: $('#vault-label'),
  main:       $('#main'),
  tabbar:     $('#tabbar'),
  overlay:    $('#overlay'),
  palette:    $('#palette'),
  paletteInput: $('#palette-input'),
  paletteList:  $('#palette-list'),
  toasts:     $('#toasts'),
};

/* ------------------------------------------------------------------ */
/* State                                                               */
/* ------------------------------------------------------------------ */
const state = {
  view: 'chat',
  installed: false,
  vault: { locked: true, configured: false }, // Phase 2 will drive this
};

const VIEW_META = {
  chat:     { title: 'Chat' },
  lab:      { title: 'Test Lab' },
  vault:    { title: 'Vault' },
  prompts:  { title: 'Prompt Library' },
  settings: { title: 'Settings' },
};

const views = new Map(); // name -> render(container)

/* ------------------------------------------------------------------ */
/* Public App API (exposed on window for later modules + debugging)   */
/* ------------------------------------------------------------------ */
const App = {
  state,
  el,
  $, $$,

  /** Register a view renderer. render(container) will be called on navigate. */
  registerView(name, render) {
    views.set(name, render);
    if (state.view === name) renderView(name, { force: true });
  },

  /** Navigate to a view. */
  navigate(name) {
    if (!VIEW_META[name]) return;
    if (location.hash !== `#${name}`) {
      location.hash = name; // triggers hashchange -> renderView
    } else {
      renderView(name, { force: true });
    }
  },

  /** Toast helper. type: 'info' | 'ok' | 'warn' | 'danger' */
  toast(message, { type = 'info', timeout = 3200 } = {}) {
    const node = document.createElement('div');
    node.className = `toast toast--${type}`;
    node.setAttribute('role', type === 'danger' ? 'alert' : 'status');
    node.textContent = message;
    el.toasts.appendChild(node);

    const remove = () => {
      node.classList.add('is-leaving');
      setTimeout(() => node.remove(), 200);
    };
    const t = setTimeout(remove, timeout);
    node.addEventListener('click', () => { clearTimeout(t); remove(); });
  },

  /** Update vault status pill in the top bar. Phase 2 will call this. */
  setVaultStatus({ locked, configured, label }) {
    Object.assign(state.vault, { locked, configured });
    const dot = el.vaultDot;
    dot.className = 'dot';
    if (!configured) {
      dot.classList.add('dot--muted');
      el.vaultLabel.textContent = 'No keys';
    } else if (locked) {
      dot.classList.add('dot--warn');
      el.vaultLabel.textContent = 'Locked';
    } else {
      dot.classList.add('dot--ok');
      el.vaultLabel.textContent = 'Unlocked';
    }
    if (label) el.vaultLabel.textContent = label;
  },

  /** Set top-bar title for sub-screens. Pass null to reset to view title. */
  setTitle(title) {
    el.topbarTitle.textContent = title || VIEW_META[state.view]?.title || 'AI Key Lab';
  },

  /** Show/hide the back affordance (Phase 4+ will wire real behavior). */
  setBackVisible(visible) {
    el.btnBack.hidden = !visible;
  },
};
window.App = App;

/* ------------------------------------------------------------------ */
/* Routing                                                             */
/* ------------------------------------------------------------------ */
function setActiveTab(name) {
  $$('.tabbar__item').forEach((btn) => {
    const on = btn.dataset.nav === name;
    btn.classList.toggle('is-active', on);
    if (on) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });
}

function renderView(name, { force = false } = {}) {
  if (!VIEW_META[name]) name = 'chat';

  const changed = state.view !== name;
  state.view = name;

  // Show/hide panes
  $$('.view').forEach((pane) => {
    pane.hidden = pane.dataset.view !== name;
  });
  setActiveTab(name);
  App.setTitle(null);
  App.setBackVisible(false);

  const container = $(`#view-${name}`);
  const render = views.get(name);
  if (render) {
    render(container, { force });
  } else {
    container.innerHTML = placeholderFor(name);
  }

  // Scroll to top on change
  if (changed) {
    const scroller = container.querySelector('.view__scroll');
    if (scroller) scroller.scrollTop = 0;
    el.main.focus({ preventScroll: true });
  }
}

function onHashChange() {
  const name = (location.hash || '#chat').slice(1);
  renderView(VIEW_META[name] ? name : 'chat');
}

/* ------------------------------------------------------------------ */
/* Placeholder views (Phase 1 only)                                    */
/* ------------------------------------------------------------------ */
function placeholderFor(name) {
  const copy = {
    chat: {
      title: 'Start a conversation',
      sub: 'Pick a model, add a key in the Vault, and test reasoning live. Reasoning is on by default — mandatory models stay locked on.',
      cta: 'Open Vault',
      ctaView: 'vault',
    },
    lab: {
      title: 'Test Lab',
      sub: 'Run a batch matrix of keys × models. Latency, streaming, reasoning acceptance, and error taxonomy — exportable.',
      cta: 'Add a key first',
      ctaView: 'vault',
    },
    vault: {
      title: 'Your key vault',
      sub: 'Keys are encrypted at rest with AES-GCM and stored only in your browser. Nothing leaves your device except provider calls.',
      cta: 'Lock the vault',
      ctaView: null,
    },
    prompts: {
      title: 'Prompt Library',
      sub: 'Save and reuse system prompts and test prompts across threads. Coming in Phase 4.',
      cta: 'Back to Chat',
      ctaView: 'chat',
    },
    settings: {
      title: 'Settings',
      sub: 'Reasoning defaults, theme accents, PWA install, export/import workspace, and more.',
      cta: 'Back to Chat',
      ctaView: 'chat',
    },
  }[name];

  return `
    <div class="view__scroll">
      <div class="empty">
        <div class="empty__orb" aria-hidden="true"></div>
        <h1 class="empty__title">${copy.title}</h1>
        <p class="empty__sub">${copy.sub}</p>
        ${copy.cta ? `<button class="btn btn-primary" data-goto="${copy.ctaView ?? ''}">${copy.cta}</button>` : ''}
        <p class="muted" style="font-size:12px;margin-top:6px;">Phase 1 shell — feature views land in the next phases.</p>
      </div>
    </div>
  `;
}

/* Delegated navigation for placeholder CTAs */
document.addEventListener('click', (e) => {
  const goto = e.target.closest('[data-goto]');
  if (goto && goto.dataset.goto) App.navigate(goto.dataset.goto);
});

/* ------------------------------------------------------------------ */
/* Tab bar wiring                                                      */
/* ------------------------------------------------------------------ */
el.tabbar.addEventListener('click', (e) => {
  const btn = e.target.closest('.tabbar__item');
  if (!btn) return;
  App.navigate(btn.dataset.nav);
});

/* ------------------------------------------------------------------ */
/* Command palette                                                     */
/* ------------------------------------------------------------------ */
const COMMANDS = [
  { id: 'nav-chat',     label: 'Go to Chat',            run: () => App.navigate('chat') },
  { id: 'nav-lab',      label: 'Go to Test Lab',        run: () => App.navigate('lab') },
  { id: 'nav-vault',    label: 'Go to Vault',           run: () => App.navigate('vault') },
  { id: 'nav-prompts',  label: 'Go to Prompt Library',  run: () => App.navigate('prompts') },
  { id: 'nav-settings', label: 'Go to Settings',        run: () => App.navigate('settings') },
  { id: 'toast-test',   label: 'Show a test toast',     run: () => App.toast('Palette is working', { type: 'ok' }) },
];

let paletteOpen = false;
let paletteActive = 0;
let paletteFiltered = COMMANDS.slice();

function openPalette() {
  paletteOpen = true;
  paletteActive = 0;
  el.paletteInput.value = '';
  renderPaletteList('');
  el.overlay.hidden = false;
  el.palette.hidden = false;
  requestAnimationFrame(() => el.paletteInput.focus());
}

function closePalette() {
  paletteOpen = false;
  el.overlay.hidden = true;
  el.palette.hidden = true;
}

function renderPaletteList(query) {
  const q = query.trim().toLowerCase();
  paletteFiltered = q
    ? COMMANDS.filter((c) => c.label.toLowerCase().includes(q))
    : COMMANDS.slice();
  paletteActive = Math.min(paletteActive, Math.max(0, paletteFiltered.length - 1));

  el.paletteList.innerHTML = paletteFiltered.map((c, i) => `
    <button class="palette__item ${i === paletteActive ? 'is-active' : ''}" data-cmd="${c.id}">
      <span>${escapeHtml(c.label)}</span>
      <span class="kbd">↵</span>
    </button>
  `).join('') || `<div class="palette__item muted">No matching commands</div>`;
}

function runPaletteCommand(id) {
  const cmd = COMMANDS.find((c) => c.id === id);
  if (!cmd) return;
  closePalette();
  cmd.run();
}

el.btnCommand.addEventListener('click', openPalette);
el.overlay.addEventListener('click', closePalette);

el.paletteInput.addEventListener('input', (e) => renderPaletteList(e.target.value));
el.paletteInput.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    paletteActive = Math.min(paletteActive + 1, paletteFiltered.length - 1);
    renderPaletteList(el.paletteInput.value);
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    paletteActive = Math.max(paletteActive - 1, 0);
    renderPaletteList(el.paletteInput.value);
  } else if (e.key === 'Enter') {
    e.preventDefault();
    const cmd = paletteFiltered[paletteActive];
    if (cmd) runPaletteCommand(cmd.id);
  }
});
el.paletteList.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-cmd]');
  if (btn) runPaletteCommand(btn.dataset.cmd);
});

document.addEventListener('keydown', (e) => {
  const isPaletteKey = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k';
  if (isPaletteKey) {
    e.preventDefault();
    paletteOpen ? closePalette() : openPalette();
    return;
  }
  if (e.key === 'Escape' && paletteOpen) closePalette();
});

/* ------------------------------------------------------------------ */
/* PWA: install prompt + service worker                                */
/* ------------------------------------------------------------------ */
let deferredInstall = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstall = e;
  App.toast('Install AI Key Lab from your browser menu', { type: 'info', timeout: 5000 });
});
window.addEventListener('appinstalled', () => {
  state.installed = true;
  App.toast('Installed — launch from your home screen', { type: 'ok' });
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* SW is a progressive enhancement; ignore failures (e.g. file://). */
    });
  });
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */
function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

/* ------------------------------------------------------------------ */
/* Boot                                                                */
/* ------------------------------------------------------------------ */
window.addEventListener('hashchange', onHashChange);

(function boot() {
  // Initial vault status (Phase 2 will refine from IndexedDB)
  App.setVaultStatus({ locked: true, configured: false });

  const initial = (location.hash || '#chat').slice(1);
  renderView(VIEW_META[initial] ? initial : 'chat', { force: true });
})();
