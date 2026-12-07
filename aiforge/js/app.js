/* AIFORGE — app shell. */

import { load, state, subscribe, ghConfigured, setPref } from './store.js';
import { applyTheme, cycleTheme } from './theme.js';
import { icon, hydrateIcons, toast, sheet, setBusy, closeSheet } from './ui.js';
import { debounce, timeAgo } from './utils.js';
import { pushNow, pullNow, isSyncing } from './sync.js';
import { renderChat } from './views/chat.js';
import { renderLab } from './views/lab.js';
import { renderModels } from './views/models.js';
import { renderKeys } from './views/keys.js';
import { renderSettings } from './views/settings.js';

const ROUTES = {
  chat: renderChat,
  lab: renderLab,
  models: renderModels,
  keys: renderKeys,
  settings: renderSettings
};

const NAV = [
  { id: 'chat', label: 'Chat', icon: 'chat' },
  { id: 'lab', label: 'Lab', icon: 'flask' },
  { id: 'models', label: 'Models', icon: 'cpu' },
  { id: 'keys', label: 'Keys', icon: 'key' },
  { id: 'settings', label: 'Settings', icon: 'settings' }
];

let cleanup = null;
let activeRoute = 'chat';

function currentRouteName() {
  const raw = String(location.hash || '').replace(/^#\/?/, '').split('?')[0];
  return ROUTES[raw] ? raw : 'chat';
}

function paintNav() {
  const tabbar = document.getElementById('tabbar');
  const rail = document.getElementById('rail');
  if (!tabbar || !rail) return;

  tabbar.innerHTML = NAV.map(
    (item) =>
      '<a class="tab" href="#/' + item.id + '" data-nav="' + item.id + '">' +
      '<span class="tab-ico">' + icon(item.icon) + '</span>' +
      '<span class="tab-label">' + item.label + '</span></a>'
  ).join('');

  rail.innerHTML =
    '<div class="rail-label">Workspace</div>' +
    NAV.map(
      (item) =>
        '<a class="rail-item" href="#/' + item.id + '" data-nav="' + item.id + '">' +
        icon(item.icon) + '<span>' + item.label + '</span></a>'
    ).join('') +
    '<div class="rail-label">Database</div>' +
    '<div class="rail-db" id="railDb"><b>db.json</b><span id="railDbText">local only</span></div>' +
    '<div class="rail-foot"><a class="rail-db" href="#/settings" style="display:block">' +
    '<b>GitHub sync</b><span id="railSyncText">open settings</span></a></div>';

  paintActiveNav();
  paintRailDb();
}

function paintActiveNav() {
  document.querySelectorAll('[data-nav]').forEach((el) => {
    el.classList.toggle('active', el.dataset.nav === activeRoute);
  });
}

function paintRailDb() {
  const a = document.getElementById('railDbText');
  const b = document.getElementById('railSyncText');
  if (!a || !b) return;
  if (!ghConfigured()) {
    a.textContent = 'local only';
    b.textContent = 'add a token';
    return;
  }
  a.textContent = state.db.dirty ? 'uncommitted changes' : 'synced ' + timeAgo(state.gh.lastSync);
  b.textContent = state.gh.lastError ? 'error · check settings' : state.prefs.autoSync ? 'auto-sync on' : 'auto-sync off';
}

function paintPill() {
  const pill = document.getElementById('syncPill');
  const label = document.getElementById('syncLabel');
  if (!pill || !label) return;

  let stateName = 'local';
  let text = 'local';
  let title = 'Everything is stored on this device.';

  if (ghConfigured()) {
    if (isSyncing()) {
      stateName = 'busy';
      text = 'syncing';
      title = 'Committing db.json to GitHub…';
    } else if (state.gh.lastError) {
      stateName = 'error';
      text = 'sync error';
      title = state.gh.lastError;
    } else if (state.db.dirty) {
      stateName = 'dirty';
      text = 'unsynced';
      title = 'Local changes are waiting for a commit.';
    } else {
      stateName = 'ok';
      text = state.gh.lastSync ? 'synced' : 'ready';
      title = 'db.json is in sync with GitHub.';
    }
  }

  pill.dataset.state = stateName;
  label.textContent = text;
  pill.title = title;
}

function updateThemeButton() {
  const btn = document.getElementById('themeBtn');
  if (!btn) return;
  const theme = state.prefs.theme || 'dark';
  btn.innerHTML = icon(theme === 'light' ? 'sun' : 'moon');
  btn.title = 'Theme: ' + theme + ' · tap to cycle';
}

function route() {
  const host = document.getElementById('view');
  if (!host) return;
  const name = currentRouteName();
  activeRoute = name;

  if (cleanup) {
    try {
      cleanup();
    } catch (err) {
      console.warn(err);
    }
    cleanup = null;
  }
  closeSheet();

  /* a fresh node per route means view-local listeners are discarded */
  const view = host.cloneNode(false);
  view.className = 'view';
  host.replaceWith(view);
  if (document.body.classList.contains('locked')) document.body.classList.remove('locked');

  const render = ROUTES[name];
  try {
    cleanup = render(view) || null;
  } catch (err) {
    console.error('[aiforge] view failed', err);
    view.innerHTML =
      '<div class="empty"><div class="empty-ico">' + icon('alert') + '</div>' +
      '<h3>This view failed to render</h3><p>' + String((err && err.message) || err) + '</p>' +
      '<button type="button" class="btn sm outline" onclick="location.reload()">Reload</button></div>';
  }

  hydrateIcons(document);
  paintActiveNav();
  window.scrollTo(0, 0);
  view.dataset.route = name;
}

const scheduleAutoPush = debounce(() => {
  if (!state.prefs.autoSync) return;
  if (!ghConfigured()) return;
  if (isSyncing()) return;
  if (!state.db.dirty) return;
  pushNow({ silent: true });
}, 3200);

function openSyncSheet() {
  const cfg = state.gh;
  const status = !cfg.token
    ? 'No token yet'
    : state.gh.lastError
      ? 'Error: ' + state.gh.lastError
      : isSyncing()
        ? 'Syncing now…'
        : state.db.dirty
          ? 'Uncommitted changes'
          : 'In sync';

  const body =
    '<div class="stack-sm">' +
    '<div class="card flat" style="padding:12px">' +
    '<div class="row-between" style="padding:4px 0"><span class="tiny dim">Repository</span>' +
    '<span class="mono tiny">' + (cfg.owner && cfg.repo ? cfg.owner + '/' + cfg.repo : '—') + '</span></div>' +
    '<div class="row-between" style="padding:4px 0"><span class="tiny dim">Branch · path</span>' +
    '<span class="mono tiny">' + cfg.branch + ' · ' + cfg.path + '</span></div>' +
    '<div class="row-between" style="padding:4px 0"><span class="tiny dim">Status</span>' +
    '<span class="tiny">' + (status.startsWith('Error') ? '<span class="badge err">error</span>' : '<span class="badge ' +
      (state.db.dirty ? 'warn' : cfg.token ? 'ok' : '') + '">' + status + '</span>') + '</span></div>' +
    '<div class="row-between" style="padding:4px 0"><span class="tiny dim">Auto-sync</span>' +
    '<span class="tiny mono">' + (state.prefs.autoSync ? 'on' : 'off') + '</span></div>' +
    '</div>' +
    '<div class="btn-row">' +
    '<button type="button" class="btn primary grow" data-s="push">' + icon('upload') + 'Push now</button>' +
    '<button type="button" class="btn outline" data-s="pull">' + icon('download') + 'Pull</button>' +
    '</div>' +
    (state.gh.lastCommit
      ? '<a class="btn ghost block sm" href="' + (state.gh.lastCommit.url || '#') + '" target="_blank" rel="noopener">' +
        icon('github') + 'Last commit ' + String(state.gh.lastCommit.sha || '').slice(0, 7) + ' · ' + timeAgo(state.gh.lastCommit.at) + '</a>'
      : '') +
    '<button type="button" class="btn ghost block sm" data-s="settings">' + icon('settings') + 'Sync settings</button>' +
    '<p class="hint">Only model statuses and settings are committed. Keys and chats stay in this browser.</p>' +
    '</div>';

  sheet({
    title: 'GitHub database',
    sub: 'db.json',
    body,
    onMount(panel, close) {
      panel.addEventListener('click', async (event) => {
        const btn = event.target.closest('[data-s]');
        if (!btn) return;
        const action = btn.dataset.s;
        if (action === 'settings') {
          close();
          location.hash = '#/settings';
          return;
        }
        if (!ghConfigured()) {
          close();
          location.hash = '#/settings';
          toast('Add a GitHub token in Settings first.', 'warn');
          return;
        }
        setBusy(btn, true, action === 'push' ? 'Pushing' : 'Pulling');
        if (action === 'push') await pushNow({});
        else await pullNow({});
        close();
        route();
      });
    }
  });
}

function wireChrome() {
  const pill = document.getElementById('syncPill');
  if (pill) pill.addEventListener('click', openSyncSheet);

  const themeBtn = document.getElementById('themeBtn');
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const next = cycleTheme(state.prefs.theme || 'dark');
      setPref('theme', next);
      applyTheme(next);
      updateThemeButton();
    });
  }

  window.addEventListener('hashchange', route);

  document.addEventListener('keydown', (event) => {
    if (!event.altKey || event.metaKey || event.ctrlKey) return;
    const index = Number(event.key) - 1;
    if (index >= 0 && index < NAV.length) {
      event.preventDefault();
      location.hash = '#/' + NAV[index].id;
    }
  });

  subscribe((type) => {
    if (type === 'dirty') scheduleAutoPush();
    if (['db', 'persist', 'sync', 'sync-error', 'sync-busy', 'github', 'dirty', 'prefs'].includes(type)) {
      paintPill();
      paintRailDb();
    }
    if (type === 'sync-pulled' || type === 'imported') {
      applyTheme(state.prefs.theme || 'dark');
      updateThemeButton();
    }
  });
}

async function boot() {
  const bootEl = document.getElementById('boot');
  try {
    await load();
  } catch (err) {
    console.warn('[aiforge] load failed, continuing with defaults', err);
  }

  applyTheme(state.prefs.theme || 'dark');
  const app = document.getElementById('app');
  if (app) app.hidden = false;

  paintNav();
  wireChrome();
  updateThemeButton();

  if (!/^#\//.test(location.hash)) {
    history.replaceState(null, '', '#/chat');
  }

  route();
  paintPill();
  paintRailDb();
  hydrateIcons(document);

  setTimeout(() => {
    if (bootEl) bootEl.classList.add('done');
  }, 520);
  setTimeout(() => {
    if (bootEl) bootEl.remove();
  }, 1400);
}

boot();
