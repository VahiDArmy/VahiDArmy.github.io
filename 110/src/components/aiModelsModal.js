import {
  getToken,
  getOpenRouterModel,
  getFreeModelsDetailed,
  clearFreeModelsCache,
  getFailedModels,
  setFailedModels,
  getCustomModels,
  setCustomModels,
  loadModelsConfigFromGitHub,
  saveModelsConfigToGitHub
} from '../data/quran.js';

let modalEl = null;

const state = {
  models: [],
  activeModel: 'openrouter/free',
  disabled: new Set(),
  custom: [],
  search: '',
  loading: false,
  error: null,
  lastLoaded: null
};

function escapeHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function isAuto(id) {
  return id === 'openrouter/free' || id === 'openrouter/auto';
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

      <div class="q-ai-current">
        <span class="q-ai-current-label">مدل فعال:</span>
        <code data-current-model dir="ltr">—</code>
      </div>

      <div class="q-ai-warning" data-active-warning hidden>
        ⚠ مدل فعال غیرفعال است — هنگام تولید، از اولین مدل فعال موجود استفاده می‌شود
      </div>

      <div class="q-ai-toolbar">
        <button type="button" class="q-ai-refresh" data-refresh title="دریافت مجدد لیست از OpenRouter">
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

      <details class="q-ai-custom">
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
function renderCurrent() {
  const el = modalEl.querySelector('[data-current-model]');
  if (!el) return;
  el.textContent = state.activeModel === 'openrouter/free' ? 'auto' : state.activeModel;
}

function renderWarning() {
  const el = modalEl.querySelector('[data-active-warning]');
  if (!el) return;
  const show = !isAuto(state.activeModel) && state.disabled.has(state.activeModel);
  el.hidden = !show;
}

function renderMeta() {
  const el = modalEl.querySelector('[data-meta]');
  if (!el) return;
  if (state.loading) { el.textContent = 'در حال دریافت…'; return; }
  if (state.error) { el.textContent = ''; return; }
  const parts = [];
  if (state.models.length) parts.push(`${state.models.length} مدل رایگان`);
  if (state.disabled.size) parts.push(`${state.disabled.size} غیرفعال`);
  if (state.lastLoaded) parts.push(state.lastLoaded.toLocaleTimeString('fa-IR'));
  el.textContent = parts.join(' · ');
}

function renderClearDisabledBtn() {
  const btn = modalEl.querySelector('[data-clear-disabled]');
  if (!btn) return;
  btn.hidden = state.disabled.size === 0;
}

function renderList() {
  const listEl = modalEl.querySelector('[data-ai-list]');
  if (!listEl) return;

  if (state.loading) {
    listEl.innerHTML = `
      <div class="q-ai-empty q-ai-loading">
        <span class="q-ai-spinner" aria-hidden="true"></span>
        <span>در حال دریافت لیست مدل‌ها از OpenRouter…</span>
      </div>`;
    return;
  }

  if (state.error) {
    listEl.innerHTML = `
      <div class="q-ai-empty q-ai-error">
        <div class="q-ai-error-msg">${escapeHtml(state.error)}</div>
        <button type="button" class="tok-btn" data-retry>تلاش مجدد</button>
      </div>`;
    return;
  }

  const all = [];
  const seen = new Set();

  state.custom.forEach(id => {
    if (!id || seen.has(id)) return;
    seen.add(id);
    all.push({ id, name: id, isCustom: true });
  });

  state.models.forEach(m => {
    if (!m || !m.id || seen.has(m.id)) return;
    seen.add(m.id);
    all.push(m);
  });

  const q = state.search.trim().toLowerCase();
  const filtered = q ? all.filter(x => x.id.toLowerCase().includes(q)) : all;

  if (!filtered.length) {
    listEl.innerHTML = `<div class="q-ai-empty">${q ? 'مدلی یافت نشد' : 'هیچ مدلی موجود نیست'}</div>`;
    return;
  }

  listEl.innerHTML = filtered.map(x => {
    const isActive = x.id === state.activeModel;
    const isDisabled = state.disabled.has(x.id);
    const canToggle = !isAuto(x.id);

    const badges = [];
    if (isActive) badges.push('<span class="q-ai-item-badge is-active">فعال</span>');
    if (isDisabled) badges.push('<span class="q-ai-item-badge is-disabled">غیرفعال</span>');
    if (x.isCustom) badges.push('<span class="q-ai-item-badge is-custom">دلخواه</span>');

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
  const listEl = modalEl.querySelector('[data-custom-list]');
  if (!listEl) return;
  if (!state.custom.length) {
    listEl.innerHTML = '<div class="q-ai-empty" style="padding:6px 0;font-size:.68rem;">هیچ مدل دلخواهی اضافه نشده</div>';
    return;
  }
  listEl.innerHTML = state.custom.map(id => `
    <span class="q-ai-chip">
      <span class="q-ai-chip-name" dir="ltr">${escapeHtml(id)}</span>
      <button type="button" class="q-ai-chip-x" data-custom-remove="${escapeHtml(id)}" aria-label="حذف">×</button>
    </span>`).join('');
}

function renderAll() {
  renderCurrent();
  renderWarning();
  renderMeta();
  renderClearDisabledBtn();
  renderList();
  renderCustomList();

  const refreshBtn = modalEl.querySelector('[data-refresh]');
  const refreshLabel = modalEl.querySelector('[data-refresh-label]');
  if (refreshBtn) refreshBtn.disabled = state.loading;
  if (refreshLabel) refreshLabel.textContent = state.loading ? 'در حال دریافت…' : 'بروزرسانی';
}

/* ── Data loading ── */
function loadFromStorage() {
  state.activeModel = getOpenRouterModel() || 'openrouter/free';
  state.disabled = new Set(getFailedModels());
  state.custom = getCustomModels();
}

async function loadModels({ force = false } = {}) {
  state.loading = true;
  state.error = null;
  renderAll();

  try {
    if (force) clearFreeModelsCache();
    const list = await getFreeModelsDetailed();
    state.models = Array.isArray(list) ? list : [];
    state.lastLoaded = new Date();
  } catch (e) {
    state.models = [];
    state.error = (e && e.message) ? e.message : 'خطا در دریافت لیست مدل‌ها';
    state.lastLoaded = null;
  } finally {
    state.loading = false;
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

  state.models = [];
  state.loading = true;
  state.error = null;
  state.lastLoaded = null;
  state.search = '';
  const searchInput = modalEl.querySelector('[data-ai-search]');
  if (searchInput) searchInput.value = '';

  loadFromStorage();
  renderAll();

  await syncFromGitHubIfAvailable();
  loadFromStorage();

  await loadModels();
}

export function closeAiModelsModal() {
  if (modalEl) modalEl.classList.remove('on');
}

function selectModel(id) {
  state.activeModel = id;
  renderAll();
}

function toggleDisabled(id) {
  if (isAuto(id)) return;
  if (state.disabled.has(id)) state.disabled.delete(id);
  else state.disabled.add(id);
  renderAll();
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

    const rowEl = e.target.closest('[data-model-id]');
    if (rowEl) {
      const id = rowEl.dataset.modelId;
      if (e.target.closest('[data-toggle]')) { toggleDisabled(id); return; }
      if (e.target.closest('[data-select]')) { selectModel(id); return; }
    }

    if (e.target.closest('[data-refresh]') || e.target.closest('[data-retry]')) {
      await loadModels({ force: true });
      return;
    }

    if (e.target.closest('[data-clear-disabled]')) {
      state.disabled = new Set();
      renderAll();
      return;
    }

    if (e.target.closest('[data-custom-add]')) {
      const input = modalEl.querySelector('[data-custom-input]');
      const val = input ? input.value.trim() : '';
      if (!val) return;
      if (!state.custom.includes(val)) state.custom.push(val);
      if (input) input.value = '';
      renderAll();
      return;
    }

    const removeBtn = e.target.closest('[data-custom-remove]');
    if (removeBtn) {
      const id = removeBtn.dataset.customRemove;
      state.custom = state.custom.filter(x => x !== id);
      renderAll();
      return;
    }

    if (e.target.closest('[data-save]')) {
      const saveBtn = e.target.closest('[data-save]');
      const originalText = saveBtn.textContent;
      saveBtn.disabled = true;
      saveBtn.textContent = 'در حال ذخیره…';
      try {
        await saveModelsConfigToGitHub({
          model: state.activeModel,
          failed: Array.from(state.disabled),
          custom: state.custom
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
      state.search = search.value;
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
