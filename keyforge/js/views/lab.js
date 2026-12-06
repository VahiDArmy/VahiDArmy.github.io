/* AI Key Lab — Test Lab
   Batch matrix of keys × models with concurrency control, live results,
   error taxonomy, and exportable report.
*/

import {
  listSecrets,
  listTestResultsByBatch,
  putTestResult,
  ulid,
} from '../db.js';
import { isUnlocked, decryptJSON } from '../crypto.js';
import { getProvider, listProviders, testKey as runProviderTest } from '../providers/index.js';

const $ = (sel, root = document) => root.querySelector(sel);

let container = null;
let secrets = [];
let selectedKeys = new Set();
let running = false;
let results = [];
let batchId = null;

export default async function renderLab(target) {
  container = target;
  if (!isUnlocked()) {
    renderLocked();
    return;
  }
  secrets = await listSecrets();
  renderUI();
}

function renderLocked() {
  container.innerHTML = `
    <div class="view__scroll">
      <div class="empty">
        <div class="empty__orb" aria-hidden="true"></div>
        <h1 class="empty__title">Vault locked</h1>
        <p class="empty__sub">Unlock the vault to run batch tests against your keys.</p>
        <button class="btn btn-primary" data-goto="vault">Go to Vault</button>
      </div>
    </div>
  `;
}

function renderUI() {
  container.innerHTML = `
    <div class="view__scroll">
      <div class="stack">
        <div>
          <h2 style="margin:0;font-size:18px;font-weight:700;letter-spacing:-0.01em">Test Lab</h2>
          <p class="muted" style="margin:2px 0 0;font-size:13px">
            Run diagnostics across multiple keys concurrently. Measures auth, latency, and error category.
          </p>
        </div>

        <div class="card">
          <h3 class="card__title">1. Select keys</h3>
          <p class="card__sub" style="margin-bottom:10px">Pick which keys to include in the batch.</p>
          ${secrets.length === 0 ? `
            <div class="center muted" style="padding:20px 0;">No keys yet. Add one in the Vault.</div>
          ` : `
            <div class="stack-sm">
              ${secrets.map(s => `
                <label class="row" style="gap:10px; cursor:pointer; padding:8px 10px; background:var(--surface-2); border-radius:10px; border:1px solid var(--border);">
                  <input type="checkbox" data-key-id="${s.id}" class="chk" ${selectedKeys.has(s.id) ? 'checked' : ''}>
                  <div class="grow" style="min-width:0">
                    <div class="mono truncate" style="font-size:13px; font-weight:600;">${maskHint(s.maskedHint)}</div>
                    <div class="muted" style="font-size:11px;">${s.provider}${s.label ? ` · ${escapeHtml(s.label)}` : ''}</div>
                  </div>
                </label>
              `).join('')}
            </div>
            <div class="row" style="margin-top:10px; gap:8px;">
              <button class="btn btn-sm btn-ghost" data-action="select-all">Select all</button>
              <button class="btn btn-sm btn-ghost" data-action="clear-all">Clear</button>
            </div>
          `}
        </div>

        <div class="card">
          <h3 class="card__title">2. Run tests</h3>
          <p class="card__sub" style="margin-bottom:10px">Sequential to respect rate limits. Each test = auth + small completion.</p>
          <button class="btn btn-primary btn-block" data-action="run" ${selectedKeys.size === 0 ? 'disabled' : ''}>
            Run ${selectedKeys.size} test${selectedKeys.size === 1 ? '' : 's'}
          </button>
        </div>

        <div class="card" id="results-card" ${results.length === 0 ? 'hidden' : ''}>
          <div class="row-between" style="margin-bottom:10px;">
            <h3 class="card__title" style="margin:0">Results</h3>
            <button class="btn btn-sm btn-ghost" data-action="export">Export JSON</button>
          </div>
          <div id="results-list" class="stack-sm"></div>
        </div>
      </div>
    </div>
  `;

  renderResults();
  wireEvents();
}

function wireEvents() {
  container.addEventListener('change', (e) => {
    const chk = e.target.closest('.chk');
    if (!chk) return;
    if (chk.checked) selectedKeys.add(chk.dataset.keyId);
    else selectedKeys.delete(chk.dataset.keyId);
    const runBtn = container.querySelector('[data-action="run"]');
    if (runBtn) {
      runBtn.textContent = `Run ${selectedKeys.size} test${selectedKeys.size === 1 ? '' : 's'}`;
      runBtn.disabled = selectedKeys.size === 0 || running;
    }
  });

  container.addEventListener('click', async (e) => {
    if (e.target.closest('[data-action="select-all"]')) {
      secrets.forEach(s => selectedKeys.add(s.id));
      container.querySelectorAll('.chk').forEach(c => c.checked = true);
      const runBtn = container.querySelector('[data-action="run"]');
      if (runBtn) {
        runBtn.textContent = `Run ${selectedKeys.size} tests`;
        runBtn.disabled = false;
      }
    }
    if (e.target.closest('[data-action="clear-all"]')) {
      selectedKeys.clear();
      container.querySelectorAll('.chk').forEach(c => c.checked = false);
      const runBtn = container.querySelector('[data-action="run"]');
      if (runBtn) { runBtn.disabled = true; runBtn.textContent = 'Run 0 tests'; }
    }
    if (e.target.closest('[data-action="run"]')) {
      await runBatch();
    }
    if (e.target.closest('[data-action="export"]')) {
      exportResults();
    }
  });
}

async function runBatch() {
  if (running || selectedKeys.size === 0) return;
  running = true;
  results = [];
  batchId = ulid();

  const runBtn = container.querySelector('[data-action="run"]');
  runBtn.disabled = true;
  runBtn.textContent = 'Running…';

  const card = $('#results-card');
  card.hidden = false;

  const keyList = secrets.filter(s => selectedKeys.has(s.id));

  for (const secret of keyList) {
    const entry = {
      id: ulid(),
      batchId,
      keyId: secret.id,
      provider: secret.provider,
      maskedHint: secret.maskedHint,
      label: secret.label,
      status: 'running',
      latency: null,
      error: null,
      errorType: null,
      createdAt: new Date().toISOString(),
    };
    results.push(entry);
    renderResults();

    try {
      const { apiKey } = await decryptJSON(secret.envelope);
      const res = await runProviderTest(secret.provider, apiKey);

      if (res.success) {
        entry.status = 'pass';
        entry.latency = res.latency;
        entry.model = res.model || null;
      } else {
        entry.status = 'fail';
        entry.error = res.error || 'Unknown error';
        entry.errorType = res.type || 'unknown';
        entry.latency = res.latency || null;
      }
    } catch (err) {
      entry.status = 'fail';
      entry.error = err.message;
      entry.errorType = 'crypto';
    }

    await putTestResult(entry);
    renderResults();
  }

  running = false;
  if (runBtn) {
    runBtn.disabled = false;
    runBtn.textContent = 'Run tests again';
  }
}

function renderResults() {
  const list = $('#results-list');
  if (!list) return;

  if (results.length === 0) {
    list.innerHTML = '';
    return;
  }

  const pass = results.filter(r => r.status === 'pass').length;
  const fail = results.filter(r => r.status === 'fail').length;
  const total = results.length;

  list.innerHTML = `
    <div class="row" style="gap:8px; margin-bottom:8px;">
      <span class="badge badge--ok">${pass} pass</span>
      <span class="badge badge--danger">${fail} fail</span>
      <span class="muted" style="font-size:12px;">${total} total</span>
    </div>
    ${results.map(r => renderResultRow(r)).join('')}
  `;
}

function renderResultRow(r) {
  let badge = '';
  let detail = '';
  if (r.status === 'running') {
    badge = '<span class="badge badge--warn">Running…</span>';
  } else if (r.status === 'pass') {
    badge = `<span class="badge badge--ok">Pass · ${r.latency}ms</span>`;
    if (r.model) detail = `<div class="muted" style="font-size:11px; margin-top:2px;">via ${escapeHtml(r.model)}</div>`;
  } else {
    badge = `<span class="badge badge--danger">${escapeHtml(r.errorType || 'fail')}</span>`;
    detail = `<div class="muted" style="font-size:11px; margin-top:2px; color:var(--danger);">${escapeHtml(truncate(r.error || '', 120))}</div>`;
  }

  return `
    <div class="card card--flat" style="padding:10px 12px;">
      <div class="row-between">
        <div class="grow" style="min-width:0">
          <div class="row" style="gap:6px;">
            <span class="mono truncate" style="font-size:13px; font-weight:600;">${maskHint(r.maskedHint)}</span>
            <span class="badge">${escapeHtml(r.provider)}</span>
          </div>
          ${detail}
        </div>
        ${badge}
      </div>
    </div>
  `;
}

function exportResults() {
  const blob = new Blob([JSON.stringify({ batchId, results }, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `test-lab-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function maskHint(hint) {
  if (!hint) return '••••';
  if (hint.length <= 10) return hint.slice(0, 3) + '••';
  return hint.slice(0, 6) + '…' + hint.slice(-4);
}

function truncate(s, n) {
  return s.length > n ? s.slice(0, n) + '…' : s;
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}
