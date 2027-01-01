import {
  getToken,
  getOpenRouterModel,
  getFreeModelsDetailed,
  clearFreeModelsCache,
  getFailedModels,
  getCustomModels,
  getGeminiModel,
  getGeminiModelsDetailed,
  clearGeminiModelsCache,
  getGeminiFailedModels,
  getAIProvider,
  loadModelsConfigFromGitHub,
  saveModelsConfigToGitHub
} from '../data/quran.js';

let modalEl = null;

const state = {
  provider: 'openrouter',
  tab: 'openrouter',
  or: {
    models: [],
    activeModel: 'openrouter/free',
    disabled: new Set(),
    custom: [],
    search: '',
    loading: false,
    error: null,
    lastLoaded: null,
    loadedOnce: false
  },
  gm: {
    models: [],
    activeModel: '',
    disabled: new Set(),
    search: '',
    loading: false,
    error: null,
    lastLoaded: null,
    loadedOnce: false
  }
};

function escapeHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function isAuto(id) {
  return id === 'openrouter/free' || id === 'openrouter/auto';
}

function tabState() {
  return state.tab === 'gemini' ? state.gm : state.or;
}

function displayOpenRouter(m) {
  if (!m) return '—';
  if (m === 'openrouter/free') return 'auto';
  return m;
}

/* ── Build ── */
function buildModal() {
  const backdrop = document.createElement('div');
  backdrop.className = 'q-modal-backdrop q-ai-models-backdrop';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute('aria-label', 'مدیریت مدل‌های هوش مصنوعی');

  backdrop.innerHTML = `
    <div class="q-modal q-ai-models-modal">
      <div class="q-modal-head">
        <div class="q-modal-title">مدیریت مدل‌های هوش مصنوعی</div>
        <button type="button" class="q-modal-close" data-close aria-label="بستن">×</button>
      </div>

      <div class="q-ai-tabs" role="tablist" aria-label="سرویس‌دهنده هوش مصنوعی">
        <button type="button" class="q-ai-tab" data-tab="openrouter" role="tab">
          OpenRouter <span class="q-ai-tab-badge" data-tab-badge="openrouter" hidden>فعال</span>
        </button>
        <button type="button" class="q-ai-tab" data-tab="gemini" role="tab">
          Google Gemini <span class="q-ai-tab-badge" data-tab-badge="gemini" hidden>فعال</span>
        </button>
      </div>

      <div class="q-ai-current">
        <span class="q-ai-current-label">مدل فعال:</span>
        <code data-current-model dir="ltr">—</code>
      </div>

      <div class="q-ai-warning" data-active-warning hidden>
        ⚠ مدل فعال غیرفعال است — هنگام تولید، از اولین مدل فعال موجود استفاده می‌شود
      </div>

      <div class="q-ai-toolbar">
        <button type="button" class="q-ai-refresh" data-refresh title="دریافت مجدد لیست مدل‌ها">
          <span class="q-ai-refresh-icon" aria-hidden="true">↻</span>
          <span data-refresh-label>بروزرسانی</span>
        </button>
        <span class="q-ai-meta" data-meta></span>
        <button type="button" class="q-ai-clear-disabled tok-btn" data-clear-disabled hidden>فعال‌سازی همه</button>
      </div>

      <div class="q-ai-search">
        <input type="text" data-ai-search placeholder="جستجو در مدل‌ها…" dir="ltr" autocomplete="off" />
      </div>

      <div class="q-ai-list-wrap">
        <div class="q-ai-list" data-ai-list></div>
      </div>

      <details class="q-ai-custom" data-custom-wrap>
        <summary>مدل‌های دلخواه (اختیاری)</summary>
        <div class="q-ai-custom-row">
          <input type="text" placeholder="org/model-id" data-custom-input dir="ltr" autocomplete="off" />
          <button type="button" class="tok-btn" data-custom-add>افزودن</button>
        </div>
        <div class="q-ai-custom-list" data-custom-list></div>
      </details>

      <div class="q-modal-actions">
        <button type="button" class="tok-btn" data-cancel>انصراف</button>
        <button type="button" class="q-btn-primary" data-save>ذخیره</button>
      </div>
    </div>`;

  document.body.appendChild(backdrop);
  return backdrop;
}

/* ── Renderers ── */
function renderTabs() {
  modalEl.querySelectorAll('[data-tab]').forEach(btn => {
    btn.classList.toggle('on', btn.dataset.tab === state.tab);
  });
  modalEl.querySelectorAll('[data-tab-badge]').forEach(b => {
    b.hidden = b.dataset.tabBadge !== state.provider;
  });
}

function renderCurrent() {
  const el = modalEl.querySelector('[data-current-model]');
  if (!el) return;
  if (state.provider === 'gemini') {
    el.textContent = `Gemini · ${state.gm.activeModel || '—'}`;
  } else {
    el.textContent = `OpenRouter · ${displayOpenRouter(state.or.activeModel)}`;
  }
}

function renderWarning() {
  const el = modalEl.querySelector('[data-active-warning]');
  if (!el) return;
  const s = tabState();
  const active = state.tab === 'gemini' ? state.gm.activeModel : state.or.activeModel;
  const auto = state.tab === 'openrouter' && isAuto(active);
  el.hidden = !(!auto && active && s.disabled.has(active));
}

function renderMeta() {
  const el = modalEl.querySelector('[data-meta]');
  if (!el) return;
  const s = tabState();
  if (s.loading) { el.textContent = 'در حال دریافت…'; return; }
  if (s.error) { el.textContent = ''; return; }
  const parts = [];
  if (s.models.length) parts.push(`${s.models.length} ${state.tab === 'gemini' ? 'مدل Gemini' : 'مدل رایگان'}`);
  if (s.disabled.size) parts.push(`${s.disabled.size} غیرفعال`);
  if (s.lastLoaded) parts.push(s.lastLoaded.toLocaleTimeString('fa-IR'));
  el.textContent = parts.join(' · ');
}

function renderClearDisabledBtn() {
  const btn = modalEl.querySelector('[data-clear-disabled]');
  if (!btn) return;
  btn.hidden = tabState().disabled.size === 0;
}

function renderList() {
  const listEl = modalEl.querySelector('[data-ai-list]');
  if (!listEl) return;
  const s = tabState();

  if (s.loading) {
    listEl.innerHTML = `
      <div class="q-ai-empty q-ai-loading">
        <span class="q-ai-spinner" aria-hidden="true"></span>
        <span>در حال دریافت لیست مدل‌ها…</span>
      </div>`;
    return;
  }

  if (s.error) {
    listEl.innerHTML = `
      <div class="q-ai-empty q-ai-error">
        <div class="q-ai-error-msg">${escapeHtml(s.error)}</div>
        <button type="button" class="tok-btn" data-retry>تلاش مجدد</button>
      </div>`;
    return;
  }

  const all = [];
  const seen = new Set();

  if (state.tab === 'openrouter') {
    state.or.custom.forEach(id => {
      if (!id || seen.has(id)) return;
      seen.add(id);
      all.push({ id, name: id, isCustom: true });
    });
    state.or.models.forEach(m => {
      if (!m || !m.id || seen.has(m.id)) return;
      seen.add(m.id);
      all.push(m);
    });
  } else {
    const active = state.gm.activeModel;
    if (active && !seen.has(active)) {
      seen.add(active);
      all.push({ id: active, name: active });
    }
    state.gm.models.forEach(m => {
      if (!m || !m.id || seen.has(m.id)) return;
      seen.add(m.id);
      all.push(m);
    });
  }

  const q = s.search.trim().toLowerCase();
  const filtered = q ? all.filter(x => x.id.toLowerCase().includes(q)) : all;

  if (!filtered.length) {
    listEl.innerHTML = `<div class="q-ai-empty">${q ? 'مدلی یافت نشد' : 'هیچ مدلی موجود نیست'}</div>`;
    return;
  }

  listEl.innerHTML = filtered.map(x => {
    const isActive = state.tab === 'gemini'
      ? x.id === state.gm.activeModel
      : x.id === state.or.activeModel;
    const isDisabled = s.disabled.has(x.id);
    const canToggle = state.tab === 'gemini' ? true : !isAuto(x.id);
    const isCustom = state.tab === 'openrouter' && x.isCustom;

    const badges = [];
    if (isActive) badges.push('<span class="q-ai-item-badge is-active">فعال</span>');
    if (isDisabled) badges.push('<span class="q-ai-item-badge is-disabled">غیرفعال</span>');
    if (isCustom) badges.push('<span class="q-ai-item-badge is-custom">دلخواه</span>');

    const toggleHtml = canToggle ? `
      <button type="button" class="q-ai-item-toggle${isDisabled ? ' is-off' : ''}"
              data-toggle
              aria-pressed="${isDisabled}"
              title="${isDisabled ? 'فعال‌سازی' : 'غیرفعال‌سازی'}">
        ${isDisabled ? '⊘' : '✓'}
      </button>` : '';

    return `
      <div class="q-ai-item${isActive ? ' is-selected' : ''}${isDisabled ? ' is-failed' : ''}"
           data-model-id="${escapeHtml(x.id)}">
        <button type="button" class="q-ai-item-main" data-select title="انتخاب به‌عنوان مدل فعال">
          <span class="q-ai-item-star" aria-hidden="true">·</span>
          <span class="q-ai-item-name" dir="ltr">${escapeHtml(x.id)}</span>
          <span class="q-ai-item-badges">${badges.join('')}</span>
        </button>
        ${toggleHtml}
      </div>`;
  }).join('');
}

function renderCustomList() {
  const wrap = modalEl.querySelector('[data-custom-wrap]');
  const listEl = modalEl.querySelector('[data-custom-list]');
  if (wrap) wrap.hidden = state.tab !== 'openrouter';
  if (!listEl) return;
  if (!state.or.custom.length) {
    listEl.innerHTML = '<div class="q-ai-empty" style="padding:6px 0;font-size:.68rem;">هیچ مدل دلخواهی اضافه نشده</div>';
    return;
  }
  listEl.innerHTML = state.or.custom.map(id => `
    <span class="q-ai-chip">
      <span class="q-ai-chip-name" dir="ltr">${escapeHtml(id)}</span>
      <button type="button" class="q-ai-chip-x" data-custom-remove="${escapeHtml(id)}" aria-label="حذف">×</button>
    </span>`).join('');
}

function renderAll() {
  renderTabs();
  renderCurrent();
  renderWarning();
  renderMeta();
  renderClearDisabledBtn();
  renderList();
  renderCustomList();

  const refreshBtn = modalEl.querySelector('[data-refresh]');
  const refreshLabel = modalEl.querySelector('[data-refresh-label]');
  const s = tabState();
  if (refreshBtn) refreshBtn.disabled = s.loading;
  if (refreshLabel) refreshLabel.textContent = s.loading ? 'در حال دریافت…' : 'بروزرسانی';
}

/* ── Data loading ── */
function loadFromStorage() {
  state.or.activeModel = getOpenRouterModel() || 'openrouter/free';
  state.or.disabled = new Set(getFailedModels());
  state.or.custom = getCustomModels();
  state.gm.activeModel = getGeminiModel() || '';
  state.gm.disabled = new Set(getGeminiFailedModels());
}

async function loadOpenRouterModels({ force = false } = {}) {
  const s = state.or;
  s.loading = true;
  s.error = null;
  renderAll();
  try {
    if (force) clearFreeModelsCache();
    const list = await getFreeModelsDetailed();
    s.models = Array.isArray(list) ? list : [];
    s.lastLoaded = new Date();
  } catch (e) {
    s.models = [];
    s.error = (e && e.message) ? e.message : 'خطا در دریافت لیست مدل‌ها';
    s.lastLoaded = null;
  } finally {
    s.loading = false;
    s.loadedOnce = true;
    renderAll();
  }
}

async function loadGeminiModels({ force = false } = {}) {
  const s = state.gm;
  s.loading = true;
  s.error = null;
  renderAll();
  try {
    if (force) clearGeminiModelsCache();
    const list = await getGeminiModelsDetailed({ force });
    s.models = Array.isArray(list) ? list : [];
    s.lastLoaded = new Date();
  } catch (e) {
    s.models = [];
    s.error = (e && e.message) ? e.message : 'خطا در دریافت لیست مدل‌های Gemini';
    s.lastLoaded = null;
  } finally {
    s.loading = false;
    s.loadedOnce = true;
    renderAll();
  }
}

async function syncFromGitHubIfAvailable() {
  if (!getToken()) return;
  try {
    await loadModelsConfigFromGitHub();
  } catch {}
}

/* ── Public API ── */
export async function openAiModelsModal() {
  if (!modalEl) modalEl = buildModal();
  modalEl.classList.add('on');

  const provider = getAIProvider();
  state.provider = provider;
  state.tab = provider;

  state.or.search = '';
  state.gm.search = '';
  const searchInput = modalEl.querySelector('[data-ai-search]');
  if (searchInput) searchInput.value = '';

  loadFromStorage();
  renderAll();

  await syncFromGitHubIfAvailable();
  state.provider = getAIProvider();
  state.tab = state.provider;
  loadFromStorage();
  renderAll();

  if (state.tab === 'gemini') {
    await loadGeminiModels();
  } else {
    await loadOpenRouterModels();
  }
}

export function closeAiModelsModal() {
  if (modalEl) modalEl.classList.remove('on');
}

function selectModel(id) {
  if (state.tab === 'gemini') {
    state.gm.activeModel = id;
    state.provider = 'gemini';
  } else {
    state.or.activeModel = id;
    state.provider = 'openrouter';
  }
  renderAll();
}

function toggleDisabled(id) {
  const s = tabState();
  if (state.tab === 'openrouter' && isAuto(id)) return;
  if (s.disabled.has(id)) s.disabled.delete(id);
  else s.disabled.add(id);
  renderAll();
}

async function loadCurrentTab({ force = false } = {}) {
  if (state.tab === 'gemini') await loadGeminiModels({ force });
  else await loadOpenRouterModels({ force });
}

/* ── Wiring ── */
export function initAiModelsModal() {
  if (!modalEl) modalEl = buildModal();

  modalEl.addEventListener('click', async (e) => {
    if (e.target === modalEl) { closeAiModelsModal(); return; }

    if (e.target.closest('[data-close]') || e.target.closest('[data-cancel]')) {
      closeAiModelsModal();
      return;
    }

    /* Tabs */
    const tabBtn = e.target.closest('[data-tab]');
    if (tabBtn) {
      const next = tabBtn.dataset.tab;
      if (next !== state.tab) {
        state.tab = next;
        const searchInput = modalEl.querySelector('[data-ai-search]');
        if (searchInput) searchInput.value = tabState().search;
        renderAll();
        const s = tabState();
        if (!s.loadedOnce && !s.loading) {
          loadCurrentTab({ force: false });
        }
      }
      return;
    }

    /* Row interactions */
    const rowEl = e.target.closest('[data-model-id]');
    if (rowEl) {
      const id = rowEl.dataset.modelId;
      if (e.target.closest('[data-toggle]')) { toggleDisabled(id); return; }
      if (e.target.closest('[data-select]')) { selectModel(id); return; }
    }

    /* Refresh / retry */
    if (e.target.closest('[data-refresh]') || e.target.closest('[data-retry]')) {
      await loadCurrentTab({ force: true });
      return;
    }

    /* Clear all disabled in current tab */
    if (e.target.closest('[data-clear-disabled]')) {
      tabState().disabled = new Set();
      renderAll();
      return;
    }

    /* Custom models (OpenRouter only) */
    if (state.tab === 'openrouter' && e.target.closest('[data-custom-add]')) {
      const input = modalEl.querySelector('[data-custom-input]');
      const val = input ? input.value.trim() : '';
      if (!val) return;
      if (!state.or.custom.includes(val)) state.or.custom.push(val);
      if (input) input.value = '';
      renderAll();
      return;
    }

    const removeBtn = e.target.closest('[data-custom-remove]');
    if (removeBtn && state.tab === 'openrouter') {
      const id = removeBtn.dataset.customRemove;
      state.or.custom = state.or.custom.filter(x => x !== id);
      renderAll();
      return;
    }

    /* Save */
    if (e.target.closest('[data-save]')) {
      const saveBtn = e.target.closest('[data-save]');
      const originalText = saveBtn.textContent;
      saveBtn.disabled = true;
      saveBtn.textContent = 'در حال ذخیره…';
      try {
        await saveModelsConfigToGitHub({
          model: state.or.activeModel,
          failed: Array.from(state.or.disabled),
          custom: state.or.custom,
          geminiModel: state.gm.activeModel || getGeminiModel(),
          geminiFailed: Array.from(state.gm.disabled),
          provider: state.provider
        });
        window.dispatchEvent(new CustomEvent('quran:settings-changed'));
        closeAiModelsModal();
      } catch (err) {
        console.error(err);
      } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = originalText;
      }
      return;
    }
  });

  modalEl.addEventListener('input', (e) => {
    const search = e.target.closest('[data-ai-search]');
    if (search) {
      tabState().search = search.value;
      renderList();
    }
  });

  modalEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.closest('[data-custom-input]')) {
      e.preventDefault();
      const addBtn = modalEl.querySelector('[data-custom-add]');
      if (addBtn) addBtn.click();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modalEl && modalEl.classList.contains('on')) {
      closeAiModelsModal();
    }
  });
}
