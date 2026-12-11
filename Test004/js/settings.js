/* =========================================================================
   settings.js — API key + model settings modal.
   ========================================================================= */

import { QURAN_STORAGE } from './quran-config.js';
import { readRaw, writeRaw } from './utils.js';
import { fetchAiModels } from './word-translations.js';

export function createSettings({ modalEl, keyInput, modelSelect, saveBtn, cancelBtn, closeBackdrop }, { supabase }) {
  if (!modalEl) return { open() {}, close() {} };

  let modelsCache = null;
  let onSaveCb = null;

  async function ensureModels() {
    if (modelsCache && modelsCache.length) return modelsCache;
    const models = await fetchAiModels(supabase);
    modelsCache = models;
    return models;
  }

  function populateModels(models) {
    modelSelect.innerHTML = '';
    if (!models.length) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = 'No models available';
      modelSelect.appendChild(opt);
      return;
    }
    const current = readRaw(QURAN_STORAGE.MODEL) || '';
    let fallback = '';
    for (const m of models) {
      const opt = document.createElement('option');
      opt.value = m.model_id;
      opt.textContent = m.label || m.model_id;
      modelSelect.appendChild(opt);
      if (!fallback && m.is_default) fallback = m.model_id;
    }
    modelSelect.value = models.find((m) => m.model_id === current)?.model_id || fallback || models[0].model_id;
  }

  async function open({ onSave } = {}) {
    onSaveCb = onSave || null;
    modalEl.hidden = false;
    keyInput.value = readRaw(QURAN_STORAGE.API_KEY) || '';
    modelSelect.innerHTML = '<option>Loading…</option>';
    requestAnimationFrame(() => modalEl.dataset.open = 'true');
    const models = await ensureModels();
    populateModels(models);
    setTimeout(() => keyInput.focus(), 80);
  }

  function close() {
    modalEl.dataset.open = 'false';
    setTimeout(() => { modalEl.hidden = true; }, 220);
  }

  function save() {
    const key = keyInput.value.trim();
    const model = modelSelect.value || '';
    if (key) writeRaw(QURAN_STORAGE.API_KEY, key);
    if (model) writeRaw(QURAN_STORAGE.MODEL, model);
    close();
    if (typeof onSaveCb === 'function') onSaveCb({ hasKey: !!key, model });
  }

  saveBtn?.addEventListener('click', save);
  cancelBtn?.addEventListener('click', close);
  closeBackdrop?.addEventListener('click', close);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modalEl.dataset.open === 'true') close();
  });

  return { open, close };
}
