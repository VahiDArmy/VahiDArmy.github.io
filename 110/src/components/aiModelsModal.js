import {
  getOpenRouterModel,
  setOpenRouterModel,
  getFreeModelsForSelect,
  RECOMMENDED_FREE_MODELS,
  getFailedModels,
  setFailedModels,
  getCustomModels,
  setCustomModels,
  loadModelsConfigFromGitHub,
  saveModelsConfigToGitHub
} from '../data/quran.js';

let modalEl = null;

const state = {
  freeModels: [],
  selectedModel: 'openrouter/free',
  failed: new Set(),
  custom: [],
  search: '',
  loading: false
};

function escapeHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function displayModel(m) {
  if (!m) return '—';
  if (m === 'openrouter/free') return 'auto';
  return m;
}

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

      <div class="q-ai-search">
        <input type="text" data-ai-search placeholder="جستجو در مدل‌ها…" dir="ltr" autocomplete="off" />
      </div>

      <div class="q-ai-list-wrap">
        <div class="q-ai-list" data-ai-list></div>
      </div>

      <div class="q-ai-custom">
        <label>مدل دلخواه (اگر در لیست نیست)</label>
        <div class="q-ai-custom-row">
          <input type="text" placeholder="org/model-id" data-custom-input dir="ltr" autocomplete="off" />
          <button type="button" class="tok-btn" data-custom-add>افزودن</button>
        </div>
        <div class="q-ai-custom-list" data-custom-list></div>
      </div>

      <div class="q-ai-failed">
        <div class="q-ai-failed-head">
          <span>مدل‌های ناموفق (<span data-failed-count>0</span>)</span>
          <button type="button" class="tok-btn" data-clear-failed>پاک کردن</button>
        </div>
        <div class="q-ai-failed-list" data-failed-list></div>
      </div>

      <div class="q-modal-actions">
        <button type="button" class="tok-btn" data-cancel>انصراف</button>
        <button type="button" class="q-btn-primary" data-save>ذخیره</button>
      </div>
    </div>`;

  document.body.appendChild(backdrop);
  return backdrop;
}

function renderList() {
  const listEl = modalEl.querySelector('[data-ai-list]');
  if (!listEl) return;

  if (state.loading) {
    listEl.innerHTML = '<div class="q-ai-empty">در حال بارگذاری مدل‌ها…</div>';
    return;
  }

  const all = [];
  const seen = new Set();

  /* Custom models first (user-added) */
  state.custom.forEach(id => {
    if (!id || seen.has(id)) return;
    seen.add(id);
    all.push({ id, isCustom: true });
  });

  /* Free models from OpenRouter */
  state.freeModels.forEach(m => {
    if (!m || !m.id || seen.has(m.id)) return;
    seen.add(m.id);
    all.push({ id: m.id, isCustom: false });
  });

  const q = state.search.trim().toLowerCase();
  const filtered = q
    ? all.filter(x => x.id.toLowerCase().includes(q))
    : all;

  if (!filtered.length) {
    listEl.innerHTML = '<div class="q-ai-empty">' + (q ? 'مدلی یافت نشد' : 'هیچ مدلی موجود نیست') + '</div>';
    return;
  }

  listEl.innerHTML = filtered.map(x => {
    const isSelected = x.id === state.selectedModel;
    const isFailed = state.failed.has(x.id);
    const isRecommended = RECOMMENDED_FREE_MODELS.includes(x.id);
    const badgeHtml = [];
    if (isFailed) badgeHtml.push('<span class="q-ai-item-badge">ناموفق</span>');
    if (x.isCustom) badgeHtml.push('<span class="q-ai-item-badge is-custom">دلخواه</span>');
    return `
      <button type="button" class="q-ai-item${isSelected ? ' is-selected' : ''}${isFailed ? ' is-failed' : ''}" data-ai-item="${escapeHtml(x.id)}">
        <span class="q-ai-item-star">${isRecommended ? '★' : '·'}</span>
        <span class="q-ai-item-name" dir="ltr">${escapeHtml(x.id)}</span>
        ${badgeHtml.join('')}
      </button>`;
  }).join('');
}

function renderCustomList() {
  const listEl = modalEl.querySelector('[data-custom-list]');
  if (!listEl) return;
  if (!state.custom.length) {
    listEl.innerHTML = '';
    return;
  }
  listEl.innerHTML = state.custom.map(id => `
    <span class="q-ai-chip">
      <span class="q-ai-chip-name" dir="ltr">${escapeHtml(id)}</span>
      <button type="button" class="q-ai-chip-x" data-custom-remove="${escapeHtml(id)}" aria-label="حذف">×</button>
    </span>`).join('');
}

function renderFailedList() {
  const listEl = modalEl.querySelector('[data-failed-list]');
  const countEl = modalEl.querySelector('[data-failed-count]');
  const clearBtn = modalEl.querySelector('[data-clear-failed]');
  if (!listEl || !countEl) return;
  const arr = Array.from(state.failed);
  countEl.textContent = String(arr.length);
  if (clearBtn) clearBtn.disabled = arr.length === 0;
  if (!arr.length) {
    listEl.innerHTML = '';
    return;
  }
  listEl.innerHTML = arr.map(id => `
    <span class="q-ai-failed-chip" dir="ltr">${escapeHtml(id)}</span>`).join('');
}

function renderCurrent() {
  const el = modalEl.querySelector('[data-current-model]');
  if (!el) return;
  el.textContent = displayModel(state.selectedModel);
}

function renderAll() {
  renderCurrent();
  renderList();
  renderCustomList();
  renderFailedList();
}

function populateFromState() {
  state.selectedModel = getOpenRouterModel() || 'openrouter/free';
  state.failed = new Set(getFailedModels());
  state.custom = getCustomModels();
  state.search = '';
  const searchInput = modalEl.querySelector('[data-ai-search]');
  if (searchInput) searchInput.value = '';
  renderAll();
}

export async function openAiModelsModal() {
  if (!modalEl) modalEl = buildModal();
  modalEl.classList.add('on');

  state.loading = true;
  state.freeModels = [];
  state.selectedModel = getOpenRouterModel() || 'openrouter/free';
  state.failed = new Set(getFailedModels());
  state.custom = getCustomModels();
  state.search = '';
  const searchInput = modalEl.querySelector('[data-ai-search]');
  if (searchInput) searchInput.value = '';
  renderAll();

  /* Load GitHub config and free models in parallel */
  const [freeModels] = await Promise.all([
    getFreeModelsForSelect().catch(() => []),
    loadModelsConfigFromGitHub().catch(() => null)
  ]);

  state.freeModels = freeModels || [];
  state.selectedModel = getOpenRouterModel() || 'openrouter/free';
  state.failed = new Set(getFailedModels());
  state.custom = getCustomModels();
  state.loading = false;
  renderAll();
}

export function closeAiModelsModal() {
  if (modalEl) modalEl.classList.remove('on');
}

export function initAiModelsModal() {
  if (!modalEl) modalEl = buildModal();

  modalEl.addEventListener('click', async (e) => {
    if (e.target === modalEl) {
      closeAiModelsModal();
      return;
    }

    if (e.target.closest('[data-close]') || e.target.closest('[data-cancel]')) {
      closeAiModelsModal();
      return;
    }

    const itemEl = e.target.closest('[data-ai-item]');
    if (itemEl) {
      state.selectedModel = itemEl.dataset.aiItem;
      renderAll();
      return;
    }

    const addBtn = e.target.closest('[data-custom-add]');
    if (addBtn) {
      const input = modalEl.querySelector('[data-custom-input]');
      const val = input ? input.value.trim() : '';
      if (!val) return;
      if (!state.custom.includes(val)) {
        state.custom.push(val);
      }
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

    if (e.target.closest('[data-clear-failed]')) {
      state.failed = new Set();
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
          model: state.selectedModel,
          failed: Array.from(state.failed),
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
      return;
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
