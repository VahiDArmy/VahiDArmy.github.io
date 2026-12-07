/* AIFORGE — key test lab. */

import {
  state, allKeyPairs, keysFor, addResults, clearResults, updateKey, removeKey,
  dbStats, allModels, modelActive
} from '../store.js';
import { PROVIDERS, getProvider } from '../providers.js';
import { testKey, STATUS_META } from '../api.js';
import { icon, toast, confirmDialog, statusBadge, providerMark, emptyState } from '../ui.js';
import { escapeHtml, fmtMs, timeAgo, download, maskKey, fmtNum } from '../utils.js';
import { openAddKeySheet } from './keys.js';

export function renderLab(root) {
  root.className = 'view';

  let filter = 'all';
  let probe = !!state.prefs.deepProbe;
  let running = false;
  let abort = null;
  let progress = { done: 0, total: 0 };
  let results = [];

  function pairs() {
    const all = allKeyPairs();
    return filter === 'all' ? all : all.filter((p) => p.provider.id === filter);
  }

  function keyStats() {
    const all = allKeyPairs();
    const tested = all.map((p) => p.key.lastTest).filter((t) => t && t.status !== 'running');
    const ok = tested.filter((t) => t.status === 'ok');
    const latencies = ok.map((t) => t.ms).filter((n) => typeof n === 'number' && n > 0).sort((a, b) => a - b);
    const median = latencies.length ? latencies[Math.floor(latencies.length / 2)] : null;
    const covered = new Set(all.map((p) => p.provider.id)).size;
    return { keys: all.length, covered, healthy: ok.length, tested: tested.length, median };
  }

  function kpisHtml() {
    const s = keyStats();
    const stats = dbStats();
    return (
      '<div class="kpi"><span class="kpi-label">Keys stored</span><span class="kpi-value">' +
      s.keys + '</span><span class="kpi-foot">' + s.tested + ' tested</span></div>' +
      '<div class="kpi"><span class="kpi-label">Providers</span><span class="kpi-value">' +
      s.covered + '<small>/' + PROVIDERS.length + '</small></span><span class="kpi-foot">' + stats.active + ' models active</span></div>' +
      '<div class="kpi"><span class="kpi-label">Healthy</span><span class="kpi-value ' +
      (s.healthy ? 'ok' : '') + '">' + s.healthy + '</span><span class="kpi-foot">' +
      (s.tested ? s.tested - s.healthy + ' failing' : 'no runs yet') + '</span></div>' +
      '<div class="kpi"><span class="kpi-label">Median latency</span><span class="kpi-value">' +
      (s.median ? fmtMs(s.median).replace('ms', '<small>ms</small>') : '—') + '</span><span class="kpi-foot">list endpoint</span></div>'
    );
  }

  function keyRowHtml(provider, key) {
    const lt = key.lastTest;
    const status = lt ? lt.status : 'untested';
    return (
      '<div class="key-line" data-keyrow="' + provider.id + ':' + key.id + '">' +
      '<div class="k-main">' +
      '<div class="k-label">' + escapeHtml(key.label) + statusBadge(status) + '</div>' +
      '<div class="k-val">' + escapeHtml(maskKey(key.key)) +
      (lt && lt.ms ? ' · ' + fmtMs(lt.ms) : '') +
      (lt && lt.models ? ' · ' + lt.models + ' models' : '') + '</div>' +
      (lt && lt.probe
        ? '<div class="test-meta">' + icon('bolt') + 'probe ' + escapeHtml(lt.probe.model || '') +
          (lt.probe.ttft ? ' · ' + Math.round(lt.probe.ttft) + 'ms ttft' : '') +
          (lt.probe.error ? ' · ' + escapeHtml(String(lt.probe.error).slice(0, 70)) : '') + '</div>'
        : '') +
      (lt && lt.error ? '<div class="test-meta" style="color:#fecdd3">' + escapeHtml(String(lt.error).slice(0, 120)) + '</div>' : '') +
      '</div>' +
      '<span class="k-act">' +
      '<button type="button" data-test="' + key.id + '" data-provider="' + provider.id + '" title="Test this key">' + icon('play') + '</button>' +
      '<button type="button" data-delkey="' + key.id + '" data-provider="' + provider.id + '" title="Remove key">' + icon('trash') + '</button>' +
      '</span></div>'
    );
  }

  function providerCardHtml(provider) {
    const list = keysFor(provider.id);
    const okCount = list.filter((k) => k.lastTest && k.lastTest.status === 'ok').length;
    return (
      '<div class="prov" style="--pc:' + provider.accent + '">' +
      '<div class="prov-head">' + providerMark(provider) +
      '<div style="min-width:0"><div class="prov-name">' + escapeHtml(provider.name) + '</div>' +
      '<div class="prov-sub">' + (provider.adapter === 'gemini' ? 'native adapter' : 'openai-compatible') +
      ' · ' + (provider.custom ? 'custom models' : allModels().filter((m) => m.provider === provider.id).length + ' models') + '</div></div>' +
      '<span class="prov-rate">' + (list.length ? okCount + '/' + list.length : '—') + '</span></div>' +
      (list.length
        ? list.map((k) => keyRowHtml(provider, k)).join('')
        : '<div class="key-empty"><span>No key stored</span>' +
          '<button type="button" class="btn xs" data-addkey="' + provider.id + '">' + icon('plus') + 'Add</button></div>') +
      '</div>'
    );
  }

  function resultsHtml() {
    if (!state.results.length) {
      return emptyState('activity', 'No test history yet', 'Run a pass and every key gets a timestamped verdict with latency and model count.');
    }
    return (
      '<div class="table-wrap"><table class="table"><thead><tr>' +
      '<th>Key</th><th>Provider</th><th>Status</th><th class="num">Latency</th><th class="num">Models</th><th>When</th>' +
      '</tr></thead><tbody>' +
      state.results
        .slice(0, 18)
        .map(
          (r) =>
            '<tr><td>' + escapeHtml(r.keyLabel || '—') + '</td>' +
            '<td>' + escapeHtml(r.providerName || r.provider) + '</td>' +
            '<td>' + statusBadge(r.status) + '</td>' +
            '<td class="num">' + (r.ms ? fmtMs(r.ms) : '—') + '</td>' +
            '<td class="num">' + (r.models || 0) + '</td>' +
            '<td class="tiny dim">' + timeAgo(r.at) + '</td></tr>'
        )
        .join('') +
      '</tbody></table></div>'
    );
  }

  function html() {
    const providerChips =
      '<button type="button" class="chip ' + (filter === 'all' ? 'active' : '') + '" data-filter="all">All <span class="n">' +
      allKeyPairs().length + '</span></button>' +
      PROVIDERS.filter((p) => keysFor(p.id).length).map(
        (p) =>
          '<button type="button" class="chip ' + (filter === p.id ? 'active' : '') + '" data-filter="' + p.id + '">' +
          escapeHtml(p.name) + ' <span class="n">' + keysFor(p.id).length + '</span></button>'
      ).join('');

    return (
      '<div class="view-head"><div class="eyebrow">diagnostics</div>' +
      '<h1 class="view-title">Key Test Lab</h1>' +
      '<p class="view-sub">Probe every free endpoint you have. The lab lists models, optionally sends a one-token chat, and keeps a latency history on this device.</p></div>' +

      '<div class="hero"><div class="eyebrow" style="color:#cfc4ff">live probe</div>' +
      '<h2>One pass.<br>Every key, measured.</h2>' +
      '<p>Model listing is the cheapest valid call. Deep probe adds a real streaming completion so you measure first-token latency too.</p>' +
      '<div class="hero-actions">' +
      '<button type="button" class="btn primary" data-run ' + (running ? 'disabled' : '') + '>' +
      icon(running ? 'loader' : 'flask') + (running ? 'Testing…' : 'Run all tests') + '</button>' +
      (running ? '<button type="button" class="btn outline" data-stop>' + icon('stop') + 'Stop</button>' : '') +
      '<div class="seg" role="group" aria-label="Probe depth">' +
      '<button type="button" class="' + (!probe ? 'active' : '') + '" data-probe="0">List only</button>' +
      '<button type="button" class="' + (probe ? 'active' : '') + '" data-probe="1">Deep probe</button>' +
      '</div></div>' +
      '<div class="hero-stat"><b>' + fmtNum(allModels().filter((m) => modelActive(m.id, m.provider)).length) + '</b>models active</div>' +
      '</div>' +

      '<div class="kpis" id="labKpis" style="margin-top:12px">' + kpisHtml() + '</div>' +

      (running || progress.total
        ? '<div class="card flat" style="margin-top:10px;padding:12px" id="runProgress">' +
          '<div class="row-between" style="margin-bottom:7px"><span class="tiny muted">Batch progress</span>' +
          '<span class="tiny mono" id="runText">' + progress.done + ' / ' + progress.total + '</span></div>' +
          '<div class="progress"><i id="runBar" style="width:' + (progress.total ? (progress.done / progress.total) * 100 : 0) + '%"></i></div></div>'
        : '') +

      '<div class="section"><div class="section-head"><div class="section-title">' + icon('flask') + 'Providers</div>' +
      '<span class="tiny dim">' + pairs().length + ' keys in scope</span></div>' +
      '<div class="chips scroll" style="margin-bottom:11px">' + providerChips + '</div>' +
      '<div class="grid-auto">' + PROVIDERS.map(providerCardHtml).join('') + '</div></div>' +

      '<div class="section"><div class="section-head"><div class="section-title">' + icon('activity') + 'Recent results</div>' +
      '<div class="btn-row">' +
      (state.results.length ? '<button type="button" class="btn xs outline" data-export>' + icon('download') + 'JSON</button>' : '') +
      (state.results.length ? '<button type="button" class="btn xs ghost" data-clear-results>Clear</button>' : '') +
      '</div></div>' + resultsHtml() + '</div>' +

      '<p class="hint" style="margin-top:18px">Test results are local and temporary. Only model statuses and settings are committed to <span class="mono">db.json</span>.</p>'
    );
  }

  function paint() {
    const y = window.scrollY;
    root.innerHTML = html();
    window.scrollTo(0, y);
  }

  function refreshRow(providerId, keyId) {
    const row = root.querySelector('[data-keyrow="' + providerId + ':' + keyId + '"]');
    const provider = getProvider(providerId);
    const key = keysFor(providerId).find((k) => k.id === keyId);
    if (row && provider && key) row.outerHTML = keyRowHtml(provider, key);
    const kp = root.querySelector('#labKpis');
    if (kp) kp.innerHTML = kpisHtml();
  }

  function paintProgress() {
    const bar = root.querySelector('#runBar');
    const text = root.querySelector('#runText');
    if (bar) bar.style.width = (progress.total ? (progress.done / progress.total) * 100 : 0) + '%';
    if (text) text.textContent = progress.done + ' / ' + progress.total;
  }

  async function execute(provider, key, signal) {
    updateKey(provider.id, key.id, { lastTest: { status: 'running', at: Date.now(), ms: null, models: null } });
    refreshRow(provider.id, key.id);
    const res = await testKey({
      providerId: provider.id,
      key: key.key,
      probe,
      baseUrl: provider.id === 'custom' ? state.prefs.customBaseUrl : provider.baseUrl,
      timeout: Math.max(8, Number(state.prefs.timeout) || 20) * 1000,
      signal
    });
    const record = {
      provider: provider.id,
      providerName: provider.name,
      keyId: key.id,
      keyLabel: key.label,
      status: res.status,
      ms: res.ms,
      models: res.models || 0,
      at: Date.now(),
      error: res.error || null,
      probe: res.probe || null
    };
    updateKey(provider.id, key.id, { lastTest: record });
    refreshRow(provider.id, key.id);
    return record;
  }

  async function runAll() {
    if (running) return;
    const targets = pairs();
    if (!targets.length) {
      toast('Add a key before running the lab.', 'warn');
      return;
    }
    running = true;
    abort = new AbortController();
    results = [];
    progress = { done: 0, total: targets.length };
    paint();

    const queue = targets.slice();
    const width = Math.max(1, Math.min(4, Number(state.prefs.concurrency) || 2));
    const workers = Array.from({ length: Math.min(width, queue.length) }, async () => {
      while (queue.length && abort && !abort.signal.aborted) {
        const pair = queue.shift();
        if (!pair) break;
        const record = await execute(pair.provider, pair.key, abort.signal);
        results.push(record);
        progress.done++;
        paintProgress();
      }
    });
    await Promise.all(workers);

    running = false;
    abort = null;
    if (results.length) addResults(results);
    const healthy = results.filter((r) => r.status === 'ok').length;
    paint();
    if (!results.length) return;
    toast(
      healthy + '/' + results.length + ' keys healthy',
      healthy === results.length ? 'ok' : healthy ? 'warn' : 'err',
      3400
    );
  }

  async function testSingle(providerId, keyId) {
    const provider = getProvider(providerId);
    const key = keysFor(providerId).find((k) => k.id === keyId);
    if (!provider || !key) return;
    const record = await execute(provider, key, null);
    addResults([record]);
    toast(
      provider.name + ': ' + (STATUS_META[record.status] ? STATUS_META[record.status].label : record.status),
      record.status === 'ok' ? 'ok' : 'warn',
      2600
    );
    paint();
  }

  root.innerHTML = html();

  root.addEventListener('click', async (event) => {
    const filterBtn = event.target.closest('[data-filter]');
    if (filterBtn) {
      filter = filterBtn.dataset.filter;
      paint();
      return;
    }

    const probeBtn = event.target.closest('[data-probe]');
    if (probeBtn) {
      probe = probeBtn.dataset.probe === '1';
      state.prefs.deepProbe = probe;
      paint();
      return;
    }

    if (event.target.closest('[data-run]')) return runAll();
    if (event.target.closest('[data-stop]')) {
      if (abort) abort.abort();
      toast('Stopping after the current request…', 'warn');
      return;
    }

    const testBtn = event.target.closest('[data-test]');
    if (testBtn) {
      await testSingle(testBtn.dataset.provider, testBtn.dataset.test);
      return;
    }

    const addBtn = event.target.closest('[data-addkey]');
    if (addBtn) {
      openAddKeySheet(addBtn.dataset.addkey, () => paint());
      return;
    }

    const delBtn = event.target.closest('[data-delkey]');
    if (delBtn) {
      const ok = await confirmDialog({
        title: 'Remove this key?',
        body: 'The key is deleted from this device. Test history for it stays.',
        confirmText: 'Remove',
        danger: true
      });
      if (ok) {
        removeKey(delBtn.dataset.provider, delBtn.dataset.delkey);
        paint();
        toast('Key removed', 'ok');
      }
      return;
    }

    if (event.target.closest('[data-export]')) {
      download('aiforge-results.json', JSON.stringify(state.results, null, 2));
      return;
    }

    if (event.target.closest('[data-clear-results]')) {
      const ok = await confirmDialog({ title: 'Clear test history?', body: 'Only local results are removed. Keys stay.', confirmText: 'Clear' });
      if (ok) {
        clearResults();
        paint();
      }
    }
  });

  return () => {
    if (abort) abort.abort();
  };
}
