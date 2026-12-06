/* AI Key Lab — Vault view
   States:
   - loading        : reading vault metadata from IndexedDB
   - setup          : no vault configured — create passphrase
   - locked         : vault exists, passphrase required
   - unlocked       : key list with add/copy/test/delete
   - recovery       : (placeholder for export/import)
*/

import {
  getSetting,
  setSetting,
  listSecrets,
  putSecret,
  deleteSecret,
  countSecrets,
  ulid,
} from '../db.js';

import {
  createVault,
  unlockVault,
  lockVault,
  isUnlocked,
  encryptJSON,
  decryptJSON,
  passphraseStrength,
} from '../crypto.js';

const $ = (sel, root = document) => root.querySelector(sel);

let container = null;
let secrets = [];
let providers = []; // populated in Phase 3; for now use a static list

/* Static provider list for Phase 2 — Phase 3 replaces with real metadata */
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

/* ------------------------------------------------------------------ */
/* Entry point                                                         */
/* ------------------------------------------------------------------ */
export default async function renderVault(target) {
  container = target;
  container.innerHTML = renderLoading();
  await refresh();
}

async function refresh() {
  const salt = await getSetting('vault.salt', null);
  const verifier = await getSetting('vault.verifier', null);
  const configured = !!(salt && verifier);

  if (!configured) {
    App.setVaultStatus({ locked: false, configured: false });
    renderSetup();
    return;
  }

  if (!isUnlocked()) {
    App.setVaultStatus({ locked: true, configured: true });
    renderLocked();
    return;
  }

  App.setVaultStatus({ locked: false, configured: true });
  secrets = await listSecrets();
  renderUnlocked();
}

/* ------------------------------------------------------------------ */
/* Loading                                                             */
/* ------------------------------------------------------------------ */
function renderLoading() {
  return `
    <div class="view__scroll">
      <div class="stack">
        <div class="shimmer" style="height:64px"></div>
        <div class="shimmer" style="height:120px"></div>
        <div class="shimmer" style="height:120px"></div>
      </div>
    </div>
  `;
}

/* ------------------------------------------------------------------ */
/* Setup: no vault yet                                                 */
/* ------------------------------------------------------------------ */
function renderSetup() {
  container.innerHTML = `
    <div class="view__scroll">
      <div class="empty">
        <div class="empty__orb" aria-hidden="true"></div>
        <h1 class="empty__title">Create your vault</h1>
        <p class="empty__sub">
          API keys are encrypted at rest with AES-GCM 256-bit and a passphrase
          you choose. The passphrase is never stored anywhere. If you forget it,
          the keys cannot be recovered.
        </p>
        <button class="btn btn-primary btn-block" data-action="setup-start">Set passphrase</button>
        <p class="muted" style="font-size:12px">${PROVIDER_PRESETS.length} providers supported</p>
      </div>
    </div>
  `;

  container.addEventListener('click', (e) => {
    if (e.target.closest('[data-action="setup-start"]')) renderSetupForm();
  }, { once: true });
}

function renderSetupForm() {
  container.innerHTML = `
    <div class="view__scroll">
      <div class="stack">
        <div class="card card--pad-lg">
          <h2 class="card__title">Choose a passphrase</h2>
          <p class="card__sub" style="margin-bottom:14px">
            Minimum 8 characters. Longer is stronger. There is no recovery.
          </p>
          <div class="stack-sm">
            <div class="field">
              <label class="field__label" for="vault-pass">Passphrase</label>
              <input class="input" id="vault-pass" type="password" autocomplete="new-password" placeholder="At least 8 characters" />
              <div class="field__hint" id="vault-strength">—</div>
            </div>
            <div class="field">
              <label class="field__label" for="vault-pass2">Confirm passphrase</label>
              <input class="input" id="vault-pass2" type="password" autocomplete="new-password" placeholder="Repeat passphrase" />
            </div>
            <div class="field__hint" style="color:var(--warn)">
              ⚠️ If you forget this passphrase, your keys cannot be recovered.
            </div>
            <div class="row" style="gap:10px;margin-top:6px">
              <button class="btn btn-ghost grow" data-action="setup-cancel">Cancel</button>
              <button class="btn btn-primary grow" data-action="setup-create">Create vault</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  const pass = $('#vault-pass');
  const pass2 = $('#vault-pass2');
  const strength = $('#vault-strength');

  pass.addEventListener('input', () => {
    const s = passphraseStrength(pass.value);
    const colors = ['var(--danger)', 'var(--danger)', 'var(--warn)', 'var(--warn)', 'var(--ok)', 'var(--ok)', 'var(--ok)'];
    strength.textContent = pass.value ? `${s.label} (${s.score}/6)` : '—';
    strength.style.color = colors[s.score] || 'var(--muted)';
  });

  container.addEventListener('click', async (e) => {
    if (e.target.closest('[data-action="setup-cancel"]')) {
      renderSetup();
      return;
    }
    if (e.target.closest('[data-action="setup-create"]')) {
      const p1 = pass.value;
      const p2 = pass2.value;
      if (p1.length < 8) { App.toast('Passphrase must be at least 8 characters', { type: 'warn' }); return; }
      if (p1 !== p2) { App.toast('Passphrases do not match', { type: 'warn' }); return; }

      const btn = e.target.closest('[data-action="setup-create"]');
      btn.disabled = true;
      btn.textContent = 'Creating…';

      try {
        const { salt, verifier } = await createVault(p1);
        await setSetting('vault.salt', salt);
        await setSetting('vault.verifier', verifier);
        App.toast('Vault created — unlocked for this session', { type: 'ok' });
        await refresh();
      } catch (err) {
        console.error(err);
        App.toast('Could not create vault: ' + err.message, { type: 'danger' });
        btn.disabled = false;
        btn.textContent = 'Create vault';
      }
    }
  }, { once: false });
}

/* ------------------------------------------------------------------ */
/* Locked: passphrase required                                         */
/* ------------------------------------------------------------------ */
async function renderLocked() {
  const salt = await getSetting('vault.salt');
  const verifier = await getSetting('vault.verifier');

  container.innerHTML = `
    <div class="view__scroll">
      <div class="empty">
        <div class="empty__orb" aria-hidden="true" style="filter:grayscale(0.3) brightness(0.8)"></div>
        <h1 class="empty__title">Vault locked</h1>
        <p class="empty__sub">
          Enter your passphrase to decrypt your API keys. Nothing is sent to a server.
        </p>
        <div class="stack-sm" style="width:100%;max-width:360px;text-align:left">
          <div class="field">
            <label class="field__label" for="unlock-pass">Passphrase</label>
            <input class="input" id="unlock-pass" type="password" autocomplete="current-password" placeholder="Your vault passphrase" />
          </div>
          <button class="btn btn-primary btn-block" data-action="unlock">Unlock</button>
          <button class="btn btn-ghost btn-block" data-action="reset-vault">Forgot passphrase? Reset vault</button>
        </div>
      </div>
    </div>
  `;

  const pass = $('#unlock-pass');
  pass.focus();

  pass.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') unlock(salt, verifier, pass.value);
  });

  container.addEventListener('click', async (e) => {
    if (e.target.closest('[data-action="unlock"]')) {
      unlock(salt, verifier, pass.value);
    }
    if (e.target.closest('[data-action="reset-vault"]')) {
      if (confirm('This will delete all stored keys and vault metadata. This cannot be undone. Continue?')) {
        await setSetting('vault.salt', null);
        await setSetting('vault.verifier', null);
        // Note: secrets remain encrypted and undecryptable; offer cleanup in Phase 3.
        lockVault();
        App.toast('Vault reset. Existing encrypted keys are no longer decryptable.', { type: 'warn' });
        await refresh();
      }
    }
  });

  async function unlock(saltB64, verifierPayload, passphrase) {
    if (!passphrase) { App.toast('Enter your passphrase', { type: 'warn' }); return; }
    const btn = $('[data-action="unlock"]');
    if (btn) { btn.disabled = true; btn.textContent = 'Unlocking…'; }

    const ok = await unlockVault(passphrase, saltB64, verifierPayload);
    if (ok) {
      App.toast('Vault unlocked', { type: 'ok' });
      await refresh();
    } else {
      App.toast('Wrong passphrase', { type: 'danger' });
      if (btn) { btn.disabled = false; btn.textContent = 'Unlock'; }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Unlocked: key management                                            */
/* ------------------------------------------------------------------ */
function renderUnlocked() {
  const byProvider = groupByProvider(secrets);

  container.innerHTML = `
    <div class="view__scroll">
      <div class="stack">
        <div class="row-between">
          <div>
            <h2 style="margin:0;font-size:18px;font-weight:700;letter-spacing:-0.01em">Key Vault</h2>
            <p class="muted" style="margin:2px 0 0;font-size:13px">
              ${secrets.length} key${secrets.length === 1 ? '' : 's'} · encrypted at rest
            </p>
          </div>
          <button class="btn btn-sm btn-primary" data-action="add-key">+ Add key</button>
        </div>

        ${secrets.length === 0 ? renderEmptyKeys() : Object.entries(byProvider).map(([providerId, list]) => renderProviderGroup(providerId, list)).join('')}

        <div class="hr"></div>
        <div class="row" style="gap:10px">
          <button class="btn btn-sm btn-ghost grow" data-action="lock">🔒 Lock vault</button>
          <button class="btn btn-sm btn-ghost grow" data-action="export">⤓ Export</button>
        </div>
      </div>
    </div>
  `;

  wireUnlockedEvents();
}

function renderEmptyKeys() {
  return `
    <div class="empty" style="min-height:40vh;padding:24px 12px">
      <div style="font-size:40px;line-height:1">🔑</div>
      <h3 style="margin:0;font-size:16px;font-weight:650">No keys yet</h3>
      <p class="empty__sub" style="font-size:13px">
        Add a free API key for any supported provider. Keys stay encrypted in your browser.
      </p>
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
  return `
    <div class="card" data-key-id="${secret.id}">
      <div class="row-between">
        <div class="grow" style="min-width:0">
          <div class="row" style="gap:6px">
            <span class="mono truncate" style="font-size:14px;font-weight:600">${masked}</span>
            ${secret.label ? `<span class="badge">${escapeHtml(secret.label)}</span>` : ''}
          </div>
          <div class="muted" style="font-size:12px;margin-top:2px">
            Added ${formatRelative(secret.createdAt)}
            ${secret.lastTestedAt ? ` · tested ${formatRelative(secret.lastTestedAt)}` : ''}
          </div>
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

/* ------------------------------------------------------------------ */
/* Events for unlocked view                                            */
/* ------------------------------------------------------------------ */
function wireUnlockedEvents() {
  container.addEventListener('click', async (e) => {
    const addKey = e.target.closest('[data-action="add-key"]');
    if (addKey) { renderAddKeySheet(); return; }

    const lock = e.target.closest('[data-action="lock"]');
    if (lock) { lockVault(); App.toast('Vault locked', { type: 'info' }); await refresh(); return; }

    const copy = e.target.closest('[data-action="copy-key"]');
    if (copy) {
      const id = copy.dataset.keyId;
      const secret = secrets.find((s) => s.id === id);
      if (!secret) return;
      try {
        const { apiKey } = await decryptJSON(secret.envelope);
        await navigator.clipboard.writeText(apiKey);
        App.toast('Key copied to clipboard', { type: 'ok' });
      } catch {
        App.toast('Could not decrypt key — is the vault locked?', { type: 'danger' });
      }
      return;
    }

    const test = e.target.closest('[data-action="test-key"]');
    if (test) {
      App.toast('Key testing arrives in Phase 3 (provider adapters)', { type: 'info' });
      return;
    }

    const del = e.target.closest('[data-action="delete-key"]');
    if (del) {
      const id = del.dataset.keyId;
      if (confirm('Delete this key permanently?')) {
        await deleteSecret(id);
        App.toast('Key deleted', { type: 'info' });
        await refresh();
      }
      return;
    }

    const exp = e.target.closest('[data-action="export"]');
    if (exp) {
      App.toast('Use Settings → Export workspace in Phase 5', { type: 'info' });
      return;
    }
  });
}

/* ------------------------------------------------------------------ */
/* Add-key sheet (glass overlay)                                       */
/* ------------------------------------------------------------------ */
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
              <div class="field__hint" id="add-hint">Key is encrypted before storage.</div>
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
    hint.textContent = p ? `Expected format: ${p.keyHint}` : 'Key is encrypted before storage.';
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
    if (!isUnlocked()) { App.toast('Vault is locked', { type: 'danger' }); return; }

    const btn = overlay.querySelector('[data-save]');
    btn.disabled = true;
    btn.textContent = 'Encrypting…';

    try {
      const envelope = await encryptJSON({ apiKey });
      const secret = {
        id: ulid(),
        provider,
        label: label || null,
        maskedHint: maskForHint(apiKey),
        envelope,
        createdAt: new Date().toISOString(),
        lastTestedAt: null,
      };
      await putSecret(secret);
      App.toast('Key saved', { type: 'ok' });
      close();
      await refresh();
    } catch (err) {
      console.error(err);
      App.toast('Could not save key: ' + err.message, { type: 'danger' });
      btn.disabled = false;
      btn.textContent = 'Save key';
    }
  });
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */
function groupByProvider(list) {
  const out = {};
  for (const s of list) {
    (out[s.provider] ||= []).push(s);
  }
  // Stable order: provider preset order, then unknown providers last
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
  // Show first 6 + last 4, mask the middle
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
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}
