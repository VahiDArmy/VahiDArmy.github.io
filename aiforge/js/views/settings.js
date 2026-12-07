/* AIFORGE — settings. */

import {
  state, setPref, setGithub, ghConfigured, publicDb, exportBundle, importBundle,
  resetAll, clearConvos, clearResults, storageSize, dbStats
} from '../store.js';
import { testRepo, fileUrl, repoUrl } from '../github.js';
import { pushNow, pullNow, isSyncing } from '../sync.js';
import { icon, toast, confirmDialog, setBusy } from '../ui.js';
import { escapeHtml, download, readJSONFile, timeAgo, bytes } from '../utils.js';
import { applyTheme, THEMES } from '../theme.js';
import { EFFORTS } from '../providers.js';

export function renderSettings(root) {
  root.className = 'view';
  let showJson = false;

  function themeSeg() {
    return (
      '<div class="seg">' +
      THEMES.map(
        (t) =>
          '<button type="button" class="' + (state.prefs.theme === t ? 'active' : '') + '" data-theme-set="' + t + '">' +
          t.charAt(0).toUpperCase() + t.slice(1) + '</button>'
      ).join('') +
      '</div>'
    );
  }

  function ghStatus() {
    if (!state.gh.token) return '<span class="badge">no token</span> <span class="tiny dim">stored locally</span>';
    if (isSyncing()) return '<span class="badge info">syncing…</span>';
    if (state.gh.lastError) return '<span class="badge err">error</span> <span class="tiny dim">' + escapeHtml(state.gh.lastError.slice(0, 90)) + '</span>';
    if (state.db.dirty) return '<span class="badge warn">uncommitted</span> <span class="tiny dim">auto-sync ' + (state.prefs.autoSync ? 'on' : 'off') + '</span>';
    return '<span class="badge ok">in sync</span> <span class="tiny dim">' + (state.gh.lastSync ? timeAgo(state.gh.lastSync) : 'ready') + '</span>';
  }

  function html() {
    const stats = dbStats();
    const size = storageSize();
    const target = fileUrl(state.gh);
    const commit = state.gh.lastCommit;
    const configured = ghConfigured();

    return (
      '<div class="view-head"><div class="eyebrow">control room</div>' +
      '<h1 class="view-title">Settings</h1>' +
      '<p class="view-sub">Local-first defaults. Everything here except secrets is mirrored into the committed database.</p></div>' +

      '<div class="grid-2">' +

      /* appearance */
      '<div class="card"><div class="card-head"><div><div class="card-title">' + icon('sun') + 'Interface</div>' +
      '<div class="card-sub">Theme and reasoning visibility.</div></div></div>' +
      '<div class="set-row"><div class="sr-main"><div class="sr-title">Theme</div>' +
      '<div class="sr-sub">Dark is default. OLED uses true black on mobile.</div></div>' + themeSeg() + '</div>' +
      '<div class="set-row"><div class="sr-main"><div class="sr-title">Show reasoning traces</div>' +
      '<div class="sr-sub">Display chain-of-thought blocks returned by the model.</div></div>' +
      '<label class="switch"><input type="checkbox" data-pref="showReasoning"' + (state.prefs.showReasoning ? ' checked' : '') + '>' +
      '<span class="track"></span></label></div>' +
      '</div>' +

      /* chat defaults */
      '<div class="card"><div class="card-head"><div><div class="card-title">' + icon('brain') + 'Assistant defaults</div>' +
      '<div class="card-sub">Applied to every new message.</div></div></div>' +
      '<div class="set-row"><div class="sr-main"><div class="sr-title">Reasoning</div>' +
      '<div class="sr-sub">On by default. Models marked mandatory ignore the off state.</div></div>' +
      '<label class="switch"><input type="checkbox" data-pref="reasoning"' + (state.prefs.reasoning ? ' checked' : '') + '>' +
      '<span class="track"></span></label></div>' +
      '<div class="set-row"><div class="sr-main"><div class="sr-title">Reasoning effort</div>' +
      '<div class="sr-sub">Sent as <span class="mono">reasoning_effort</span>, OpenRouter reasoning, or a Gemini thinking budget.</div></div>' +
      '<div class="seg">' + EFFORTS.map(
        (e) => '<button type="button" class="' + (state.prefs.effort === e ? 'active' : '') + '" data-effort="' + e + '">' + e.charAt(0).toUpperCase() + e.slice(1) + '</button>'
      ).join('') + '</div></div>' +
      '<div class="set-row"><div class="sr-main"><div class="sr-title">Temperature <span class="range-val" id="tempOut">' +
      Number(state.prefs.temperature).toFixed(1) + '</span></div></div>' +
      '<div style="width:132px;flex:none"><input type="range" class="range" data-range="temperature" min="0" max="2" step="0.1" value="' +
      Number(state.prefs.temperature) + '"></div></div>' +
      '<div class="set-row"><div class="sr-main"><div class="sr-title">Max output tokens</div>' +
      '<div class="sr-sub">Higher values can hit free-tier ceilings.</div></div>' +
      '<input class="input input-sm" type="number" min="16" max="32000" step="16" style="width:92px" data-num="maxTokens" value="' +
      Number(state.prefs.maxTokens) + '"></div>' +
      '<div class="set-row"><div class="sr-main"><div class="sr-title">Stream responses</div>' +
      '<div class="sr-sub">Off falls back to a single JSON response.</div></div>' +
      '<label class="switch"><input type="checkbox" data-pref="streaming"' + (state.prefs.streaming ? ' checked' : '') + '>' +
      '<span class="track"></span></label></div>' +
      '<div class="field" style="margin-top:12px"><label class="label" for="sysPrompt">System prompt</label>' +
      '<textarea class="textarea" id="sysPrompt" data-text="systemPrompt" rows="3" style="min-height:72px">' +
      escapeHtml(state.prefs.systemPrompt || '') + '</textarea>' +
      '<span class="hint">Saved when the field loses focus.</span></div>' +
      '</div>' +

      /* testing */
      '<div class="card"><div class="card-head"><div><div class="card-title">' + icon('flask') + 'Test lab</div>' +
      '<div class="card-sub">How aggressively keys are probed.</div></div></div>' +
      '<div class="set-row"><div class="sr-main"><div class="sr-title">Deep probe</div>' +
      '<div class="sr-sub">Adds a tiny streaming completion after listing models.</div></div>' +
      '<label class="switch"><input type="checkbox" data-pref="deepProbe"' + (state.prefs.deepProbe ? ' checked' : '') + '>' +
      '<span class="track"></span></label></div>' +
      '<div class="set-row"><div class="sr-main"><div class="sr-title">Parallel tests</div>' +
      '<div class="sr-sub">Keeps free tiers from rate-limiting the whole batch.</div></div>' +
      '<select class="select" data-select="concurrency" style="width:84px;min-height:34px;font-size:12px">' +
      [1, 2, 3, 4].map((n) => '<option value="' + n + '"' + (Number(state.prefs.concurrency) === n ? ' selected' : '') + '>' + n + '</option>').join('') +
      '</select></div>' +
      '<div class="set-row"><div class="sr-main"><div class="sr-title">Request timeout</div>' +
      '<div class="sr-sub">Per request, in seconds.</div></div>' +
      '<select class="select" data-select="timeout" style="width:92px;min-height:34px;font-size:12px">' +
      [10, 20, 30, 45, 60].map((n) => '<option value="' + n + '"' + (Number(state.prefs.timeout) === n ? ' selected' : '') + '>' + n + 's</option>').join('') +
      '</select></div>' +
      '<div class="set-row"><div class="sr-main"><div class="sr-title">Registry size</div>' +
      '<div class="sr-sub">' + stats.active + ' active of ' + stats.total + ' models.</div></div>' +
      '<a class="btn xs outline" href="#/models">' + icon('cpu') + 'Manage</a></div>' +
      '</div>' +

      /* custom endpoint */
      '<div class="card"><div class="card-head"><div><div class="card-title">' + icon('code') + 'Custom endpoint</div>' +
      '<div class="card-sub">Any OpenAI-compatible server or proxy.</div></div></div>' +
      '<div class="field"><label class="label" for="customBase">Base URL</label>' +
      '<input class="input input-mono" id="customBase" data-text="customBaseUrl" value="' + escapeHtml(state.prefs.customBaseUrl || '') + '" placeholder="https://host/v1">' +
      '<span class="hint">Used when the Custom provider is selected in Keys.</span></div>' +
      '<div class="field"><label class="label" for="customModels">Model ids</label>' +
      '<textarea class="textarea input-mono" id="customModels" data-text="customModels" rows="3" style="min-height:70px" placeholder="model-a, model-b">' +
      escapeHtml(state.prefs.customModels || '') + '</textarea>' +
      '<span class="hint">Comma or newline separated. Each appears in the registry as a custom model.</span></div>' +
      '</div>' +

      /* github */
      '<div class="card" style="grid-column:1/-1"><div class="card-head"><div><div class="card-title">' + icon('github') + 'GitHub database</div>' +
      '<div class="card-sub">Essentials only: model statuses, provider switches, settings. Keys never go here.</div></div>' +
      '<div class="row" style="gap:6px">' + ghStatus() + '</div></div>' +

      '<div class="sec-note warn" style="margin-bottom:14px">' + icon('key') +
      '<span>The token is kept in <span class="mono">localStorage</span>. Use a fine-grained token limited to this repository with <b>Contents: Read and write</b>.</span></div>' +

      '<div class="grid-2">' +
      '<div class="field"><label class="label" for="ghOwner">Owner</label>' +
      '<input class="input" id="ghOwner" data-gh-field="owner" value="' + escapeHtml(state.gh.owner) + '" autocomplete="off" spellcheck="false"></div>' +
      '<div class="field"><label class="label" for="ghRepo">Repository</label>' +
      '<input class="input" id="ghRepo" data-gh-field="repo" value="' + escapeHtml(state.gh.repo) + '" autocomplete="off" spellcheck="false"></div>' +
      '<div class="field"><label class="label" for="ghBranch">Branch</label>' +
      '<input class="input" id="ghBranch" data-gh-field="branch" value="' + escapeHtml(state.gh.branch) + '" autocomplete="off" spellcheck="false"></div>' +
      '<div class="field"><label class="label" for="ghPath">File path</label>' +
      '<input class="input" id="ghPath" data-gh-field="path" value="' + escapeHtml(state.gh.path) + '" autocomplete="off" spellcheck="false"></div>' +
      '</div>' +
      '<div class="field"><label class="label" for="ghToken">Personal access token</label>' +
      '<input class="input input-mono" id="ghToken" type="password" data-gh-field="token" value="' + escapeHtml(state.gh.token) + '" placeholder="github_pat_…" autocomplete="off" spellcheck="false">' +
      '<span class="hint">Saved on change. The app calls <span class="mono">api.github.com</span> directly from your browser.</span></div>' +

      '<div class="set-row"><div class="sr-main"><div class="sr-title">Auto-sync</div>' +
      '<div class="sr-sub">Commit within a few seconds of any registry or settings change.</div></div>' +
      '<label class="switch"><input type="checkbox" data-pref="autoSync"' + (state.prefs.autoSync ? ' checked' : '') + '>' +
      '<span class="track"></span></label></div>' +

      '<div class="btn-row" style="margin-top:14px">' +
      '<button type="button" class="btn outline" data-gh-act="test"' + (configured ? '' : ' disabled') + '>' + icon('wifi') + 'Test connection</button>' +
      '<button type="button" class="btn outline" data-gh-act="pull"' + (configured ? '' : ' disabled') + '>' + icon('download') + 'Pull</button>' +
      '<button type="button" class="btn primary grow" data-gh-act="push"' + (configured ? '' : ' disabled') + '>' + icon('upload') + 'Push db.json</button>' +
      '</div>' +

      '<div class="row-between" style="margin-top:12px;flex-wrap:wrap;gap:8px">' +
      '<span class="tiny dim">' + (target ? '<a href="' + escapeHtml(target) + '" target="_blank" rel="noopener" style="color:var(--cyan)">View db.json on GitHub ' + icon('external') + '</a>' : 'Set a token to enable sync') + '</span>' +
      (commit ? '<a class="tiny" style="color:var(--cyan)" href="' + escapeHtml(commit.url || '#') + '" target="_blank" rel="noopener">Last commit ' + escapeHtml((commit.sha || '').slice(0, 7)) + ' · ' + timeAgo(commit.at) + '</a>' : '') +
      '</div>' +

      '<details style="margin-top:14px"' + (showJson ? ' open' : '') + '><summary class="tiny muted" style="cursor:pointer">Preview the committed file</summary>' +
      '<pre class="db-preview" style="margin-top:9px">' + escapeHtml(JSON.stringify(publicDb(), null, 2)) + '</pre></details>' +
      '</div>' +

      /* data */
      '<div class="card"><div class="card-head"><div><div class="card-title">' + icon('database') + 'Data</div>' +
      '<div class="card-sub">Local storage holds ' + bytes(size) + '.</div></div></div>' +
      '<div class="btn-row"><button type="button" class="btn sm outline" data-data="export">' + icon('download') + 'Export workspace</button>' +
      '<button type="button" class="btn sm outline" data-data="import">' + icon('upload') + 'Import</button></div>' +
      '<p class="hint" style="margin-top:8px">Export includes chats, prefs and the registry — never keys or the GitHub token.</p>' +
      '<div class="hr"></div>' +
      '<div class="btn-row"><button type="button" class="btn sm ghost" data-data="clear-chats">Clear chats</button>' +
      '<button type="button" class="btn sm ghost" data-data="clear-results">Clear test results</button>' +
      '<button type="button" class="btn sm danger" data-data="reset">Factory reset</button></div>' +
      '<input type="file" id="importFile" accept=".json,application/json" hidden>' +
      '</div>' +

      /* about */
      '<div class="card"><div class="card-head"><div><div class="card-title">' + icon('sparkles') + 'About</div>' +
      '<div class="card-sub">AIFORGE · static, vanilla JS, no backend.</div></div></div>' +
      '<p class="hint">Version 1.0 · db schema <span class="mono">aiforge/db@1</span> · ' + stats.total + ' models · ' + stats.providers + ' providers.</p>' +
      '<p class="hint" style="margin-top:7px">Keys and chats never leave this browser. The only network calls are the providers you test, plus GitHub when you sync.</p>' +
      '<div class="btn-row" style="margin-top:11px">' +
      '<a class="btn xs ghost" href="' + escapeHtml(repoUrl(state.gh) || 'https://github.com/vahidarmy/aiforge') + '" target="_blank" rel="noopener">' + icon('github') + 'Repository</a>' +
      '<a class="btn xs ghost" href="#/lab">' + icon('flask') + 'Test lab</a></div>' +
      '</div>' +

      '</div>'
    );
  }

  function paint() {
    const y = window.scrollY;
    root.innerHTML = html();
    window.scrollTo(0, y);
  }

  root.innerHTML = html();

  root.addEventListener('input', (event) => {
    const range = event.target.closest('[data-range]');
    if (range) {
      const out = root.querySelector('#tempOut');
      if (out) out.textContent = Number(range.value).toFixed(1);
    }
  });

  root.addEventListener('change', async (event) => {
    const el = event.target;

    if (el.dataset.pref) {
      setPref(el.dataset.pref, el.checked);
      if (el.dataset.pref === 'autoSync' && el.checked && ghConfigured()) pushNow({ silent: true });
      return;
    }
    if (el.dataset.num) {
      const n = Math.max(16, Math.min(32000, Number(el.value) || 900));
      setPref(el.dataset.num, n);
      el.value = n;
      return;
    }
    if (el.dataset.select) {
      setPref(el.dataset.select, Number(el.value));
      return;
    }
    if (el.dataset.text) {
      setPref(el.dataset.text, el.value);
      toast('Saved', 'ok', 1200);
      return;
    }
    if (el.dataset.range) {
      setPref(el.dataset.range, Number(el.value));
      return;
    }
    if (el.dataset.ghField) {
      const patch = { [el.dataset.ghField]: el.value.trim() };
      if (el.dataset.ghField === 'token') patch.lastError = null;
      setGithub(patch);
      if (el.dataset.ghField === 'token') toast(el.value.trim() ? 'Token saved locally' : 'Token cleared', 'ok');
      return;
    }

    if (el.id === 'importFile' && el.files && el.files[0]) {
      try {
        const data = await readJSONFile(el.files[0]);
        importBundle(data);
        toast('Workspace imported', 'ok');
        setTimeout(() => location.reload(), 700);
      } catch (err) {
        toast(err.message || 'Import failed', 'err');
      }
    }
  });

  root.addEventListener('click', async (event) => {
    const themeBtn = event.target.closest('[data-theme-set]');
    if (themeBtn) {
      const theme = themeBtn.dataset.themeSet;
      setPref('theme', theme);
      applyTheme(theme);
      paint();
      return;
    }

    const effortBtn = event.target.closest('[data-effort]');
    if (effortBtn) {
      setPref('effort', effortBtn.dataset.effort);
      paint();
      return;
    }

    const ghBtn = event.target.closest('[data-gh-act]');
    if (ghBtn) {
      const action = ghBtn.dataset.ghAct;
      if (action === 'test') {
        setBusy(ghBtn, true, 'Testing');
        try {
          const info = await testRepo(state.gh);
          setGithub({ lastError: null });
          toast(
            'Connected to ' + info.repo.fullName + (info.file ? ' · db.json found' : ' · file will be created')
              + (info.repo.private ? ' · private' : ''),
            'ok',
            4600
          );
        } catch (err) {
          setGithub({ lastError: err.message || 'Connection failed' });
          toast(err.message || 'Connection failed', 'err', 5200);
        } finally {
          setBusy(ghBtn, false);
          paint();
        }
        return;
      }
      if (action === 'push') {
        setBusy(ghBtn, true, 'Pushing');
        const res = await pushNow({});
        setBusy(ghBtn, false);
        if (res) paint();
        return;
      }
      if (action === 'pull') {
        const ok = await confirmDialog({
          title: 'Pull db.json?',
          body: 'Remote model statuses and settings replace this device’s copy. Keys and chats are untouched.',
          confirmText: 'Pull'
        });
        if (ok) {
          setBusy(ghBtn, true, 'Pulling');
          await pullNow({});
          setBusy(ghBtn, false);
          paint();
        }
        return;
      }
    }

    const dataBtn = event.target.closest('[data-data]');
    if (dataBtn) {
      const action = dataBtn.dataset.data;
      if (action === 'export') {
        download('aiforge-workspace.json', JSON.stringify(exportBundle(), null, 2));
        toast('Workspace exported', 'ok');
        return;
      }
      if (action === 'import') {
        root.querySelector('#importFile').click();
        return;
      }
      if (action === 'clear-chats') {
        const ok = await confirmDialog({ title: 'Clear all chats?', body: 'Every conversation on this device is removed.', confirmText: 'Clear', danger: true });
        if (ok) {
          clearConvos();
          toast('Chats cleared', 'ok');
        }
        return;
      }
      if (action === 'clear-results') {
        clearResults();
        toast('Test results cleared', 'ok');
        return;
      }
      if (action === 'reset') {
        const ok = await confirmDialog({
          title: 'Factory reset?',
          body: 'This wipes keys, the GitHub token, chats, test history and local settings from this device. GitHub is not changed.',
          confirmText: 'Wipe this device',
          danger: true
        });
        if (ok) {
          resetAll();
          location.href = location.pathname;
        }
      }
    }
  });
}
