/* AIFORGE — chat view. */

import {
  state, setPref, setActiveModel, ensureActiveModel, ensureConvo, saveConvo, newConvo,
  deleteConvo, selectConvo, convoTitle, allModels, modelActive, providerActive,
  activeKeyFor, keysFor, setActiveKey, keyCount, mergeFetchedModels
} from '../store.js';
import { getProvider, modelById, EFFORTS } from '../providers.js';
import { chat as chatRequest, explainError } from '../api.js';
import {
  mdToHtml, escapeHtml, fmtMs, fmtClock, timeAgo, download, copyText, maskKey
} from '../utils.js';
import { icon, toast, sheet, confirmDialog, emptyState } from '../ui.js';

let abortCtrl = null;
let convo = null;
let stick = true;
let rootEl = null;

const SUGGESTIONS = [
  { icon: 'flask', title: 'Test my keys', sub: 'Probe every provider', prompt: 'Give me a checklist to verify that my free API keys still work.' },
  { icon: 'brain', title: 'Explain reasoning', sub: 'Effort vs mandatory', prompt: 'Explain how reasoning effort works across OpenAI-compatible providers, and when it is mandatory.' },
  { icon: 'bolt', title: 'Plan a rotation', sub: 'Free tier strategy', prompt: 'Design a rotation strategy for free-tier AI API keys across many providers.' },
  { icon: 'code', title: 'Streaming basics', sub: 'SSE in vanilla JS', prompt: 'Show a compact vanilla JS example that parses an SSE chat completion stream.' }
];

function currentTarget() {
  const target = state.prefs.lastModel || {};
  const provider = getProvider(target.provider);
  const model = modelById(target.model, target.provider) ||
    allModels().find((m) => m.id === target.model && m.provider === target.provider) || null;
  return { provider, model, providerId: target.provider, modelId: target.model };
}

function isMobilePointer() {
  try {
    return window.matchMedia('(pointer: coarse)').matches;
  } catch (_) {
    return true;
  }
}

function statsHtml(stats) {
  if (!stats) return '';
  const bits = [];
  if (stats.ms) bits.push(fmtMs(stats.ms));
  if (stats.ttft) bits.push(Math.round(stats.ttft) + 'ms ttft');
  if (stats.usage && stats.usage.completion) {
    const tps = stats.ms ? (stats.usage.completion / (stats.ms / 1000)).toFixed(1) : null;
    bits.push(stats.usage.completion + ' tok' + (tps ? ' · ' + tps + '/s' : ''));
  }
  return bits.map((b) => '<span class="mono">' + escapeHtml(b) + '</span>').join('<span>·</span>');
}

function messageHtml(m, index) {
  if (m.role === 'user') {
    return (
      '<div class="msg user" data-msg="' + index + '">' +
      '<div class="bubble">' + mdToHtml(m.content) + '</div>' +
      '<div class="msg-meta"><span>' + fmtClock(m.ts) + '</span></div></div>'
    );
  }

  const model = m.model
    ? modelById(m.model, m.provider) ||
      allModels().find((x) => x.id === m.model && x.provider === m.provider) ||
      { name: m.model }
    : null;
  const showReasoning = state.prefs.showReasoning && (m.reasoning || m.pending);
  const reasoning = showReasoning
    ? '<div class="reasoning' + (m.pending ? ' streaming' : '') + '">' +
      '<button class="reasoning-head" type="button" data-act="reason-block">' +
      icon('brain') +
      '<span>' + (m.pending && !m.reasoning ? 'thinking' : 'chain of thought') + '</span>' +
      '<span class="rs-time">' + (m.pending ? 'live' : (m.reasoning ? (m.reasoning.length + ' chars') : '')) + '</span>' +
      '<span class="chev">' + icon('chevronDown') + '</span></button>' +
      '<div class="reasoning-body">' + escapeHtml(m.reasoning || '') + '</div></div>'
    : '';

  let body;
  if (m.pending && !m.content) {
    body = '<div class="typing"><i></i><i></i><i></i></div>';
  } else {
    body = mdToHtml(m.content || '');
  }

  const error = m.error
    ? '<div class="msg-err">' + icon('alert') + '<span>' + escapeHtml(m.error) + '</span></div>'
    : '';
  const aborted = m.aborted && !m.content
    ? '<div class="msg-err" style="color:#a09db6;border-color:var(--stroke)">' + icon('info') +
      '<span>Stopped before the model produced any text.</span></div>'
    : '';

  const actions =
    '<span class="msg-actions">' +
    (m.content ? '<button type="button" data-act="copy-msg" data-index="' + index + '" title="Copy reply">' + icon('copy') + '</button>' : '') +
    (!m.pending ? '<button type="button" data-act="regen" data-index="' + index + '" title="Regenerate">' + icon('refresh') + '</button>' : '') +
    '<button type="button" data-act="del-msg" data-index="' + index + '" title="Delete message">' + icon('trash') + '</button>' +
    '</span>';

  return (
    '<div class="msg assistant' + (m.error ? ' err' : '') + '" data-msg="' + index + '">' +
    reasoning +
    '<div class="bubble">' + body + error + aborted + '</div>' +
    '<div class="msg-meta">' +
    (model ? '<span class="mono">' + escapeHtml(model.name) + '</span><span>·</span>' : '') +
    '<span>' + fmtClock(m.ts) + '</span>' +
    (m.pending ? '<span class="sdot busy"></span>' : '') +
    (m.stats ? statsHtml(m.stats) : '') +
    '<span class="grow"></span>' + actions +
    '</div></div>'
  );
}

function welcomeHtml() {
  const target = currentTarget();
  const total = keyCount();
  const active = allModels().filter((m) => modelActive(m.id, m.provider)).length;
  const suggestions = SUGGESTIONS.map(
    (s) =>
      '<button type="button" data-suggest="' + escapeHtml(s.prompt) + '">' +
      '<span class="s-ico">' + icon(s.icon) + '</span><span><b>' + escapeHtml(s.title) +
      '</b><span>' + escapeHtml(s.sub) + '</span></span></button>'
  ).join('');

  return (
    '<div class="welcome">' +
    '<div class="welcome-hero">' +
    '<div class="welcome-orb">' + icon('sparkles') + '</div>' +
    '<h1>Test the keys.<br><span class="gradient-text">Then talk to them.</span></h1>' +
    '<p>AIFORGE probes free AI endpoints, tracks which models are alive, and streams answers with a reasoning trace you can actually read.</p>' +
    '<div class="btn-row" style="position:relative;margin-top:14px">' +
    '<a class="btn primary sm" href="#/lab">' + icon('flask') + 'Open test lab</a>' +
    '<a class="btn outline sm" href="#/models">' + icon('cpu') + 'Model registry</a>' +
    '</div></div>' +
    '<div class="suggest">' + suggestions + '</div>' +
    '<div class="card flat" style="padding:12px 14px">' +
    '<div class="row" style="justify-content:space-between;gap:10px;flex-wrap:wrap">' +
    '<span class="tiny muted">' + icon('key') + ' ' + total + ' key' + (total === 1 ? '' : 's') + ' stored locally</span>' +
    '<span class="tiny dim">' + active + ' active models</span>' +
    '<span class="pill-note">' + (target.model ? escapeHtml(target.model.name) : 'no model') + '</span>' +
    '</div></div></div>'
  );
}

function updateHeader() {
  if (!rootEl) return;
  const { model } = currentTarget();
  const name = rootEl.querySelector('#chatModelName');
  if (name) name.textContent = model ? model.name : 'Select a model';
}

function paintCtx() {
  if (!rootEl) return;
  const ctx = rootEl.querySelector('#chatCtx');
  if (!ctx) return;
  const { provider, model } = currentTarget();
  const mandatory = !!(model && model.reasoningRequired);
  const supports = !!(model && model.reasoning !== false);
  const on = mandatory || !!state.prefs.reasoning;
  const activeKey = provider ? activeKeyFor(provider.id) : null;
  const providerKeys = provider ? keysFor(provider.id) : [];
  const noKey = !!provider && !activeKey;

  const effortOptions = EFFORTS.map(
    (e) => '<option value="' + e + '"' + (state.prefs.effort === e ? ' selected' : '') + '>' + e + '</option>'
  ).join('');

  ctx.innerHTML =
    '<button type="button" class="ctx-chip ' + (on ? 'on' : '') + (mandatory ? ' locked' : '') + '" data-act="reasoning">' +
    icon(mandatory ? 'lock' : 'brain') + (mandatory ? 'Reasoning required' : 'Reasoning ' + (on ? 'on' : 'off')) +
    '</button>' +
    (on && supports
      ? '<span class="ctx-chip on">' + icon('sliders') +
        '<select data-act="effort" aria-label="Reasoning effort">' + effortOptions + '</select></span>'
      : '') +
    (providerKeys.length > 1
      ? '<button type="button" class="ctx-chip on" data-act="keypick" title="Choose which stored key the chat uses">' +
        icon('key') + escapeHtml(activeKey.label) + '</button>'
      : '') +
    '<button type="button" class="ctx-chip" data-act="temp">' + icon('activity') + ' temp ' +
    Number(state.prefs.temperature).toFixed(1) + '</button>' +
    '<button type="button" class="ctx-chip" data-act="system">' + icon('message') + ' system</button>' +
    (noKey ? '<button type="button" class="ctx-chip locked" data-act="addkey">' + icon('key') + ' add key</button>' : '');

  const label = rootEl.querySelector('#reasoningLabel');
  if (label) label.textContent = on ? (mandatory ? 'required for this model' : 'on') : 'off';
}

function scrollToBottom(force = false) {
  if (!rootEl) return;
  const el = rootEl.querySelector('#chatScroll');
  if (!el) return;
  if (force || stick) el.scrollTop = el.scrollHeight;
}

function paintMessages(forceScroll = false) {
  if (!rootEl) return;
  const inner = rootEl.querySelector('#chatInner');
  if (!inner) return;
  if (!convo || !convo.messages.length) {
    inner.innerHTML = welcomeHtml();
    updateHeader();
    paintCtx();
    return;
  }
  inner.innerHTML = convo.messages.map((m, i) => messageHtml(m, i)).join('');
  updateHeader();
  paintCtx();
  scrollToBottom(forceScroll);
}

function paintLastMessage() {
  if (!rootEl || !convo || !convo.messages.length) return;
  const index = convo.messages.length - 1;
  const inner = rootEl.querySelector('#chatInner');
  const node = inner && inner.querySelector('[data-msg="' + index + '"]');
  if (!node) {
    paintMessages();
    return;
  }
  const wrap = document.createElement('div');
  wrap.innerHTML = messageHtml(convo.messages[index], index);
  node.replaceWith(wrap.firstElementChild);
  scrollToBottom();
}

/* ------------------------------------------------------------------- actions */
function openModelPicker() {
  const all = allModels().filter((m) => providerActive(m.provider) && modelActive(m.id, m.provider));
  const target = currentTarget();
  const groups = {};
  all.forEach((m) => {
    (groups[m.provider] = groups[m.provider] || []).push(m);
  });

  const body =
    '<div style="position:sticky;top:-1px;z-index:2;background:inherit;padding-bottom:10px">' +
    '<div class="input-group"><input class="input" id="modelSearch" placeholder="Search models, providers…" autocomplete="off">' +
    '</div><div class="hint" style="margin-top:7px">' + all.length +
    ' active · <a href="#/models" data-manage style="color:var(--cyan)">manage registry</a></div></div>' +
    (all.length ? '' :
      '<p class="hint" style="padding:6px 2px 10px">No active models. Open the ' +
      '<a href="#/models" data-manage style="color:var(--cyan)">model registry</a> and switch some on.</p>') +
    '<div id="modelList">' +
    Object.entries(groups)
      .map(([pid, models]) => {
        const p = getProvider(pid);
        const rows = models
          .map((m) => {
            const selected = m.id === target.modelId;
            return (
              '<button type="button" class="model-row m-pick" data-pick="' + escapeHtml(m.id) + '" data-provider="' +
              escapeHtml(pid) + '" data-search="' + escapeHtml((m.name + ' ' + m.id + ' ' + p.name).toLowerCase()) +
              '" style="width:100%;text-align:left">' +
              '<span class="prov-mark" style="width:24px;height:24px;border-radius:7px;font-size:8px;background:' + p.accent + '">' +
              escapeHtml(p.mark) + '</span>' +
              '<span class="model-main"><span class="model-name">' + escapeHtml(m.name) +
              (selected ? '<span class="badge violet">current</span>' : '') +
              (m.router ? '<span class="badge violet">router</span>' : '') +
              (m.reasoningRequired ? '<span class="badge locked">' + icon('lock') + 'required</span>' : '') +
              '</span><span class="model-id">' + escapeHtml(m.id) + '</span></span>' +
              (selected ? '<span style="color:var(--cyan)">' + icon('check') + '</span>' : '') +
              '</button>'
            );
          })
          .join('');
        return (
          '<div class="model-group" style="margin-bottom:9px"><div class="model-group-head" style="cursor:default">' +
          '<span class="prov-mark" style="background:' + p.accent + '">' + escapeHtml(p.mark) + '</span>' +
          '<span class="mg-name">' + escapeHtml(p.name) + '</span>' +
                        '<span class="mg-count">' + models.length + ' on</span>' +
          '</div><div class="model-list">' + rows + '</div></div>'
        );
      })
      .join('') +
    '</div>';

  sheet({
    title: 'Choose a model',
    sub: 'Reasoning badges follow the registry',
    body,
    wide: true,
    onMount(panel, close) {
      const search = panel.querySelector('#modelSearch');
      const list = panel.querySelector('#modelList');
      search.addEventListener('input', () => {
        const q = search.value.trim().toLowerCase();
        list.querySelectorAll('.m-pick').forEach((row) => {
          row.style.display = !q || row.dataset.search.includes(q) ? '' : 'none';
        });
        list.querySelectorAll('.model-group').forEach((group) => {
          const visible = Array.from(group.querySelectorAll('.m-pick')).some((r) => r.style.display !== 'none');
          group.style.display = visible ? '' : 'none';
        });
      });
      list.addEventListener('click', (event) => {
        const row = event.target.closest('[data-pick]');
        if (!row) return;
        const providerId = row.dataset.provider;
        const modelId = row.dataset.pick;
        setActiveModel(providerId, modelId);
        close();
        paintMessages();
        toast('Switched to ' + (modelById(modelId, providerId) || { name: modelId }).name, 'ok', 1600);
      });
      const manage = panel.querySelector('[data-manage]');
      if (manage) manage.addEventListener('click', () => close());
      setTimeout(() => search.focus({ preventScroll: true }), 240);
    }
  });
}

function openConversations() {
  const list = state.convos;
  const body = list.length
    ? '<div class="stack-sm">' +
      list
        .map(
          (c) =>
            '<div class="key-line" data-convo="' + c.id + '" style="cursor:pointer">' +
            '<div class="k-main"><div class="k-label">' + escapeHtml(convoTitle(c)) +
            (c.id === state.activeId ? '<span class="badge violet">open</span>' : '') + '</div>' +
            '<div class="k-val">' + c.messages.length + ' messages · ' + timeAgo(c.updatedAt) + '</div></div>' +
            '<span class="k-act"><button type="button" data-del-convo="' + c.id + '" title="Delete">' + icon('trash') + '</button></span>' +
            '</div>'
        )
        .join('') + '</div>'
    : emptyState('message', 'No saved chats', 'Send a message and it will appear here. Chats are temporary and live only on this device.');

  sheet({
    title: 'Conversations',
    sub: state.convos.length + ' local · temporary by design',
    body,
    onMount(panel, close) {
      panel.addEventListener('click', async (event) => {
        const del = event.target.closest('[data-del-convo]');
        if (del) {
          event.stopPropagation();
          const ok = await confirmDialog({
            title: 'Delete this chat?',
            body: 'Messages in this conversation will be removed from this device.',
            confirmText: 'Delete',
            danger: true
          });
          if (ok) {
            deleteConvo(del.dataset.delConvo);
            close();
            refresh();
            toast('Chat deleted', 'ok');
          }
          return;
        }
        const row = event.target.closest('[data-convo]');
        if (row) {
          selectConvo(row.dataset.convo);
          close();
          refresh();
        }
      });
    }
  });
}

function openChatMenu() {
  const body =
    '<div class="stack-sm">' +
    '<button type="button" class="btn block outline" data-m="export">' + icon('download') + 'Export as markdown</button>' +
    '<button type="button" class="btn block outline" data-m="clear">' + icon('trash') + 'Clear messages</button>' +
    '<button type="button" class="btn block danger" data-m="delete">' + icon('trash') + 'Delete conversation</button>' +
    '</div>' +
    '<p class="hint" style="margin-top:14px">Conversations are temporary and stored only in this browser. Only the model registry and settings are committed to GitHub.</p>';

  sheet({
    title: 'Chat options',
    sub: convo ? convo.messages.length + ' messages' : '',
    body,
    onMount(panel, close) {
      panel.addEventListener('click', async (event) => {
        const btn = event.target.closest('[data-m]');
        if (!btn) return;
        const action = btn.dataset.m;
        if (action === 'export') {
          const md = (convo ? convo.messages : [])
            .map((m) => '## ' + (m.role === 'user' ? 'You' : 'Assistant') + '\n\n' + (m.content || '') + (m.reasoning ? '\n\n> reasoning\n>\n> ' + m.reasoning.replace(/\n/g, '\n> ') : ''))
            .join('\n\n');
          download('aiforge-chat.md', '# AIFORGE chat\n\n' + md, 'text/markdown');
          toast('Chat exported', 'ok');
          close();
          return;
        }
        if (action === 'clear') {
          const ok = await confirmDialog({ title: 'Clear messages?', body: 'This conversation stays, but every message is removed.', confirmText: 'Clear' });
          if (ok && convo) {
            convo.messages = [];
            saveConvo(convo);
            paintMessages(true);
            close();
          }
          return;
        }
        if (action === 'delete') {
          const ok = await confirmDialog({ title: 'Delete conversation?', body: 'This cannot be undone.', confirmText: 'Delete', danger: true });
          if (ok && convo) {
            deleteConvo(convo.id);
            convo = ensureConvo();
            close();
            refresh();
          }
        }
      });
    }
  });
}

function openKeyPicker(providerId) {
  const provider = getProvider(providerId);
  if (!provider) return;
  const keys = keysFor(providerId);
  const active = activeKeyFor(providerId);
  const body =
    '<div class="stack-sm">' +
    keys
      .map(
        (k) =>
          '<button type="button" class="key-line' + (active && active.id === k.id ? ' active-key' : '') +
          '" data-pickkey="' + k.id + '" style="width:100%;text-align:left;font:inherit">' +
          '<div class="k-main"><div class="k-label">' + escapeHtml(k.label) +
          (active && active.id === k.id ? '<span class="badge ok">in use</span>' : '') + '</div>' +
          '<div class="k-val">' + escapeHtml(maskKey(k.key)) + '</div></div>' +
          (active && active.id === k.id
            ? '<span class="k-act" style="color:var(--cyan)">' + icon('check') + '</span>'
            : '') +
          '</button>'
      )
      .join('') +
    '</div>' +
    '<p class="hint" style="margin-top:12px">Every key stays in this browser. The chat sends the selected one to ' +
    escapeHtml(provider.name) + '.</p>';

  sheet({
    title: 'Choose an API key',
    sub: provider.name + ' · ' + keys.length + ' stored',
    body,
    onMount(panel, close) {
      panel.addEventListener('click', (event) => {
        const pick = event.target.closest('[data-pickkey]');
        if (!pick) return;
        setActiveKey(providerId, pick.dataset.pickkey);
        close();
        paintCtx();
        toast('Switched key', 'ok', 1500);
      });
    }
  });
}

function openTemperature() {
  const body =
    '<div class="row" style="justify-content:space-between;margin-bottom:8px">' +
    '<span class="tiny muted">Creativity</span><span class="range-val" id="tempVal">' +
    Number(state.prefs.temperature).toFixed(1) + '</span></div>' +
    '<input type="range" class="range" id="tempRange" min="0" max="2" step="0.1" value="' + Number(state.prefs.temperature) + '">' +
    '<div class="row" style="justify-content:space-between;margin-top:6px"><span class="tiny dim">precise</span><span class="tiny dim">wild</span></div>' +
    '<div class="sec-note" style="margin-top:14px">' + icon('info') +
    '<span>Sent as <span class="mono">temperature</span>. Some reasoning models ignore values below 1.</span></div>';

  sheet({
    title: 'Temperature',
    body,
    onMount(panel) {
      const range = panel.querySelector('#tempRange');
      const out = panel.querySelector('#tempVal');
      range.addEventListener('input', () => {
        const value = Number(range.value);
        out.textContent = value.toFixed(1);
        state.prefs.temperature = value;
      });
    },
    onClose() {
      setPref('temperature', Number(state.prefs.temperature));
      paintCtx();
    }
  });
}

function openSystemPrompt() {
  const body =
    '<div class="field"><label class="label" for="sp">System prompt</label>' +
    '<textarea class="textarea" id="sp" rows="6" style="min-height:150px">' + escapeHtml(state.prefs.systemPrompt || '') + '</textarea>' +
    '<span class="hint">Prepend to every request. Leave empty for none.</span></div>' +
    '<div class="btn-row" style="justify-content:flex-end"><button type="button" class="btn primary" data-save>Save prompt</button></div>';

  sheet({
    title: 'System prompt',
    body,
    onMount(panel, close) {
      panel.querySelector('[data-save]').addEventListener('click', () => {
        setPref('systemPrompt', panel.querySelector('#sp').value);
        close();
        toast('System prompt saved', 'ok');
      });
    }
  });
}

/* ------------------------------------------------------------------ streaming */
function pushAssistant(convoRef) {
  const target = ensureActiveModel();
  const msg = {
    role: 'assistant',
    content: '',
    reasoning: '',
    ts: Date.now(),
    model: target.model,
    provider: target.provider,
    pending: true,
    stats: null,
    error: null
  };
  convoRef.messages.push(msg);
  return msg;
}

async function complete(convoRef) {
  const target = ensureActiveModel();
  const provider = getProvider(target.provider);
  const model = modelById(target.model, target.provider) ||
    allModels().find((m) => m.id === target.model && m.provider === target.provider);
  const assistant = convoRef.messages[convoRef.messages.length - 1];

  if (!provider || !model) {
    assistant.pending = false;
    assistant.error = 'No model selected. Open the model picker and enable one in the registry.';
    saveConvo(convoRef);
    paintMessages(true);
    return;
  }

  const keyRec = activeKeyFor(provider.id);
  if (!keyRec) {
    assistant.pending = false;
    assistant.error = 'No ' + provider.name + ' key on this device. Add one in the Keys tab.';
    saveConvo(convoRef);
    paintMessages(true);
    return;
  }

  if (!providerActive(provider.id)) {
    assistant.pending = false;
    assistant.error = provider.name + ' is disabled in the model registry. Enable it in Models.';
    saveConvo(convoRef);
    paintMessages(true);
    return;
  }

  const history = convoRef.messages
    .slice(0, -1)
    .filter((m) => m.content && !m.error)
    .map((m) => ({ role: m.role, content: m.content }));

  abortCtrl = new AbortController();
  setSending(true);
  let raf = null;

  const schedule = () => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = null;
      paintLastMessage();
    });
  };

  try {
    const result = await chatRequest({
      providerId: provider.id,
      key: keyRec.key,
      baseUrl: provider.id === 'custom' ? state.prefs.customBaseUrl : provider.baseUrl,
      model: model.id,
      messages: history,
      system: state.prefs.systemPrompt || '',
      reasoning: state.prefs.reasoning,
      effort: state.prefs.effort,
      temperature: state.prefs.temperature,
      maxTokens: state.prefs.maxTokens,
      stream: state.prefs.streaming,
      signal: abortCtrl.signal,
      timeout: 180000,
      onDelta(text) {
        assistant.content += text;
        assistant.pending = true;
        schedule();
      },
      onReasoning(text) {
        assistant.reasoning += text;
        schedule();
      }
    });

    assistant.content = result.text || assistant.content;
    if (result.reasoning) assistant.reasoning = result.reasoning;
    if (model.router && result.actualModel && result.actualModel !== model.id) {
      const actual = String(result.actualModel);
      assistant.model = actual;
      mergeFetchedModels(provider.id, [actual]);
      setActiveModel(provider.id, actual);
      toast('Free router used ' + actual + ' — continuing with it', 'info', 4200);
    }
    assistant.pending = false;
    assistant.error = null;
    assistant.stats = {
      ms: result.ms,
      ttft: result.ttft,
      usage: result.usage,
      finish: result.finish
    };
    assistant.ts = Date.now();
  } catch (err) {
    assistant.pending = false;
    const aborted = err && (err.name === 'AbortError' || /aborted/i.test(err.message || ''));
    if (aborted) {
      assistant.aborted = true;
      assistant.content = assistant.content.trim();
    } else {
      assistant.error = explainError(err, {
        baseUrl: provider.id === 'custom' ? state.prefs.customBaseUrl : provider.baseUrl,
        timeout: 180
      });
    }
    assistant.stats = assistant.stats || null;
  } finally {
    abortCtrl = null;
    setSending(false);
    if (convoRef.messages.length && convoRef.messages[0].role === 'user') convoRef.title = convoTitle(convoRef);
    saveConvo(convoRef);
    paintMessages(true);
  }
}

function setSending(on) {
  if (!rootEl) return;
  const btn = rootEl.querySelector('#sendBtn');
  if (!btn) return;
  btn.innerHTML = on ? icon('stop') : icon('send');
  btn.classList.toggle('stop', on);
  btn.setAttribute('aria-label', on ? 'Stop generating' : 'Send message');
}

async function sendUser(text) {
  const value = String(text || '').trim();
  if (!value || abortCtrl) return;
  const target = ensureActiveModel();
  const provider = getProvider(target.provider);
  if (!provider) {
    toast('Enable a provider in the Models tab first.', 'warn');
    return;
  }
  if (!activeKeyFor(provider.id)) {
    toast('Add a ' + provider.name + ' key first.', 'warn');
    location.hash = '#/keys';
    return;
  }

  const input = rootEl.querySelector('#prompt');
  if (input) {
    input.value = '';
    input.style.height = 'auto';
  }
  convo.messages.push({ role: 'user', content: value, ts: Date.now() });
  const assistant = pushAssistant(convo);
  convo.title = convoTitle(convo);
  saveConvo(convo);
  paintMessages(true);
  await complete(convo);
}

function regenerate() {
  if (!convo || abortCtrl) return;
  const last = convo.messages[convo.messages.length - 1];
  if (last && last.role === 'assistant') convo.messages.pop();
  if (!convo.messages.some((m) => m.role === 'user')) return;
  pushAssistant(convo);
  saveConvo(convo);
  paintMessages(true);
  complete(convo);
}

/* --------------------------------------------------------------------- mount */
export function renderChat(root) {
  rootEl = root;
  convo = ensureConvo();
  stick = true;
  root.className = 'view chat-mode';

  root.innerHTML =
    '<div class="chat-view">' +
    '<div class="chat-head">' +
    '<button type="button" class="icon-btn" data-act="drawer" aria-label="Conversations">' + icon('menu') + '</button>' +
    '<button type="button" class="chat-title-btn" data-act="models" aria-label="Choose model">' +
    '<span class="model-dot"></span><span class="t" id="chatModelName">Model</span>' +
    '<span class="chev">' + icon('chevronDown') + '</span></button>' +
    '<button type="button" class="icon-btn" data-act="newchat" aria-label="New chat">' + icon('plus') + '</button>' +
    '<button type="button" class="icon-btn" data-act="menu" aria-label="Chat options">' + icon('more') + '</button>' +
    '</div>' +
    '<div class="chat-scroll" id="chatScroll"><div class="chat-inner" id="chatInner"></div></div>' +
    '<div class="chat-foot">' +
    '<div class="chat-ctx" id="chatCtx"></div>' +
    '<form class="composer" id="composer" autocomplete="off">' +
    '<textarea id="prompt" rows="1" placeholder="Message a free model…" aria-label="Message"></textarea>' +
    '<button class="send-btn" id="sendBtn" type="submit" aria-label="Send message">' + icon('send') + '</button>' +
    '</form>' +
    '<div class="chat-disclaimer">Keys never leave this device except to the provider · reasoning <span id="reasoningLabel">on</span></div>' +
    '</div></div>';

  const scroll = root.querySelector('#chatScroll');
  const form = root.querySelector('#composer');
  const input = root.querySelector('#prompt');

  scroll.addEventListener('scroll', () => {
    stick = scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight < 90;
  });

  input.addEventListener('input', () => {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 132) + 'px';
  });

  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !isMobilePointer()) {
      event.preventDefault();
      sendUser(input.value);
    }
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (abortCtrl) {
      abortCtrl.abort();
      return;
    }
    sendUser(input.value);
  });

  root.querySelector('#sendBtn').addEventListener('click', (event) => {
    if (abortCtrl) {
      event.preventDefault();
      abortCtrl.abort();
    }
  });

  root.addEventListener('click', async (event) => {
    const suggest = event.target.closest('[data-suggest]');
    if (suggest) {
      input.value = suggest.dataset.suggest;
      input.focus();
      input.dispatchEvent(new Event('input'));
      return;
    }

    const actionEl = event.target.closest('[data-act]');
    if (!actionEl) return;
    const action = actionEl.dataset.act;

    if (action === 'reason-block') {
      actionEl.closest('.reasoning').classList.toggle('collapsed');
      return;
    }
    if (action === 'drawer') return openConversations();
    if (action === 'models') return openModelPicker();
    if (action === 'newchat') {
      if (abortCtrl) abortCtrl.abort();
      newConvo();
      convo = ensureConvo();
      paintMessages(true);
      return;
    }
    if (action === 'menu') return openChatMenu();
    if (action === 'reasoning') {
      const { model } = currentTarget();
      if (model && model.reasoningRequired) {
        toast('This model always reasons. It cannot be switched off.', 'warn');
        return;
      }
      setPref('reasoning', !state.prefs.reasoning);
      paintCtx();
      return;
    }
    if (action === 'temp') return openTemperature();
    if (action === 'system') return openSystemPrompt();
    if (action === 'keypick') {
      const { providerId } = currentTarget();
      if (providerId) openKeyPicker(providerId);
      return;
    }
    if (action === 'addkey') {
      const { provider } = currentTarget();
      location.hash = '#/keys';
      if (provider) toast('Add a ' + provider.name + ' key, then come back.', 'info', 2600);
      return;
    }

    const index = Number(actionEl.dataset.index);
    if (action === 'copy-msg') {
      const msg = convo.messages[index];
      if (msg) {
        const ok = await copyText(msg.content);
        toast(ok ? 'Reply copied' : 'Copy failed', ok ? 'ok' : 'err', 1500);
      }
      return;
    }
    if (action === 'regen') return regenerate();
    if (action === 'del-msg') {
      convo.messages.splice(index, 1);
      saveConvo(convo);
      paintMessages();
    }
  });

  root.querySelector('#chatCtx').addEventListener('change', (event) => {
    const select = event.target.closest('[data-act="effort"]');
    if (select) {
      setPref('effort', select.value);
      paintCtx();
    }
  });

  paintMessages(true);
  setTimeout(() => {
    if (window.innerWidth > 900) input.focus({ preventScroll: true });
  }, 260);

  return () => {
    if (abortCtrl) {
      try {
        abortCtrl.abort();
      } catch (_) {}
    }
    abortCtrl = null;
    rootEl = null;
  };
}
