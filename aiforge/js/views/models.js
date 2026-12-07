/* AIFORGE — model registry. Statuses are committed to db.json. */

import {
  state, allModels, modelsForProvider, modelActive, setModelActive,
  setModelsActive, dbStats, keysFor, activeKeyFor, mergeFetchedModels
} from '../store.js';
import { PROVIDERS, getProvider } from '../providers.js';
import { listModels, explainError } from '../api.js';
import { icon, toast, confirmDialog, providerMark, emptyState, setBusy } from '../ui.js';
import { escapeHtml, timeAgo } from '../utils.js';
import { pushNow, pullNow } from '../sync.js';
import { fileUrl } from '../github.js';

export function renderModels(root) {
  root.className = 'view';

  let query = '';
  let filter = 'all';
  let providerFilter = 'all';
  const collapsed = new Set();

  const FILTERS = [
    { id: 'all', label: 'All' },
    { id: 'active', label: 'Active' },
    { id: 'inactive', label: 'Inactive' },
    { id: 'reasoning', label: 'Reasoning' },
    { id: 'required', label: 'Mandatory' },
    { id: 'vision', label: 'Vision' },
    { id: 'tools', label: 'Tools' }
  ];

  function matches(model) {
    if (providerFilter !== 'all' && model.provider !== providerFilter) return false;
    if (filter === 'active' && !modelActive(model.id, model.provider)) return false;
    if (filter === 'inactive' && modelActive(model.id, model.provider)) return false;
    if (filter === 'reasoning' && !model.reasoning) return false;
    if (filter === 'required' && !model.reasoningRequired) return false;
    if (filter === 'vision' && !model.vision) return false;
    if (filter === 'tools' && !model.tools) return false;
    if (query) {
      const hay = (model.name + ' ' + model.id + ' ' + model.providerName).toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  }

  function providersWithKeys() {
    return PROVIDERS.filter((p) => keysFor(p.id).length);
  }

  function kpisHtml() {
    const s = dbStats();
    const reasoning = allModels().filter((m) => m.reasoning).length;
    const required = allModels().filter((m) => m.reasoningRequired).length;
    return (
      '<div class="kpi"><span class="kpi-label">Models</span><span class="kpi-value">' + s.total +
      '</span><span class="kpi-foot">' + PROVIDERS.length + ' providers</span></div>' +
      '<div class="kpi"><span class="kpi-label">Active</span><span class="kpi-value ok">' + s.active +
      '</span><span class="kpi-foot">' + s.inactive + ' inactive</span></div>' +
      '<div class="kpi"><span class="kpi-label">Reasoning</span><span class="kpi-value">' + reasoning +
      '</span><span class="kpi-foot">toggle available</span></div>' +
      '<div class="kpi"><span class="kpi-label">Mandatory</span><span class="kpi-value warn">' + required +
      '</span><span class="kpi-foot">always on</span></div>'
    );
  }

  function rowHtml(model) {
    const active = modelActive(model.id, model.provider);
    const tags = [];
    if (model.reasoning) tags.push('<span class="badge violet">reasoning</span>');
    if (model.reasoningRequired) tags.push('<span class="badge warn locked">' + icon('lock') + 'required</span>');
    if (model.vision) tags.push('<span class="badge info">vision</span>');
    if (model.tools) tags.push('<span class="badge">tools</span>');
    if (model.router) tags.push('<span class="badge violet">router</span>');
    if (model.discovered) tags.push('<span class="badge info">fetched</span>');
    if (model.ctx) tags.push('<span class="badge">' + Math.round(model.ctx / 1000) + 'k ctx</span>');
    return (
      '<div class="model-row' + (active ? '' : ' off') + '">' +
      '<div class="model-main"><div class="model-name">' + escapeHtml(model.name) + '</div>' +
      '<div class="model-id" title="' + escapeHtml(model.id) + '">' + escapeHtml(model.id) + '</div>' +
      '<div class="model-tags">' + tags.join('') + '</div></div>' +
      '<label class="switch compact" title="' + (active ? 'Deactivate' : 'Activate') + '">' +
      '<input type="checkbox" data-model="' + escapeHtml(model.id) + '" data-provider="' + escapeHtml(model.provider) + '"' + (active ? ' checked' : '') + '>' +
      '<span class="track"></span></label></div>'
    );
  }

  function renderList() {
    const host = root.querySelector('#modelList');
    if (!host) return;
    const shown = allModels().filter(matches);
    const count = root.querySelector('#modelCount');
    if (count) count.textContent = shown.length + ' shown';

    if (!shown.length) {
      host.innerHTML = emptyState('search', 'No models match', 'Try a different search or switch the filter back to All.',
        '<button type="button" class="btn sm outline" data-filter="all">Reset filter</button>');
      return;
    }

    const groups = {};
    shown.forEach((m) => {
      (groups[m.provider] = groups[m.provider] || []).push(m);
    });

    host.innerHTML = Object.entries(groups)
      .map(([pid, models]) => {
        const provider = getProvider(pid);
        const all = modelsForProvider(pid);
        const activeCount = all.filter((m) => modelActive(m.id, m.provider)).length;
        const allOn = activeCount === all.length;
        return (
          '<div class="model-group' + (collapsed.has(pid) ? ' collapsed' : '') + '" data-group-wrap="' + pid + '">' +
          '<div class="model-group-head" data-grouphead="' + pid + '">' +
          '<span class="prov-mark" style="width:26px;height:26px;border-radius:8px;font-size:8px;background:' + provider.accent + '">' +
          escapeHtml(provider.mark) + '</span>' +
          '<span class="mg-name">' + escapeHtml(provider.name) + '</span>' +
          '<span class="mg-count">' + activeCount + '/' + all.length + '</span>' +
          '<label class="switch compact" style="margin-left:6px" title="Toggle every ' + escapeHtml(provider.name) + ' model">' +
          '<input type="checkbox" data-group="' + pid + '"' + (allOn ? ' checked' : '') + '><span class="track"></span></label>' +
          icon('chevronDown') + '</div>' +
          '<div class="model-list">' + models.map(rowHtml).join('') + '</div></div>'
        );
      })
      .join('');
  }

  function syncLine() {
    if (!state.gh.token) {
      return '<span class="badge">local only</span> <span class="tiny dim">add a token to commit statuses</span>';
    }
    if (state.gh.lastError) {
      return '<span class="badge err">sync error</span> <span class="tiny dim">' + escapeHtml(state.gh.lastError.slice(0, 70)) + '</span>';
    }
    if (state.db.dirty) {
      return '<span class="badge warn">uncommitted</span> <span class="tiny dim">auto-sync ' +
        (state.prefs.autoSync ? 'on' : 'off') + '</span>';
    }
    const link = fileUrl(state.gh);
    return '<span class="badge ok">clean</span> <span class="tiny dim">' + (state.gh.lastSync ? 'synced ' + timeAgo(state.gh.lastSync) : 'ready') + '</span>' +
      (link ? ' <a class="tiny" style="color:var(--cyan)" target="_blank" rel="noopener" href="' + escapeHtml(link) + '">open db.json</a>' : '');
  }

  function html() {
    const ready = providersWithKeys();
    return (
      '<div class="view-head"><div class="eyebrow">registry</div>' +
      '<h1 class="view-title">Model registry</h1>' +
      '<p class="view-sub">Switch models on or off. Only active models appear in the chat picker. This registry — not your keys — is what gets committed to GitHub.</p></div>' +

      '<div class="card flat" style="padding:12px;margin-bottom:12px">' +
      '<div class="row-between" style="flex-wrap:wrap;gap:8px">' +
      '<div class="row" id="syncLine" style="gap:6px;flex-wrap:wrap">' + syncLine() + '</div>' +
      '<div class="btn-row">' +
      '<button type="button" class="btn xs outline" data-gh="pull">' + icon('download') + 'Pull</button>' +
      '<button type="button" class="btn xs primary" data-gh="push">' + icon('upload') + 'Push to GitHub</button>' +
      '</div></div></div>' +

      '<div class="kpis" id="modelKpis">' + kpisHtml() + '</div>' +

      '<div class="card flat" style="margin-top:12px;padding:12px">' +
      '<div class="section-title">' + icon('refresh') + 'Live catalog</div>' +
      '<p class="tiny dim" style="margin-top:4px">Ask a provider which models your saved key can use. New ids are added to the registry and sync with <span class="mono">db.json</span>.</p>' +
      (ready.length
        ? '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap">' +
          '<select class="select" id="fetchProvider" style="min-width:150px;width:auto">' +
          ready.map((p) => '<option value="' + p.id + '">' + escapeHtml(p.name) + '</option>').join('') +
          '</select>' +
          '<button type="button" class="btn sm primary" data-fetch="one">' + icon('download') + 'Fetch models</button>' +
          (ready.length > 1
            ? '<button type="button" class="btn sm outline" data-fetch="all">' + icon('refresh') + 'Fetch all ' + ready.length + '</button>'
            : '') +
          '</div>'
        : '<p class="hint" style="margin-top:8px">Add a key first, then fetch its live catalog. ' +
          '<a href="#/keys" style="color:var(--cyan)">Open keys</a></p>') +
      '</div>' +

      '<div class="card flat" style="margin-top:12px;padding:12px">' +
      '<div class="input-group">' +
      '<span style="display:grid;place-items:center;color:var(--dim);padding-left:4px">' + icon('search') + '</span>' +
      '<input class="input" id="modelSearch" placeholder="Search name, id or provider…" value="' + escapeHtml(query) + '" autocomplete="off"></div>' +
      '<div class="row-between" style="margin-top:9px;gap:8px;flex-wrap:wrap">' +
      '<div class="chips scroll" style="margin:0;padding:0">' +
      FILTERS.map((f) => '<button type="button" class="chip ' + (filter === f.id ? 'active' : '') + '" data-filter="' + f.id + '">' + f.label + '</button>').join('') +
      '</div>' +
      '<select class="select" id="providerFilter" style="width:auto;min-width:140px;min-height:34px;font-size:11.5px;padding:5px 30px 5px 9px">' +
      '<option value="all">Every provider</option>' +
      PROVIDERS.map((p) => '<option value="' + p.id + '"' + (providerFilter === p.id ? ' selected' : '') + '>' + escapeHtml(p.name) + '</option>').join('') +
      '</select></div></div>' +

      '<div class="section"><div class="section-head"><div class="section-title">' + icon('cpu') + 'Catalog</div>' +
      '<span class="tiny dim" id="modelCount"></span></div>' +
      '<div id="modelList"></div></div>' +

      '<p class="hint" style="margin-top:16px">' + icon('github') +
      ' Statuses and settings live in <span class="mono">db.json</span>, committed through the GitHub Contents API with the token you saved locally. The built-in catalog ships with the app; fetched model ids sync too.</p>'
    );
  }

  function paint() {
    const y = window.scrollY;
    root.innerHTML = html();
    renderList();
    window.scrollTo(0, y);
  }

  root.innerHTML = html();
  renderList();

  root.addEventListener('input', (event) => {
    if (event.target.id === 'modelSearch') {
      query = event.target.value.trim().toLowerCase();
      renderList();
    }
  });

  root.addEventListener('change', (event) => {
    const target = event.target;
    if (target.dataset.model) {
      setModelActive(target.dataset.model, target.checked, target.dataset.provider);
      renderList();
      const kp = root.querySelector('#modelKpis');
      if (kp) kp.innerHTML = kpisHtml();
      const line = root.querySelector('#syncLine');
      if (line) line.innerHTML = syncLine();
      return;
    }
    if (target.dataset.group) {
      const ids = modelsForProvider(target.dataset.group).map((m) => m.id);
      setModelsActive(target.dataset.group, ids, target.checked);
      renderList();
      const kp = root.querySelector('#modelKpis');
      if (kp) kp.innerHTML = kpisHtml();
      toast((target.checked ? 'Enabled ' : 'Disabled ') + ids.length + ' models', 'ok', 1800);
      return;
    }
    if (target.id === 'providerFilter') {
      providerFilter = target.value;
      renderList();
    }
  });

  root.addEventListener('click', async (event) => {
    const chip = event.target.closest('[data-filter]');
    if (chip) {
      filter = chip.dataset.filter;
      paint();
      return;
    }

    const head = event.target.closest('[data-grouphead]');
    if (head) {
      if (event.target.closest('.switch')) return;
      const pid = head.dataset.grouphead;
      if (collapsed.has(pid)) collapsed.delete(pid);
      else collapsed.add(pid);
      const wrap = head.closest('[data-group-wrap]');
      if (wrap) wrap.classList.toggle('collapsed');
      return;
    }

    const fetchBtn = event.target.closest('[data-fetch]');
    if (fetchBtn) {
      const select = root.querySelector('#fetchProvider');
      const targets = fetchBtn.dataset.fetch === 'all'
        ? providersWithKeys()
        : [getProvider(select ? select.value : '')].filter(Boolean);
      const withKeys = targets.filter((p) => activeKeyFor(p.id));
      if (!withKeys.length) {
        toast('Add a key first.', 'warn');
        return;
      }
      setBusy(fetchBtn, true, 'Fetching');
      let added = 0;
      const failures = [];
      for (const provider of withKeys) {
        const keyRec = activeKeyFor(provider.id);
        try {
          const ids = await listModels({
            providerId: provider.id,
            key: keyRec.key,
            baseUrl: provider.id === 'custom' ? state.prefs.customBaseUrl : provider.baseUrl,
            timeout: Math.max(8, Number(state.prefs.timeout) || 20) * 1000
          });
          added += mergeFetchedModels(provider.id, ids);
        } catch (err) {
          failures.push(
            provider.name + ' — ' +
              explainError(err, {
                baseUrl: provider.id === 'custom' ? state.prefs.customBaseUrl : provider.baseUrl,
                timeout: state.prefs.timeout
              })
          );
        }
      }
      setBusy(fetchBtn, false);
      paint();
      if (added) {
        toast('Added ' + added + ' new model' + (added === 1 ? '' : 's'), 'ok', 3200);
      } else if (!failures.length) {
        toast('No new models — the registry is already current.', 'info', 2800);
      }
      failures.slice(0, 2).forEach((msg) => toast(msg, 'err', 4200));
      if (failures.length > 2) toast(failures.length + ' providers could not be fetched.', 'warn', 3200);
      return;
    }

    const gh = event.target.closest('[data-gh]');
    if (gh) {
      if (gh.dataset.gh === 'push') {
        setBusy(gh, true, 'Pushing');
        const res = await pushNow({});
        setBusy(gh, false);
        if (res) paint();
      } else {
        const ok = await confirmDialog({
          title: 'Pull db.json?',
          body: 'Remote model statuses and settings replace what is on this device. Keys are never touched.',
          confirmText: 'Pull'
        });
        if (ok) {
          setBusy(gh, true, 'Pulling');
          const res = await pullNow({});
          setBusy(gh, false);
          if (res) paint();
        }
      }
    }
  });
}
