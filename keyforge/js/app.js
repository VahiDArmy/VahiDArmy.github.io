/* AI Key Lab — app bootstrap (Phase 12: Header Menu) */

const $  = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const el = {
  app:        $('#app'),
  topbar:     $('#topbar'),
  topbarTitle:$('#topbar-title'),
  btnMenu:    $('#btn-menu'),
  vaultPill:  $('#vault-pill'),
  vaultDot:   $('#vault-dot'),
  vaultLabel: $('#vault-label'),
  main:       $('#main'),
  overlay:    $('#overlay'),
  contextMenu:$('#context-menu'),
  toasts:     $('#toasts'),
};

const state = {
  view: 'chat',
  installed: false,
  vault: { locked: false, configured: true },
};

const VIEW_META = {
  chat:     { title: 'Chat' },
  lab:      { title: 'Test Lab' },
  vault:    { title: 'Vault' },
  prompts:  { title: 'Prompt Library' },
  settings: { title: 'Settings' },
};

const views = new Map();

const App = {
  state,
  el,
  $, $$,

  registerView(name, render) {
    views.set(name, render);
    if (state.view === name) renderView(name, { force: true });
  },

  navigate(name) {
    if (!VIEW_META[name]) return;
    if (location.hash !== `#${name}`) {
      location.hash = name;
    } else {
      renderView(name, { force: true });
    }
  },

  toast(message, { type = 'info', timeout = 3200 } = {}) {
    const node = document.createElement('div');
    node.className = `toast toast--${type}`;
    node.setAttribute('role', type === 'danger' ? 'alert' : 'status');
    node.textContent = message;
    el.toasts.appendChild(node);
    
    const remove = () => { 
      if (!node.parentElement) return;
      node.classList.add('is-leaving'); 
      setTimeout(() => node.remove(), 200); 
    };
    const t = setTimeout(remove, timeout);
    node.addEventListener('click', () => { clearTimeout(t); remove(); });
  },

  setVaultStatus({ locked, configured, label }) {
    Object.assign(state.vault, { locked, configured });
    const dot = el.vaultDot;
    dot.className = 'dot';
    if (!configured) { dot.classList.add('dot--muted'); el.vaultLabel.textContent = 'No keys'; }
    else { dot.classList.add('dot--ok'); el.vaultLabel.textContent = 'Keys Saved'; }
    if (label) el.vaultLabel.textContent = label;
  },

  setTitle(title) {
    el.topbarTitle.textContent = title || VIEW_META[state.view]?.title || 'AI Key Lab';
  },
};
window.App = App;

function updateNavState(name) {
  $$('.dropdown__item').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.nav === name);
  });
}

function renderView(name, { force = false } = {}) {
  if (!VIEW_META[name]) name = 'chat';
  const changed = state.view !== name;
  state.view = name;

  $$('.view').forEach((pane) => { pane.hidden = pane.dataset.view !== name; });
  updateNavState(name);
  App.setTitle(null);
  closeMenu();

  const container = $(`#view-${name}`);
  const render = views.get(name);
  if (render) {
    render(container, { force });
  } else {
    container.innerHTML = `<div class="view__scroll"><div class="center muted" style="padding:40px;">Loading…</div></div>`;
  }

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

/* Menu Logic */
function openMenu() {
  el.overlay.hidden = false;
  el.contextMenu.hidden = false;
}
function closeMenu() {
  el.overlay.hidden = true;
  el.contextMenu.hidden = true;
}

el.btnMenu.addEventListener('click', (e) => {
  e.stopPropagation();
  if (el.contextMenu.hidden) openMenu();
  else closeMenu();
});
el.overlay.addEventListener('click', closeMenu);
el.contextMenu.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-nav]');
  if (btn) App.navigate(btn.dataset.nav);
});

/* Boot */
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  App.toast('Install AI Key Lab from your browser menu', { type: 'info', timeout: 5000 });
});
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

async function registerViews() {
  try {
    const [vault, chat, lab, prompts, settings] = await Promise.all([
      import('./views/vault.js'),
      import('./views/chat.js'),
      import('./views/lab.js'),
      import('./views/prompts.js'),
      import('./views/settings.js'),
    ]);
    App.registerView('vault', vault.default);
    App.registerView('chat', chat.default);
    App.registerView('lab', lab.default);
    App.registerView('prompts', prompts.default);
    App.registerView('settings', settings.default);
  } catch (err) {
    console.error('Could not load view', err);
  }
}

window.addEventListener('hashchange', onHashChange);

(async function boot() {
  App.setVaultStatus({ locked: false, configured: true });
  await registerViews();
  const initial = (location.hash || '#chat').slice(1);
  renderView(VIEW_META[initial] ? initial : 'chat', { force: true });
})();
