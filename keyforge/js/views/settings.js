/* AI Key Lab — Settings
   Global preferences, workspace export/import, danger zone.
*/

import {
  getSetting, setSetting, exportWorkspace, importWorkspace, clearAll,
} from '../db.js';
import { lockVault, isUnlocked } from '../crypto.js';

const $ = (sel, root = document) => root.querySelector(sel);

let container = null;

export default async function renderSettings(target) {
  container = target;
  await renderUI();
}

async function renderUI() {
  const alwaysExpand = await getSetting('pref.alwaysExpandReasoning', false);

  container.innerHTML = `
    <div class="view__scroll">
      <div class="stack">
        <div>
          <h2 style="margin:0;font-size:18px;font-weight:700;letter-spacing:-0.01em">Settings</h2>
          <p class="muted" style="margin:2px 0 0;font-size:13px">Preferences and workspace management.</p>
        </div>

        <div class="card">
          <h3 class="card__title">Reasoning</h3>
          <p class="card__sub" style="margin-bottom:10px;">Control how reasoning traces appear in chat.</p>
          <div class="row-between">
            <div>
              <div style="font-size:14px;font-weight:600;">Always expand reasoning</div>
              <div class="muted" style="font-size:12px;">Show full thought process instead of a collapsed panel.</div>
            </div>
            <div class="switch" role="switch" aria-checked="${alwaysExpand}" id="sw-expand" tabindex="0"></div>
          </div>
        </div>

        <div class="card">
          <h3 class="card__title">Workspace</h3>
          <p class="card__sub" style="margin-bottom:10px;">Back up your keys, threads, prompts, and test results.</p>
          <div class="stack-sm">
            <button class="btn btn-block" data-action="export">⤓ Export workspace (JSON)</button>
            <button class="btn btn-block" data-action="import">⤒ Import workspace</button>
            <input type="file" id="file-import" accept="application/json" hidden>
          </div>
          ${!isUnlocked() ? `<p class="muted" style="font-size:12px; margin-top:8px;">⚠️ Vault is locked. Export will not decrypt keys.</p>` : ''}
        </div>

        <div class="card">
          <h3 class="card__title">Install</h3>
          <p class="card__sub" style="margin-bottom:10px;">Add AI Key Lab to your home screen for quick access.</p>
          <button class="btn btn-block" data-action="install">Install as app</button>
        </div>

        <div class="card" style="border-color:rgba(248,113,113,0.4);">
          <h3 class="card__title" style="color:var(--danger);">Danger Zone</h3>
          <p class="card__sub" style="margin-bottom:10px;">Irreversible actions. All local data will be wiped.</p>
          <button class="btn btn-danger btn-block" data-action="wipe">Delete all data</button>
        </div>

        <div class="muted center" style="font-size:12px; padding:12px 0;">
          AI Key Lab · v0.5 · Local-first, zero server
        </div>
      </div>
    </div>
  `;

  wireEvents();
}

function wireEvents() {
  const sw = $('#sw-expand');
  if (sw) {
    const toggle = async () => {
      const next = sw.getAttribute('aria-checked') !== 'true';
      sw.setAttribute('aria-checked', String(next));
      await setSetting('pref.alwaysExpandReasoning', next);
    };
    sw.addEventListener('click', toggle);
    sw.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); }
    });
  }

  container.addEventListener('click', async (e) => {
    if (e.target.closest('[data-action="export"]')) {
      const data = await exportWorkspace();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ai-key-lab-workspace-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      App.toast('Workspace exported', { type: 'ok' });
      return;
    }

    if (e.target.closest('[data-action="import"]')) {
      const input = $('#file-import');
      if (input) input.click();
      return;
    }

    if (e.target.closest('[data-action="install"]')) {
      App.toast('Use your browser menu → Add to Home Screen', { type: 'info', timeout: 5000 });
      return;
    }

    if (e.target.closest('[data-action="wipe"]')) {
      if (confirm('Delete EVERYTHING permanently? Keys, threads, prompts, results — all gone.')) {
        if (confirm('Are you absolutely sure? This cannot be undone.')) {
          await clearAll();
          lockVault();
          App.toast('All data deleted', { type: 'info' });
          setTimeout(() => location.reload(), 800);
        }
      }
    }
  });

  const fileInput = $('#file-import');
  if (fileInput) {
    fileInput.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const payload = JSON.parse(text);
        const res = await importWorkspace(payload);
        App.toast(`Imported ${res.imported} records`, { type: 'ok' });
        await renderUI();
      } catch (err) {
        App.toast('Import failed: ' + err.message, { type: 'danger' });
      }
      fileInput.value = '';
    });
  }
}
