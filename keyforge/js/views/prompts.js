/* AI Key Lab — Prompt Library
   CRUD for saved prompts. Minimalist — create, list, edit label, copy, delete.
*/

import { listPrompts, putPrompt, deletePrompt, ulid } from '../db.js';

const $ = (sel, root = document) => root.querySelector(sel);

let container = null;
let prompts = [];

export default async function renderPrompts(target) {
  container = target;
  prompts = await listPrompts();
  renderUI();
}

function renderUI() {
  container.innerHTML = `
    <div class="view__scroll">
      <div class="stack">
        <div class="row-between">
          <div>
            <h2 style="margin:0;font-size:18px;font-weight:700;letter-spacing:-0.01em">Prompt Library</h2>
            <p class="muted" style="margin:2px 0 0;font-size:13px">Reusable prompts and system messages.</p>
          </div>
          <button class="btn btn-sm btn-primary" data-action="new">+ New</button>
        </div>

        ${prompts.length === 0 ? renderEmpty() : `
          <div class="stack-sm">
            ${prompts.map(p => renderPromptCard(p)).join('')}
          </div>
        `}
      </div>
    </div>
  `;

  wireEvents();
}

function renderEmpty() {
  return `
    <div class="empty" style="min-height:50vh; padding:24px 12px;">
      <div style="font-size:44px; line-height:1;">📝</div>
      <h3 style="margin:0;font-size:16px;font-weight:650;">No prompts yet</h3>
      <p class="empty__sub" style="font-size:13px;">Save reusable snippets to speed up testing.</p>
      <button class="btn btn-primary" data-action="new">Create your first prompt</button>
    </div>
  `;
}

function renderPromptCard(p) {
  return `
    <div class="card">
      <div class="row-between" style="margin-bottom:8px;">
        <h4 style="margin:0;font-size:14px;font-weight:650;">${escapeHtml(p.name)}</h4>
        <div class="row" style="gap:2px;">
          <button class="btn-icon" data-action="copy" data-id="${p.id}" title="Copy" aria-label="Copy">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>
          </button>
          <button class="btn-icon" data-action="delete" data-id="${p.id}" title="Delete" aria-label="Delete" style="color:var(--danger);">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>
          </button>
        </div>
      </div>
      <div class="mono" style="font-size:12px; color:var(--text-dim); white-space:pre-wrap; max-height:120px; overflow-y:auto;">${escapeHtml(p.content)}</div>
    </div>
  `;
}

function wireEvents() {
  container.addEventListener('click', async (e) => {
    if (e.target.closest('[data-action="new"]')) {
      openEditor();
      return;
    }

    const copy = e.target.closest('[data-action="copy"]');
    if (copy) {
      const p = prompts.find(x => x.id === copy.dataset.id);
      if (!p) return;
      try {
        await navigator.clipboard.writeText(p.content);
        App.toast('Prompt copied', { type: 'ok' });
      } catch {
        App.toast('Copy failed', { type: 'danger' });
      }
      return;
    }

    const del = e.target.closest('[data-action="delete"]');
    if (del) {
      if (confirm('Delete this prompt?')) {
        await deletePrompt(del.dataset.id);
        prompts = await listPrompts();
        renderUI();
        App.toast('Prompt deleted', { type: 'info' });
      }
    }
  });
}

function openEditor() {
  const overlay = document.createElement('div');
  overlay.className = 'overlay';
  overlay.style.zIndex = '110';
  overlay.innerHTML = `
    <div class="palette" style="align-items:flex-end; padding:0;">
      <div class="palette__box glass" style="max-width:100%; border-radius:22px 22px 0 0;">
        <div style="padding:18px 16px calc(18px + var(--safe-b));">
          <div class="row-between" style="margin-bottom:14px;">
            <h3 style="margin:0;font-size:17px;font-weight:700;">New Prompt</h3>
            <button class="btn-icon" data-close style="width:32px;height:32px;">✕</button>
          </div>
          <div class="stack-sm">
            <div class="field">
              <label class="field__label" for="p-name">Name</label>
              <input class="input" id="p-name" placeholder="e.g. Code reviewer" />
            </div>
            <div class="field">
              <label class="field__label" for="p-content">Content</label>
              <textarea class="textarea mono" id="p-content" rows="6" placeholder="Prompt text…"></textarea>
            </div>
            <div class="row" style="gap:10px; margin-top:6px;">
              <button class="btn btn-ghost grow" data-close>Cancel</button>
              <button class="btn btn-primary grow" data-save>Save</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const close = () => overlay.remove();
  overlay.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', close));
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });

  overlay.querySelector('[data-save]').addEventListener('click', async () => {
    const name = overlay.querySelector('#p-name').value.trim();
    const content = overlay.querySelector('#p-content').value.trim();
    if (!name || !content) {
      App.toast('Name and content are required', { type: 'warn' });
      return;
    }
    await putPrompt({
      id: ulid(),
      name,
      content,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    close();
    prompts = await listPrompts();
    renderUI();
    App.toast('Prompt saved', { type: 'ok' });
  });
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}
