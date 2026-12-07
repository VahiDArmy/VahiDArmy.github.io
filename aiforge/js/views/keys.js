/* AIFORGE — key vault. Keys live in this browser only. */

import { state, keysFor, addKey, removeKey, updateKey, allKeyPairs, providerActive, activeKeyFor, setActiveKey } from '../store.js';
import { PROVIDERS, getProvider } from '../providers.js';
import { testKey, STATUS_META } from '../api.js';
import { icon, toast, sheet, confirmDialog, emptyState, providerMark, statusBadge } from '../ui.js';
import { escapeHtml, maskKey, fmtMs, timeAgo, copyText } from '../utils.js';

export function openAddKeySheet(defaultProvider = 'groq', onDone) {
  const options = PROVIDERS.map(
    (p) => '<option value="' + p.id + '"' + (p.id === defaultProvider ? ' selected' : '') + '>' + escapeHtml(p.name) + '</option>'
  ).join('');

  const body =
    '<form id="addKeyForm">' +
    '<div class="field"><label class="label" for="akProvider">Provider</label>' +
    '<select class="select" id="akProvider" name="provider">' + options + '</select></div>' +
    '<div class="field"><label class="label" for="akLabel">Label <span class="dim">optional</span></label>' +
    '<input class="input" id="akLabel" name="label" placeholder="personal, spare, work…" autocomplete="off"></div>' +
    '<div class="field"><label class="label" for="akKey">API key</label>' +
    '<input class="input input-mono" id="akKey" name="key" placeholder="paste the key" autocomplete="off" spellcheck="false">' +
    '<span class="hint" id="akHint"></span></div>' +
    '<div class="sec-note" style="margin-bottom:14px">' + icon('shield') +
    '<span>Saved in this browser only. It is sent to the provider you choose and never to GitHub or anywhere else.</span></div>' +
    '<button class="btn primary block" type="submit">' + icon('key') + 'Save key on this device</button>' +
    '</form>';

  sheet({
    title: 'Add an API key',
    sub: 'Local storage · never committed',
    body,
    onMount(panel, close) {
      const form = panel.querySelector('#addKeyForm');
      const select = panel.querySelector('#akProvider');
      const hint = panel.querySelector('#akHint');
      const syncHint = () => {
        const p = getProvider(select.value);
        const c = getProvider('custom');
        if (p.id === 'custom') {
          hint.innerHTML = 'Base URL comes from Settings → Custom endpoint. Model list is comma separated.';
        } else {
          hint.innerHTML =
            (p.docs ? '<a href="' + escapeHtml(p.docs) + '" target="_blank" rel="noopener" style="color:var(--cyan)">Get a key</a>' : '') +
            ' · prefix <span class="mono">' + escapeHtml(p.keyHint || '—') + '</span> · ' + escapeHtml(p.note || '');
        }
      };
      select.addEventListener('change', syncHint);
      syncHint();

      form.addEventListener('submit', (event) => {
        event.preventDefault();
        const providerId = select.value;
        const key = form.querySelector('#akKey').value.trim();
        const label = form.querySelector('#akLabel').value.trim();
        if (!key) {
          toast('Paste a key first.', 'warn');
          return;
        }
        try {
          addKey(providerId, key, label);
          close();
          toast('Key saved on this device', 'ok');
          if (onDone) onDone(providerId);
        } catch (err) {
          toast(err.message || 'Could not save that key.', 'err');
        }
      });
      setTimeout(() => panel.querySelector('#akKey').focus({ preventScroll: true }), 260);
    }
  });
}

export function renderKeys(root) {
  root.className = 'view';
  const revealed = new Set();

  function keyStats() {
    const pairs = allKeyPairs();
    const healthy = pairs.filter((p) => p.key.lastTest && p.key.lastTest.status === 'ok').length;
    return { keys: pairs.length, providers: new Set(pairs.map((p) => p.provider.id)).size, healthy };
  }

  function keyLine(provider, key) {
    const open = revealed.has(provider.id + ':' + key.id);
    const lt = key.lastTest;
    const active = activeKeyFor(provider.id);
    const inUse = !!active && active.id === key.id;
    return (
      '<div class="key-line' + (inUse ? ' active-key' : '') + '">' +
      '<div class="k-main"><div class="k-label">' + escapeHtml(key.label) + statusBadge(lt ? lt.status : 'untested') +
      (inUse ? '<span class="badge ok">chat</span>' : '') + '</div>' +
      '<div class="k-val">' + escapeHtml(open ? key.key : maskKey(key.key)) +
      (lt && lt.ms ? ' · ' + fmtMs(lt.ms) : '') +
      (lt && lt.at ? ' · ' + timeAgo(lt.at) : '') + '</div>' +
      (lt && lt.error ? '<div class="test-meta" style="color:#fecdd3">' + escapeHtml(String(lt.error).slice(0, 110)) + '</div>' : '') +
      '</div>' +
      '<span class="k-act">' +
      '<button type="button" class="' + (inUse ? 'on' : '') + '" data-usekey="' + provider.id + ':' + key.id + '" title="' +
      (inUse ? 'Used in chat' : 'Use this key in chat') + '">' + icon(inUse ? 'check' : 'target') + '</button>' +
      '<button type="button" data-reveal="' + provider.id + ':' + key.id + '" title="' + (open ? 'Hide' : 'Reveal') + '">' +
      icon(open ? 'eyeOff' : 'eye') + '</button>' +
      '<button type="button" data-copykey="' + provider.id + ':' + key.id + '" title="Copy">' + icon('copy') + '</button>' +
      '<button type="button" data-test="' + key.id + '" data-provider="' + provider.id + '" title="Test">' + icon('play') + '</button>' +
      '<button type="button" data-delkey="' + key.id + '" data-provider="' + provider.id + '" title="Remove">' + icon('trash') + '</button>' +
      '</span></div>'
    );
  }

  function card(provider) {
    const list = keysFor(provider.id);
    const active = activeKeyFor(provider.id);
    return (
      '<div class="card" style="--pc:' + provider.accent + '">' +
      '<div class="kc-head">' + providerMark(provider) +
      '<div class="grow"><div class="prov-name">' + escapeHtml(provider.name) + '</div>' +
      '<div class="prov-sub">' + list.length + ' key' + (list.length === 1 ? '' : 's') +
      (list.length > 1 && active ? ' · using ' + escapeHtml(active.label) : '') +
      (providerActive(provider.id) ? '' : ' · provider disabled') + '</div></div>' +
      '<button type="button" class="btn xs outline" data-addkey="' + provider.id + '">' + icon('plus') + 'Add</button>' +
      '</div>' +
      (list.length
        ? '<div style="margin-top:7px">' + list.map((k) => keyLine(provider, k)).join('') + '</div>'
        : '<div class="key-empty" style="margin-top:10px"><span>No key yet</span>' +
          '<span class="tiny dim">' + escapeHtml(provider.keyHint || '') + '</span></div>') +
      '</div>'
    );
  }

  function html() {
    const s = keyStats();
    const configured = PROVIDERS.filter((p) => keysFor(p.id).length);
    const missing = PROVIDERS.filter((p) => !keysFor(p.id).length && !p.custom);

    return (
      '<div class="view-head"><div class="eyebrow">vault</div>' +
      '<div class="row-between" style="align-items:flex-start;gap:12px">' +
      '<div><h1 class="view-title">API keys</h1>' +
      '<p class="view-sub">Every key stays in this browser. Add many per provider — the lab tests each one separately.</p></div>' +
      '<button type="button" class="btn primary sm" data-addkey="">' + icon('plus') + 'Add</button></div></div>' +

      '<div class="sec-note">' + icon('shield') +
      '<span><b>Local only.</b> Keys are written to <span class="mono">localStorage</span> on this device. They are never put in <span class="mono">db.json</span>, never committed, and never uploaded anywhere except the provider you call.</span></div>' +

      '<div class="kpis" style="margin-top:12px">' +
      '<div class="kpi"><span class="kpi-label">Keys</span><span class="kpi-value">' + s.keys + '</span><span class="kpi-foot">across ' + s.providers + ' providers</span></div>' +
      '<div class="kpi"><span class="kpi-label">Providers</span><span class="kpi-value">' + s.providers + '<small>/' + PROVIDERS.length + '</small></span><span class="kpi-foot">configured</span></div>' +
      '<div class="kpi"><span class="kpi-label">Healthy</span><span class="kpi-value ' + (s.healthy ? 'ok' : '') + '">' + s.healthy + '</span><span class="kpi-foot">last known</span></div>' +
      '</div>' +

      (s.keys === 0 ? '<div class="card" style="margin-top:12px">' +
        emptyState('key', 'No keys yet', 'Start with one provider. OpenRouter and Groq are the quickest free tiers to test.', '<button type="button" class="btn primary sm" data-addkey="groq">Add a key</button>') +
        '</div>' : '') +

      '<div class="section"><div class="section-head"><div class="section-title">' + icon('key') + 'Stored keys</div>' +
      '<span class="tiny dim">' + configured.length + ' configured</span></div>' +
      '<div class="grid-auto">' + PROVIDERS.map(card).join('') + '</div></div>' +

      (missing.length
        ? '<div class="section"><div class="section-head"><div class="section-title">' + icon('globe') + 'Where to get free keys</div></div>' +
          '<div class="stack-sm">' + missing.map(
            (p) =>
              '<a class="key-line" href="' + escapeHtml(p.docs || '#') + '" target="_blank" rel="noopener" style="text-decoration:none">' +
              providerMark(p) +
              '<div class="k-main"><div class="k-label">' + escapeHtml(p.name) + '</div>' +
              '<div class="k-val" style="font-family:var(--font);font-size:11px">' + escapeHtml(p.note) + '</div></div>' +
              '<span class="k-act" style="color:var(--dim)">' + icon('external') + '</span></a>'
          ).join('') + '</div></div>'
        : '') +

      '<p class="hint" style="margin-top:18px">Tip: keep a spare key per provider and probe both. The key marked <span class="mono">chat</span> is the one the chat sends; switch it with the target button. Rate limits change without notice — the lab history shows when a key stopped answering.</p>'
    );
  }

  function paint() {
    const y = window.scrollY;
    root.innerHTML = html();
    window.scrollTo(0, y);
  }

  async function testOne(providerId, keyId) {
    const provider = getProvider(providerId);
    const key = keysFor(providerId).find((k) => k.id === keyId);
    if (!provider || !key) return;
    updateKey(providerId, keyId, { lastTest: { status: 'running', at: Date.now() } });
    paint();
    const res = await testKey({
      providerId,
      key: key.key,
      probe: state.prefs.deepProbe,
      baseUrl: providerId === 'custom' ? state.prefs.customBaseUrl : provider.baseUrl,
      timeout: Math.max(8, Number(state.prefs.timeout) || 20) * 1000
    });
    updateKey(providerId, keyId, {
      lastTest: {
        status: res.status,
        ms: res.ms,
        models: res.models || 0,
        at: Date.now(),
        error: res.error || null,
        probe: res.probe || null
      }
    });
    paint();
    toast(
      provider.name + ': ' + (STATUS_META[res.status] ? STATUS_META[res.status].label : res.status),
      res.status === 'ok' ? 'ok' : 'warn',
      2600
    );
  }

  root.innerHTML = html();

  root.addEventListener('click', async (event) => {
    const add = event.target.closest('[data-addkey]');
    if (add) return openAddKeySheet(add.dataset.addkey || 'groq', () => paint());

    const use = event.target.closest('[data-usekey]');
    if (use) {
      const [pid, kid] = use.dataset.usekey.split(':');
      const provider = getProvider(pid);
      const key = keysFor(pid).find((k) => k.id === kid);
      if (key && setActiveKey(pid, kid)) {
        paint();
        toast('Chat now uses ' + (provider ? provider.name + ' · ' : '') + key.label, 'ok', 2000);
      }
      return;
    }

    const reveal = event.target.closest('[data-reveal]');
    if (reveal) {
      const id = reveal.dataset.reveal;
      if (revealed.has(id)) revealed.delete(id);
      else revealed.add(id);
      paint();
      return;
    }

    const copyBtn = event.target.closest('[data-copykey]');
    if (copyBtn) {
      const [pid, kid] = copyBtn.dataset.copykey.split(':');
      const key = keysFor(pid).find((k) => k.id === kid);
      if (key) {
        const ok = await copyText(key.key);
        toast(ok ? 'Key copied' : 'Copy failed', ok ? 'ok' : 'err', 1600);
      }
      return;
    }

    const testBtn = event.target.closest('[data-test]');
    if (testBtn) return testOne(testBtn.dataset.provider, testBtn.dataset.test);

    const del = event.target.closest('[data-delkey]');
    if (del) {
      const ok = await confirmDialog({
        title: 'Remove this key?',
        body: 'It is deleted from this device immediately. The provider key itself stays valid until you revoke it there.',
        confirmText: 'Remove',
        danger: true
      });
      if (ok) {
        removeKey(del.dataset.provider, del.dataset.delkey);
        paint();
        toast('Key removed', 'ok');
      }
    }
  });
}
