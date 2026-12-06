import {
  listSecrets, putSecret, deleteSecret, ulid,
} from '../db.js';
import { testKey as runProviderTest } from '../providers/index.js';

const $ = (sel, root = document) => root.querySelector(sel);
let container = null;
let secrets = [];
let listenersBound = false;

const PROVIDER_PRESETS = [
  { id: 'openrouter', name: 'OpenRouter', keyHint: 'sk-or-v1-…' },
  { id: 'gemini', name: 'Google Gemini', keyHint: 'AIza…' },
  { id: 'groq', name: 'Groq', keyHint: 'gsk_…' },
  { id: 'mistral', name: 'Mistral', keyHint: '…' },
  { id: 'cerebras', name: 'Cerebras', keyHint: 'csk-…' },
  { id: 'sambanova', name: 'SambaNova', keyHint: '…' },
  { id: 'nvidia', name: 'NVIDIA NIM', keyHint: 'nvapi-…' },
  { id: 'cohere', name: 'Cohere', keyHint: '…' },
  { id: 'together', name: 'Together AI', keyHint: '…' },
  { id: 'huggingface', name: 'Hugging Face', keyHint: 'hf_…' },
  { id: 'github', name: 'GitHub Models', keyHint: 'ghp_…' },
  { id: 'cloudflare', name: 'Cloudflare Workers AI', keyHint: '…' },
  { id: 'fireworks', name: 'Fireworks', keyHint: '…' },
  { id: 'hyperbolic', name: 'Hyperbolic', keyHint: '…' },
  { id: 'novita', name: 'Novita', keyHint: '…' },
  { id: 'custom', name: 'Custom OpenAI-compatible', keyHint: 'sk-…' },
];

export default async function renderVault(target) {
  container = target;
  App.setVaultStatus({ locked: false, configured: true });
  
  // Attach listeners only once to prevent duplicate toasts
  if (!listenersBound) {
    wireEvents();
    listenersBound = true;
  }
  
  secrets = await listSecrets();
  renderUI();
}

function renderUI() {
  const byProvider = groupByProvider(secrets);

  container.innerHTML = `
    <div class="view__scroll">
      <div class="stack">
        <div class="row-between">
          <div>
            <h2 style="margin:0;font-size:18px;font-weight:700;letter-spacing:-0.01em">Key Vault</h2>
            <p class="muted" style="margin:2px 0 0;font-size:13px">${secrets.length} key${secrets.length === 1 ? '' : 's'} saved locally</p>
          </div>
          <button class="btn btn-sm btn-primary" data-action="add-key">+ Add key</button>
        </div>
        ${secrets.length === 0 ? renderEmptyKeys() : Object.entries(byProvider).map(([providerId, list]) => renderProviderGroup(providerId, list)).join('')}
        <div class="hr"></div>
        <div class="row" style="gap:10px">
          <button class="btn btn-sm btn-ghost grow" data-action="export">⤓ Export Workspace</button>
        </div>
      </div>
    </div>
  `;
}

function renderEmptyKeys() {
  return `
    <div class="empty" style="min-height:40vh;padding:24px 12px">
      <div style="font-size:40px;line-height:1">🔑</div>
      <h3 style="margin:0;font-size:16px;font-weight:650">No keys yet</h3>
      <p class="empty__sub" style="font-size:13px">Add a free API key for any supported provider.</p>
      <button class="btn btn-primary" data-action="add-key">Add your first key</button>
    </div>
  `;
}

function renderProviderGroup(providerId, list) {
  const preset = PROVIDER_PRESETS.find((p) => p.id === providerId);
  const name = preset ? preset.name : providerId;
  return `
    <div class="stack-sm">
      <div class="row" style="gap:8px;padding:0 2px">
        <span class="badge badge--accent">${escapeHtml(name)}</span>
        <span class="muted" style="font-size:12px">${list.length} key${list.length === 1 ? '' : 's'}</span>
      </div>
      ${list.map(renderKeyCard).join('')}
    </div>
  `;
}

function renderKeyCard(secret) {
  const masked = maskKey(secret.maskedHint || '');
  const testState = secret.lastTestResult;
  
  let testBadge = '';
  if (testState) {
    if (testState.success) testBadge = `<span class="badge badge--ok">Pass · ${testState.latency}ms</span>`;
    else testBadge = `<span class="badge badge--danger" title="${escapeHtml(testState.error)}">Fail</span>`;
  }

  return `
    <div class="card" data-key-id="${secret.id}">
      <div class="row-between">
        <div class="grow" style="min-width:0">
          <div class="row" style="gap:6px">
            <span class="mono truncate" style="font-size:14px;font-weight:600">${masked}</span>
            ${secret.label ? `<span class="badge">${escapeHtml(secret.label)}</span>` : ''}
            ${testBadge}
          </div>
          <div class="muted" style="font-size:12px;margin-top:2px">Added ${formatRelative(secret.createdAt)}</div>
        </div>
        <div class="row" style="gap:4px">
          <button class="btn-icon" data-action="copy-key" data-key-id="${secret.id}" title="Copy key" aria-label="Copy key">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>
          </button>
          <button class="btn-icon" data-action="test-key" data-key-id="${secret.id}" title="Test key" aria-label="Test key">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3"/></svg>
          </button>
          <button class="btn-icon" data-action="delete-key" data-key-id="${secret.id}" title="Delete key" aria-label="Delete key" style="color:var(--danger)">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>
          </button>
        </div>
      </div>
    </div>
  `;
}

function wireEvents() {
  container.addEventListener('click', async (e) => {
    const addKey = e.target.closest('[data-action="add-key"]');
    if (addKey) { renderAddKeySheet(); return; }

    const copy = e.target.closest('[data-action="copy-key"]');
    if (copy) {
      const id = copy.dataset.keyId;
      const secret = secrets.find((s) => s.id === id);
      if (!secret) return;
      try {
        await navigator.clipboard.writeText(secret.apiKey);
        App.toast('Key copied to clipboard', { type: 'ok' });
      } catch {
        App.toast('Could not copy', { type: 'danger' });
      }
      return;
    }

    const testBtn = e.target.closest('[data-action="test-key"]');
    if (testBtn) {
      const id = testBtn.dataset.keyId;
      const secret = secrets.find((s) => s.id === id);
      if (!secret) return;

      const icon = testBtn.innerHTML;
      testBtn.innerHTML = '⏳';
      testBtn.disabled = true;

      try {
        const result = await runProviderTest(secret.provider, secret.apiKey);
        secret.lastTestResult = result;
        secret.lastTestedAt = new Date().toISOString();
        await putSecret(secret);
        
        if (result.success) App.toast(`Test passed in ${result.latency}ms`, { type: 'ok' });
        else App.toast(`Test failed: ${result.error}`, { type: 'danger' });
      } catch (err) {
        App.toast(err.message, { type: 'danger' });
      } finally {
        testBtn.innerHTML = icon;
        testBtn.disabled = false;
        secrets = await listSecrets();
        renderUI();
      }
      return;
    }

    const del = e.target.closest('[data-action="delete-key"]');
    if (del) {
      const id = del.dataset.keyId;
      if (confirm('Delete this key permanently?')) {
        await deleteSecret(id);
        App.toast('Key deleted', { type: 'info' });
        secrets = await listSecrets();
        renderUI();
      }
      return;
    }
  });
}

function renderAddKeySheet() {
  const overlay = document.createElement('div');
  overlay.className = 'overlay';
  overlay.style.zIndex = '110';
  overlay.innerHTML = `
    <div class="palette" style="align-items:flex-end;padding:0">
      <div class="palette__box glass" style="max-width:100%;border-radius:22px 22px 0 0;padding:0">
        <div style="padding:18px 16px calc(18px + var(--safe-b))">
          <div class="row-between" style="margin-bottom:14px">
            <h3 style="margin:0;font-size:17px;font-weight:700">Add API key</h3>
            <button class="btn-icon" data-close style="width:32px;height:32px">✕</button>
          </div>
          <div class="stack-sm">
            <div class="field">
              <label class="field__label" for="add-provider">Provider</label>
              <select class="select" id="add-provider">
                ${PROVIDER_PRESETS.map((p) => `<option value="${p.id}">${p.name}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label class="field__label" for="add-label">Label (optional)</label>
              <input class="input" id="add-label" placeholder="e.g. personal, work" />
            </div>
            <div class="field">
              <label class="field__label" for="add-key">API key</label>
              <input class="input mono" id="add-key" type="password" placeholder="Paste your key" autocomplete="off" spellcheck="false" />
              <div class="field__hint" id="add-hint">Key is stored locally.</div>
            </div>
            <div class="row" style="gap:10px;margin-top:6px">
              <button class="btn btn-ghost grow" data-close>Cancel</button>
              <button class="btn btn-primary grow" data-save>Save key</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const providerSel = overlay.querySelector('#add-provider');
  const hint = overlay.querySelector('#add-hint');
  const keyInput = overlay.querySelector('#add-key');

  function updateHint() {
    const p = PROVIDER_PRESETS.find((x) => x.id === providerSel.value);
    hint.textContent = p ? `Expected format: ${p.keyHint}` : 'Key is stored locally.';
  }
  providerSel.addEventListener('change', updateHint);
  updateHint();

  function close() { overlay.remove(); }
  overlay.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', close));
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });

  overlay.querySelector('[data-save]').addEventListener('click', async () => {
    const provider = providerSel.value;
    const label = overlay.querySelector('#add-label').value.trim();
    const apiKey = keyInput.value.trim();

    if (!apiKey) { App.toast('Paste an API key', { type: 'warn' }); return; }

    const btn = overlay.querySelector('[data-save]');
    btn.disabled = true;
    btn.textContent = 'Saving…';

    try {
      const secret = {
        id: ulid(), 
        provider, 
        label: label || null, 
        maskedHint: maskForHint(apiKey), 
        apiKey,
        createdAt: new Date().toISOString(), 
        lastTestedAt: null, 
        lastTestResult: null,
      };
      await putSecret(secret);
      App.toast('Key saved', { type: 'ok' });
      close();
      secrets = await listSecrets();
      renderUI();
    } catch (err) {
      App.toast('Could not save key: ' + err.message, { type: 'danger' });
      btn.disabled = false;
      btn.textContent = 'Save key';
    }
  });
}

function groupByProvider(list) {
  const out = {};
  for (const s of list) (out[s.provider] ||= []).push(s);
  const order = PROVIDER_PRESETS.map((p) => p.id);
  return Object.fromEntries(
    Object.entries(out).sort((a, b) => {
      const ia = order.indexOf(a[0]);
      const ib = order.indexOf(b[0]);
      return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
    })
  );
}

function maskKey(hint) {
  if (!hint) return '•••• ••••';
  const s = String(hint);
  if (s.length <= 10) return s.slice(0, 3) + '••••' + s.slice(-2);
  return s.slice(0, 6) + '…' + s.slice(-4);
}

function maskForHint(apiKey) {
  const s = String(apiKey);
  if (s.length <= 8) return s.slice(0, 2) + '••';
  return s.slice(0, 6) + '••••' + s.slice(-4);
}

function formatRelative(iso) {
  if (!iso) return 'never';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}
