import {
  listSecrets, listThreads, putThread, listMessagesByThread, putMessage, deleteMessage, ulid,
  getSetting,
} from '../db.js';
import { getProvider } from '../providers/index.js';

const $ = (sel, root = document) => root.querySelector(sel);

let container = null;
let activeThread = null;
let messages = [];
let keys = [];
let models = [];
let streaming = false;
let alwaysExpandReasoning = false;
let globalReasoningEnabled = true;

export default async function renderChat(target) {
  container = target;
  alwaysExpandReasoning = await getSetting('pref.alwaysExpandReasoning', false);
  await loadData();
  renderUI();
}

async function loadData() {
  keys = await listSecrets();
  models = await fetchAllModels();
}

async function fetchAllModels() {
  const result = [];
  const seen = new Set();
  for (const key of keys) {
    if (!key.apiKey) continue;
    try {
      const provider = getProvider(key.provider);
      if (!provider) continue;
      const pModels = await provider.fetchModels(key.apiKey);
      for (const m of pModels) {
        if (!seen.has(m.id)) {
          seen.add(m.id);
          result.push({ ...m, providerId: key.provider, keyId: key.id, apiKey: key.apiKey });
        }
      }
    } catch (e) { /* ignore */ }
  }
  return result;
}

function renderUI() {
  container.innerHTML = `
    <div class="view" style="display:flex; flex-direction:column; height:100%; width:100%; overflow:hidden;">
      
      <div class="chat-header">
        <button class="btn-icon" id="btn-drawer" aria-label="Threads">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12h18M3 6h18M3 18h18"/></svg>
        </button>
        
        <button class="chip-model" id="btn-model-picker">
          <span>${activeThread ? escapeHtml(activeThread.modelName) : 'Select Model'}</span>
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg>
        </button>
        
        <button class="btn-icon" id="btn-new-thread" aria-label="New thread" style="color:var(--accent);">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>
        </button>
      </div>

      <div id="chat-messages"></div>
      <div id="chat-composer"></div>
    </div>

    <div class="overlay" id="drawer-overlay" hidden></div>
    <div class="drawer" id="drawer" hidden>
      <div class="drawer__header">
        <h2 style="margin:0;font-size:16px;font-weight:700;">Threads</h2>
        <button class="btn-icon" id="btn-close-drawer" aria-label="Close">✕</button>
      </div>
      <div class="drawer__list" id="thread-list"></div>
    </div>

    <div class="overlay" id="picker-overlay" hidden></div>
    <div class="palette" id="picker-modal" hidden style="z-index:100; position:fixed; inset:0; display:flex; align-items:flex-start; justify-content:center; padding: calc(var(--safe-t) + 10vh) 16px 16px;">
      <div class="card" style="width:100%; max-width:560px; padding:0; overflow:hidden; background:var(--surface); border:1px solid var(--border-strong); box-shadow:0 20px 40px rgba(0,0,0,0.8);">
        <div class="row" style="padding:12px 16px; border-bottom:1px solid var(--border);">
          <input id="model-search" class="input" style="background:transparent; border:0; padding:0; font-size:16px;" type="text" placeholder="Search models..." />
          <button class="btn-icon" id="btn-close-picker" aria-label="Close">✕</button>
        </div>
        <div id="model-list" style="max-height:60vh; overflow-y:auto; padding:8px;"></div>
      </div>
    </div>
  `;

  renderMessages();
  renderComposer();
  wireEvents();
}

function renderComposer() {
  const composer = $('#chat-composer');
  if (!composer) return;

  if (!activeThread) {
    composer.innerHTML = `<div class="center muted" style="padding:10px; font-size:13px;">Start a new thread to begin.</div>`;
    return;
  }

  const hasReasoning = activeThread.model?.reasoning?.supported;
  const mandatory = activeThread.model?.reasoning?.mandatory;
  const supportsEffort = activeThread.model?.reasoning?.supportsEffort;

  let reasoningUI = '';
  if (hasReasoning) {
    reasoningUI = `
      <div class="row-between" style="margin-bottom:12px;">
        <label class="row" style="gap:8px; font-size:13px; cursor:pointer; font-weight:600; color:var(--text-dim);">
          <div class="switch" id="reasoning-toggle" role="switch" aria-checked="${globalReasoningEnabled}" ${mandatory ? 'disabled' : ''}></div>
          <span>Reasoning</span>
          ${mandatory ? '<span class="badge badge--danger">Required</span>' : ''}
        </label>
        ${supportsEffort ? `
          <select id="reasoning-effort" class="select" style="width:auto; min-height:28px; padding:2px 10px; font-size:12px; font-weight:600; border-radius:8px;">
            <option value="low" ${activeThread.effort === 'low' ? 'selected' : ''}>Low Effort</option>
            <option value="medium" ${activeThread.effort === 'medium' ? 'selected' : ''}>Med Effort</option>
            <option value="high" ${activeThread.effort === 'high' ? 'selected' : ''}>High Effort</option>
          </select>
        ` : ''}
      </div>
    `;
  }

  composer.innerHTML = `
    ${reasoningUI}
    <div class="row" style="align-items:flex-end; gap:10px;">
      <textarea id="chat-input" class="input-composer" dir="auto" rows="1" placeholder="Send a message..."></textarea>
      <button class="btn-send" id="btn-send" aria-label="Send">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/></svg>
      </button>
    </div>
  `;

  const toggle = $('#reasoning-toggle');
  if (toggle && !mandatory) {
    toggle.addEventListener('click', () => {
      globalReasoningEnabled = !globalReasoningEnabled;
      toggle.setAttribute('aria-checked', String(globalReasoningEnabled));
    });
  }

  const effortSelect = $('#reasoning-effort');
  if (effortSelect) {
    effortSelect.addEventListener('change', (e) => {
      activeThread.effort = e.target.value;
      putThread(activeThread);
    });
  }

  const input = $('#chat-input');
  input.addEventListener('input', () => {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 120) + 'px';
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  });

  $('#btn-send').addEventListener('click', () => sendMessage());
}

function renderMessages() {
  const list = $('#chat-messages');
  if (!list) return;

  if (!activeThread) {
    list.innerHTML = `<div class="empty" style="min-height:100%; display:flex; flex-direction:column; align-items:center; justify-content:center;"><div class="empty__orb"></div><h2 style="margin-top:16px; font-weight:700;">Ready to chat</h2><p class="muted">Tap + to start a new thread.</p></div>`;
    return;
  }

  if (messages.length === 0) {
    list.innerHTML = `<div class="empty" style="min-height:100%; display:flex; align-items:center; justify-content:center;"><p class="muted">No messages yet. Say hello!</p></div>`;
    return;
  }

  list.innerHTML = messages.map(m => renderMessage(m)).join('');
  bindEventsToMessages(list);
  list.scrollTop = list.scrollHeight;
}

function bindEventsToMessages(root) {
  root.querySelectorAll('[data-toggle-reasoning]').forEach(btn => {
    btn.addEventListener('click', () => {
      const panel = btn.closest('.reasoning-block').querySelector('.reasoning-panel');
      if (panel) panel.hidden = !panel.hidden;
    });
  });

  root.querySelectorAll('[data-action="retry"]').forEach(btn => {
    btn.addEventListener('click', () => handleRetry(btn.dataset.msgId));
  });
}

function renderMessage(msg) {
  const isUser = msg.role === 'user';
  const isStreaming = msg.id === 'streaming';
  const hasError = msg.error;

  let reasoningHtml = '';
  if (msg.reasoning) {
    const durStr = msg.reasoningDuration ? ` · ${msg.reasoningDuration}ms` : '';
    const tokensStr = msg.usage?.reasoning_tokens ? ` · ${msg.usage.reasoning_tokens} tokens` : '';
    const panelHidden = alwaysExpandReasoning ? '' : 'hidden';
    
    reasoningHtml = `
      <div class="reasoning-block">
        <button class="btn-reasoning" data-toggle-reasoning>
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg>
          Thought process${durStr}${tokensStr}
        </button>
        <div class="reasoning-panel" dir="auto" ${panelHidden}>
          ${formatMarkdown(msg.reasoning)}
        </div>
      </div>
    `;
  }

  let modelBadge = '';
  if (!isUser && msg.model) {
    const actualModel = msg.actualModel || msg.model;
    const isRouted = msg.actualModel && msg.actualModel !== msg.model;
    
    modelBadge = `<span class="model-badge" title="${escapeHtml(actualModel)}">${escapeHtml(actualModel)}</span>`;
    if (isRouted) {
      modelBadge += `<span class="model-badge model-badge--routed" title="Routed by ${escapeHtml(msg.model)}">Routed</span>`;
    }
  }

  let errorHtml = '';
  if (hasError) {
    errorHtml = `
      <div style="margin-top:12px; padding:10px; background:rgba(239,68,68,0.1); border:1px solid rgba(239,68,68,0.3); border-radius:8px;">
        <div style="font-size:13px; color:#ef4444; font-weight:600; margin-bottom:8px;">Error</div>
        <div style="font-size:13px; color:var(--text-dim); margin-bottom:10px;">${escapeHtml(msg.error)}</div>
        <button class="btn btn-sm btn-danger" data-action="retry" data-msg-id="${msg.id}">↻ Retry</button>
      </div>
    `;
  }

  return `
    <div class="msg ${isUser ? 'msg--user' : 'msg--assistant'}">
      <div class="msg__meta">
        <span>${isUser ? 'You' : 'Assistant'}</span>
        ${modelBadge}
      </div>
      <div class="msg__bubble" dir="auto">
        ${reasoningHtml}
        <div class="msg__content" dir="auto">${formatMarkdown(msg.content || '')}</div>
        ${isStreaming ? `<span style="display:inline-block; width:6px; height:14px; background:var(--accent); animation:blink 1s infinite; margin-left:4px; vertical-align:middle; border-radius:2px;"></span>` : ''}
        ${errorHtml}
      </div>
    </div>
  `;
}

async function handleRetry(msgId) {
  const idx = messages.findIndex(m => m.id === msgId);
  if (idx === -1) return;
  
  let userMsg = null;
  for (let i = idx - 1; i >= 0; i--) {
    if (messages[i].role === 'user') { userMsg = messages[i]; break; }
  }
  
  if (!userMsg) return;
  
  messages.splice(idx, 1);
  await deleteMessage(msgId);
  renderMessages();
  
  await sendMessage(userMsg.content);
}

function wireEvents() {
  const drawer = $('#drawer');
  const drawerOverlay = $('#drawer-overlay');

  $('#btn-drawer')?.addEventListener('click', () => {
    renderThreadList();
    drawer.hidden = false;
    drawerOverlay.hidden = false;
  });

  const closeDrawer = () => { drawer.hidden = true; drawerOverlay.hidden = true; };
  $('#btn-close-drawer')?.addEventListener('click', closeDrawer);
  drawerOverlay?.addEventListener('click', closeDrawer);

  const picker = $('#picker-modal');
  const pickerOverlay = $('#picker-overlay');

  $('#btn-model-picker')?.addEventListener('click', () => {
    renderModelList();
    picker.hidden = false;
    pickerOverlay.hidden = false;
    $('#model-search').focus();
  });

  const closePicker = () => { picker.hidden = true; pickerOverlay.hidden = true; };
  $('#btn-close-picker')?.addEventListener('click', closePicker);
  pickerOverlay?.addEventListener('click', closePicker);

  $('#btn-new-thread')?.addEventListener('click', createThread);
}

async function createThread() {
  if (models.length === 0) { App.toast('No models available. Add a valid key first.', { type: 'warn' }); return; }

  const defaultModel = models.find(m => m.id === 'openrouter/free') || models[0];
  activeThread = newThread(defaultModel);
  await putThread(activeThread);
  messages = [];
  renderUI();
}

function newThread(model) {
  return {
    id: ulid(), title: 'New Chat', model, modelId: model.id, modelName: model.name,
    providerId: model.providerId, keyId: model.keyId, stickyRouting: true,
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), effort: 'medium',
  };
}

async function renderThreadList() {
  const list = $('#thread-list');
  const threads = await listThreads();
  threads.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

  list.innerHTML = threads.map(t => `
    <div class="card" style="margin-bottom:10px; cursor:pointer;" data-thread-id="${t.id}">
      <div class="card__title truncate">${escapeHtml(t.title)}</div>
      <div class="card__sub truncate">${escapeHtml(t.modelName || '')}</div>
    </div>
  `).join('') || '<div class="muted center" style="padding:20px;">No threads yet.</div>';

  list.querySelectorAll('[data-thread-id]').forEach(el => {
    el.addEventListener('click', async () => {
      const id = el.dataset.threadId;
      activeThread = threads.find(t => t.id === id);
      messages = await listMessagesByThread(id);
      $('#drawer').hidden = true;
      $('#drawer-overlay').hidden = true;
      renderUI();
    });
  });
}

async function renderModelList() {
  const list = $('#model-list');
  if (models.length === 0) {
    list.innerHTML = '<div class="muted" style="padding:16px; text-align:center;">No models found. Check your keys.</div>';
    return;
  }

  models.sort((a, b) => {
    if (a.id === 'openrouter/free') return -1;
    if (b.id === 'openrouter/free') return 1;
    if (a.isFree && !b.isFree) return -1;
    if (!a.isFree && b.isFree) return 1;
    return a.name.localeCompare(b.name);
  });

  list.innerHTML = models.map(m => `
    <button class="dropdown__item" data-model-id="${m.id}" style="background:transparent;">
      <div style="display:flex; flex-direction:column; align-items:flex-start; text-align:left; width:100%;">
        <div style="font-weight:600; color:var(--text); font-size:14px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; width:100%;">${escapeHtml(m.name)}</div>
        <div style="font-size:12px; color:var(--muted); margin-top:2px;">${escapeHtml(m.providerId)} ${m.reasoning?.supported ? '✨' : ''}</div>
      </div>
    </button>
  `).join('');

  list.querySelectorAll('[data-model-id]').forEach(el => {
    el.addEventListener('click', async () => {
      const model = models.find(m => m.id === el.dataset.modelId);
      if (!model) return;
      if (activeThread) {
        activeThread.model = model;
        activeThread.modelId = model.id;
        activeThread.modelName = model.name;
        activeThread.providerId = model.providerId;
        activeThread.keyId = model.keyId;
        await putThread(activeThread);
      } else {
        activeThread = newThread(model);
        await putThread(activeThread);
      }
      $('#picker-modal').hidden = true;
      $('#picker-overlay').hidden = true;
      renderUI();
    });
  });
}

async function sendMessage(retryText = null) {
  if (streaming) return;
  const input = $('#chat-input');
  const text = retryText || input?.value.trim();
  if (!text) return;

  if (!activeThread) { App.toast('Select a model first', { type: 'warn' }); return; }

  if (!retryText) {
    input.value = '';
    input.style.height = 'auto';
    
    const userMsg = {
      id: ulid(), threadId: activeThread.id, role: 'user',
      content: text, createdAt: new Date().toISOString(),
    };
    messages.push(userMsg);
    await putMessage(userMsg);
    renderMessages();
  }

  const streamMsg = {
    id: ulid(), threadId: activeThread.id, role: 'assistant',
    content: '', reasoning: '', model: activeThread.modelId,
    actualModel: null, createdAt: new Date().toISOString(),
  };
  messages.push(streamMsg);

  const list = $('#chat-messages');
  list.insertAdjacentHTML('beforeend', renderMessage({ ...streamMsg, id: 'streaming' }));
  list.scrollTop = list.scrollHeight;

  streaming = true;

  try {
    const secret = keys.find(k => k.id === activeThread.keyId);
    if (!secret) throw new Error('Key not found');
    if (!secret.apiKey) throw new Error('Legacy key. Delete and re-add.');
    
    const provider = getProvider(activeThread.providerId);
    if (!provider) throw new Error('Provider not found');

    const ctxMessages = [];
    for (const m of messages) {
      if (m.id === streamMsg.id) continue;
      ctxMessages.push({ role: m.role, content: m.content });
    }

    let reasoningStart = 0;
    let reasoningEnd = 0;

    const stream = provider.chatStream(secret.apiKey, {
      model: activeThread.modelId,
      messages: ctxMessages,
      reasoningEnabled: globalReasoningEnabled,
      reasoningEffort: activeThread.effort,
    });

    for await (const chunk of stream) {
      if (chunk.type === 'model_info') {
        streamMsg.actualModel = chunk.actualModel;
        if (activeThread.modelId === 'openrouter/free' && activeThread.stickyRouting) {
          activeThread.modelId = chunk.actualModel;
          activeThread.modelName = chunk.actualModel;
          putThread(activeThread);
        }
      } else if (chunk.type === 'reasoning') {
        if (!reasoningStart) reasoningStart = Date.now();
        streamMsg.reasoning += chunk.text;
        updateStreamingMessage(streamMsg);
      } else if (chunk.type === 'content') {
        if (!reasoningEnd && reasoningStart) reasoningEnd = Date.now();
        streamMsg.content += chunk.text;
        updateStreamingMessage(streamMsg);
      } else if (chunk.type === 'usage') {
        streamMsg.usage = chunk.usage;
      }
    }

    streamMsg.reasoningDuration = reasoningEnd && reasoningStart ? (reasoningEnd - reasoningStart) : 0;
    await putMessage(streamMsg);

    if (messages.filter(m => m.role === 'user').length === 1) {
      activeThread.title = text.slice(0, 30) + (text.length > 30 ? '...' : '');
    }
    activeThread.updatedAt = new Date().toISOString();
    await putThread(activeThread);
  } catch (err) {
    console.error(err);
    streamMsg.error = err.message;
    await putMessage(streamMsg);
    App.toast(err.message, { type: 'danger' });
  } finally {
    streaming = false;
    renderUI();
  }
}

function updateStreamingMessage(msg) {
  const list = $('#chat-messages');
  if (!list) return;

  const nodes = list.querySelectorAll('.msg');
  const lastNode = nodes[nodes.length - 1];
  if (lastNode) {
    const temp = document.createElement('div');
    temp.innerHTML = renderMessage({ ...msg, id: 'streaming' });
    const newMsg = temp.firstElementChild;
    list.replaceChild(newMsg, lastNode);
    list.scrollTop = list.scrollHeight;
    bindEventsToMessages(newMsg);
  }
}

function formatMarkdown(text) {
  if (!text) return '';
  let html = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  // Force LTR on code blocks
  html = html.replace(/```(\w*)\n([\s\S]*?)```/g, (_, lang, code) => `<pre dir="ltr"><code class="language-${lang}">${code}</code></pre>`);
  html = html.replace(/`([^`]+)`/g, '<code dir="ltr">$1</code>');
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  html = html.replace(/\n/g, '<br>');
  return html;
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}
