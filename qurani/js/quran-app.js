/* =========================================================================
   quran-app.js — bootstrap for the Quran site.
   Last-read + AI word translations + approve/edit + DeepSeek URL round-trip.
   ========================================================================= */

import { SUPABASE_URL, SUPABASE_KEY, TIMING } from './quran-config.js';
import { el, on } from './dom.js';
import {
  toArabicDigits, wait, debounce, prefersReducedMotion,
} from './utils.js';
import { createSupabase } from './supabase.js';
import {
  loadSurahsIndex, loadSurah, getLastAttemptedPaths,
} from './quran-content.js';
import { loadLastRead, saveLastRead } from './last-read.js';
import { createBackdrop } from './backdrop.js';
import { createVerseView } from './verse.js';
import { createTranslationView } from './translation.js';
import { createQuranPopup } from './quran-popup.js';
import { createSettings } from './settings.js';
import { createSurahDrawer } from './surah-drawer.js';
import { getApiKey, getSelectedModel, translateAyah } from './ai-translate.js';
import {
  buildPrompt, buildDeepSeekUrl, parseUrlParams, parseIncomingParams,
  stripIncomingParams, copyToClipboard, getSiteBase,
} from './deepseek.js';
import {
  createTranslationCache, fetchAyahTranslations,
  upsertWordTranslation, updateTranslationStatus, fetchAiModels,
} from './word-translations.js';

/* ---- Elements ----------------------------------------------------------- */
const appEl                = el('#app');
const verseEl              = el('#verse');
const arabicEl             = el('#verse-arabic');
const refEl                = el('#verse-ref');
const ayahIndexEl          = el('#ayah-index');
const ayahProgressEl       = el('#ayah-progress');
const translationRoot      = el('#translation');
const translationToggle    = el('#translation-toggle');
const translationText      = el('#translation-text');
const popupEl              = el('#popup');
const popupArrow           = el('#popup-arrow');
const popupTl              = el('#popup-tl');
const popupTr              = el('#popup-tr');
const popupActions         = el('#popup-actions');
const dockEl               = el('#dock');
const backdropCanvas       = el('#backdrop');
const flashEl              = el('#flash');
const haloEl               = el('#halo');
const copyBtn              = el('#copy-btn');
const surahOpenBtn         = el('#surah-open');
const settingsBtn          = el('#settings-btn');

const drawerEl             = el('#surah-drawer');
const drawerList           = el('#drawer-list');
const drawerClose          = el('#drawer-close');
const drawerBackdrop       = el('#drawer-backdrop');

const settingsModal        = el('#settings-modal');
const settingsKey          = el('#settings-key');
const settingsModel        = el('#settings-model');
const settingsSave         = el('#settings-save');
const settingsCancel       = el('#settings-cancel');
const settingsBackdrop     = el('#settings-backdrop');

const deepseekModal        = el('#deepseek-modal');
const deepseekBackdrop     = el('#deepseek-backdrop');
const deepseekWord         = el('#deepseek-word');
const deepseekPromptEl     = el('#deepseek-prompt');
const deepseekOpenBtn      = el('#deepseek-open');
const deepseekUrlAnchor    = el('#deepseek-url-anchor');
const deepseekResultUrl    = el('#deepseek-result-url');
const deepseekApplyUrlBtn  = el('#deepseek-apply-url');
const deepseekCancelBtn    = el('#deepseek-cancel');

/* ---- Services ----------------------------------------------------------- */
const supabase          = createSupabase(SUPABASE_URL, SUPABASE_KEY, { timeout: 9000 });
const backdrop          = createBackdrop(backdropCanvas);
const translationsCache = createTranslationCache();

/* ---- State -------------------------------------------------------------- */
const state = {
  surahsIndex: [],
  surah: null,
  ayahIdx: 0,
  lastRead: { surah: 1, ayah: 1 },
  busy: false,
  deepseekPayload: null,
};

/* ---- Error + toast UI --------------------------------------------------- */
function showToast(msg, { timeout = 4000 } = {}) {
  let node = document.getElementById('quran-toast');
  if (!node) {
    node = document.createElement('div');
    node.id = 'quran-toast';
    node.className = 'toast';
    document.body.appendChild(node);
  }
  node.textContent = msg;
  node.hidden = false;
  node.classList.add('is-visible');
  clearTimeout(node._t);
  node._t = setTimeout(() => {
    node.classList.remove('is-visible');
    setTimeout(() => { node.hidden = true; }, 320);
  }, timeout);
}

function showBootError(message) {
  let node = document.getElementById('boot-error');
  if (!node) {
    node = document.createElement('div');
    node.id = 'boot-error';
    node.className = 'boot-error';
    document.body.appendChild(node);
  }
  node.innerHTML = '';
  const card = document.createElement('div');
  card.className = 'boot-error__card';

  const title = document.createElement('div');
  title.className = 'boot-error__title';
  title.textContent = 'Could not load';

  const msg = document.createElement('pre');
  msg.className = 'boot-error__msg';
  msg.textContent = message;

  const hint = document.createElement('div');
  hint.className = 'boot-error__hint';
  hint.textContent = 'Files should be at content/surahs_index.json and content/surahs/<n>.json';

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'boot-error__retry';
  btn.textContent = 'Retry';
  btn.addEventListener('click', () => {
    try {
      localStorage.removeItem('quran.ds.surah_index.v1');
      localStorage.removeItem('quran.ds.lastread.v1');
    } catch {}
    location.reload();
  });

  card.appendChild(title);
  card.appendChild(msg);
  card.appendChild(hint);
  card.appendChild(btn);
  node.appendChild(card);
  node.hidden = false;
}

function clearBootError() {
  const node = document.getElementById('boot-error');
  if (node) node.remove();
}

/* ---- Translation panel -------------------------------------------------- */
const translationView = createTranslationView(translationRoot, translationToggle, translationText);

/* ---- DeepSeek modal ----------------------------------------------------- */
function openDeepSeekModal(payload) {
  state.deepseekPayload = payload;
  const ayah = state.surah && state.surah.ayahs ? state.surah.ayahs[state.ayahIdx] : null;
  const ayahAr = ayah ? ayah.ar : '';
  const surahName = state.surah ? state.surah.name_ar : '';
  const surahNum = state.surah ? state.surah.number : 0;

  const prompt = buildPrompt({
    ar: payload.ar,
    ayahAr,
    surahName,
    surahNum,
    ayahNum: payload.ayahNum,
    wordIndex: payload.wordIndex,
  });
  const url = buildDeepSeekUrl(prompt);

  deepseekPromptEl.value = prompt;
  deepseekWord.textContent = payload.ar;
  if (deepseekResultUrl) deepseekResultUrl.value = '';

  if (deepseekUrlAnchor) {
    deepseekUrlAnchor.href = url;
    deepseekUrlAnchor.textContent = url;
  }

  popup.hide(true);
  deepseekModal.hidden = false;
  requestAnimationFrame(() => { deepseekModal.dataset.open = 'true'; });
}

function closeDeepSeekModal() {
  deepseekModal.dataset.open = 'false';
  setTimeout(() => {
    deepseekModal.hidden = true;
    state.deepseekPayload = null;
  }, 220);
}

/* ---- Word popup --------------------------------------------------------- */
const popup = createQuranPopup(
  { popupEl, arrowEl: popupArrow, tlEl: popupTl, trEl: popupTr, actionsEl: popupActions },
  {
    onTranslateAyah: async (p) => {
      const apiKey = getApiKey();
      const model  = getSelectedModel() || await defaultModel();
      if (!apiKey) { settings.open(); throw new Error('Set your API key first'); }
      if (!model) throw new Error('No model configured');

      const list = p.words;
      const results = await translateAyah({ words: list, apiKey, model });

      for (let i = 0; i < list.length; i++) {
        const tr = results[i];
        if (!tr) continue;
        const existing = translationsCache.get(p.surah, p.ayahNum, i);
        if (existing && (existing.status === 'approved' || existing.status === 'edited')) continue;
        const ok = await upsertWordTranslation(supabase, {
          surah: p.surah, ayah: p.ayahNum,
          wordIndex: i, wordAr: list[i], translation: tr, status: 'ai',
        });
        if (ok) translationsCache.set(p.surah, p.ayahNum, i, tr, 'ai');
      }

      const mine = translationsCache.get(p.surah, p.ayahNum, p.wordIndex);
      if (!mine || !mine.tr) throw new Error('Could not translate this word');
      return { tr: mine.tr, status: mine.status || 'ai' };
    },

    onRegenerate: async (p) => {
      const apiKey = getApiKey();
      const model  = getSelectedModel() || await defaultModel();
      if (!apiKey) { settings.open(); throw new Error('Set your API key first'); }
      if (!model) throw new Error('No model configured');

      const list = p.words;
      const results = await translateAyah({ words: list, apiKey, model, regenerateIndex: p.wordIndex });

      const newTr = results[p.wordIndex];
      if (!newTr) throw new Error('Could not regenerate this word');

      const ok = await upsertWordTranslation(supabase, {
        surah: p.surah, ayah: p.ayahNum,
        wordIndex: p.wordIndex, wordAr: list[p.wordIndex], translation: newTr, status: 'ai',
      });
      if (!ok) throw new Error('Failed to save regenerated translation');

      translationsCache.set(p.surah, p.ayahNum, p.wordIndex, newTr, 'ai');
      return { tr: newTr, status: 'ai' };
    },

    onApprove: async (p) => {
      const ok = await updateTranslationStatus(supabase, {
        surah: p.surah, ayah: p.ayahNum, wordIndex: p.wordIndex, status: 'approved',
      });
      if (!ok) throw new Error('Approve failed');
      translationsCache.set(p.surah, p.ayahNum, p.wordIndex, p.tr, 'approved');
      return { status: 'approved' };
    },

    onEdit: async (p, newTr) => {
      const ok = await updateTranslationStatus(supabase, {
        surah: p.surah, ayah: p.ayahNum, wordIndex: p.wordIndex,
        status: 'edited', translation: newTr,
      });
      if (!ok) throw new Error('Save failed');
      translationsCache.set(p.surah, p.ayahNum, p.wordIndex, newTr, 'edited');
      return { tr: newTr, status: 'edited' };
    },

    onDeepSeek: (p) => openDeepSeekModal(p),
  },
);

/* ---- Verse view --------------------------------------------------------- */
const verseView = createVerseView(
  { verseEl, arabicEl, refEl },
  {
    onWordSelect: (word, node, index) => {
      const ayah = state.surah && state.surah.ayahs ? state.surah.ayahs[state.ayahIdx] : null;
      if (!ayah) return;
      const cached = translationsCache.get(state.surah.number, ayah.v, index);
      popup.show({
        ar: word.ar,
        tr: cached ? cached.tr : '',
        status: cached ? cached.status : null,
        surah: state.surah.number,
        ayahNum: ayah.v,
        wordIndex: index,
        words: wordsOfAyah(ayah),
      }, node);
    },
    onWordDeselect: () => popup.hide(),
    markVoid: false,
  },
);

/* ---- Settings + Drawer -------------------------------------------------- */
const settings = createSettings(
  {
    modalEl: settingsModal,
    keyInput: settingsKey,
    modelSelect: settingsModel,
    saveBtn: settingsSave,
    cancelBtn: settingsCancel,
    closeBackdrop: settingsBackdrop,
  },
  { supabase },
);

const drawer = createSurahDrawer(
  { drawerEl, listEl: drawerList, closeBtn: drawerClose, backdropEl: drawerBackdrop },
  { onSelect: (n) => goToSurah(n, 1) },
);

let defaultModelCache = null;
async function defaultModel() {
  if (defaultModelCache) return defaultModelCache;
  try {
    const models = await fetchAiModels(supabase);
    const def = models.find((m) => m.is_default);
    defaultModelCache = (def && def.model_id) || (models[0] && models[0].model_id) || '';
    return defaultModelCache;
  } catch { return ''; }
}

/* ---- Helpers ------------------------------------------------------------ */
function wordsOfAyah(ayah) {
  return String(ayah.ar || '').split(/\s+/).filter(Boolean);
}

function verseFor(surah, ayah) {
  const words = wordsOfAyah(ayah).map((ar, i) => {
    const t = translationsCache.get(surah.number, ayah.v, i);
    return { ar, tr: t ? t.tr : '', tl: '' };
  });
  return {
    id: `${surah.number}:${ayah.v}`,
    surah: surah.number,
    ayah: ayah.v,
    surahName: surah.name_ar || '',
    arabic: ayah.ar,
    translation: ayah.fa || '',
    transliteration: '',
    words,
  };
}

/* ---- Apply a translation from parsed params ----------------------------- */
async function applyTranslationParams(params, { autoPopup = true, silent = false } = {}) {
  if (!params) return false;
  const { surah: surahNum, ayah: ayahNum, wordIndex, translation } = params;

  let surah;
  try {
    surah = await loadSurah(surahNum);
  } catch (e) {
    if (!silent) showToast(`سوره ${toArabicDigits(surahNum)} در دسترس نیست`);
    return false;
  }

  const idx = surah.ayahs.findIndex((a) => a.v === ayahNum);
  if (idx < 0) {
    if (!silent) showToast('آیه یافت نشد');
    return false;
  }

  const list = wordsOfAyah(surah.ayahs[idx]);
  if (wordIndex < 0 || wordIndex >= list.length) {
    if (!silent) showToast('ایندکس کلمه نامعتبر است');
    return false;
  }

  // Update state
  state.surah = surah;
  state.ayahIdx = idx;
  state.lastRead = { surah: surahNum, ayah: ayahNum };
  saveLastRead(state.lastRead);
  drawer.setCurrent(surahNum);

  // Load any existing cached translations for this ayah
  try {
    const rows = await fetchAyahTranslations(supabase, surahNum, ayahNum);
    for (const r of rows) {
      translationsCache.set(surahNum, ayahNum, r.word_index, r.translation, r.status || 'ai');
    }
  } catch {}

  // Save the incoming translation as approved
  const ok = await upsertWordTranslation(supabase, {
    surah: surahNum,
    ayah: ayahNum,
    wordIndex,
    wordAr: list[wordIndex],
    translation,
    status: 'approved',
  });

  if (ok) {
    translationsCache.set(surahNum, ayahNum, wordIndex, translation, 'approved');
  }

  clearBootError();
  renderCurrent();

  if (ok && autoPopup) {
    const words = verseView.getWords();
    if (words && typeof words.activate === 'function') {
      // let the DOM settle, then activate word + open popup
      setTimeout(() => words.activate(wordIndex), 120);
    }
  }

  if (!silent) {
    showToast(ok ? `ترجمه ذخیره شد: ${translation}` : 'خطا در ذخیره');
  }
  return true;
}

/* ---- Navigation (strict) ------------------------------------------------ */
async function goToSurahStrict(surahNum, ayahNum) {
  if (state.busy) throw new Error('busy');
  state.busy = true;
  try {
    const surah = await loadSurah(surahNum);
    let idx = surah.ayahs.findIndex((a) => a.v === ayahNum);
    if (idx < 0) idx = 0;
    state.surah = surah;
    state.ayahIdx = idx;
    state.lastRead = { surah: surahNum, ayah: surah.ayahs[idx].v };
    saveLastRead(state.lastRead);
    drawer.setCurrent(surahNum);

    const ayah = surah.ayahs[idx];
    const rows = await fetchAyahTranslations(supabase, surahNum, ayah.v);
    for (const r of rows) {
      translationsCache.set(surahNum, ayah.v, r.word_index, r.translation, r.status || 'ai');
    }

    clearBootError();
    renderCurrent();
  } finally {
    state.busy = false;
  }
}

async function goToSurah(surahNum, ayahNum) {
  try {
    await goToSurahStrict(surahNum, ayahNum);
  } catch (e) {
    console.warn(`goToSurah(${surahNum}:${ayahNum}) failed:`, e && e.message);
    if (state.surah) showToast(`سوره ${toArabicDigits(surahNum)} در دسترس نیست`);
  }
}

async function goPrev() {
  if (!state.surah) return;
  const ayah = state.surah.ayahs[state.ayahIdx];
  if (ayah.v > 1) { await goToSurah(state.surah.number, ayah.v - 1); return; }
  if (state.surah.number > 1) {
    const prevNum = state.surah.number - 1;
    try {
      const prev = await loadSurah(prevNum);
      await goToSurah(prev.number, prev.ayah_count);
    } catch { showToast(`سوره ${toArabicDigits(prevNum)} در دسترس نیست`); }
  }
}

async function goNext() {
  if (!state.surah) return;
  const ayah = state.surah.ayahs[state.ayahIdx];
  if (ayah.v < state.surah.ayah_count) { await goToSurah(state.surah.number, ayah.v + 1); return; }
  if (state.surah.number < 114) { await goToSurah(state.surah.number + 1, 1); }
}

/* ---- Render ------------------------------------------------------------- */
function renderCurrent() {
  if (!state.surah) return;
  const ayah = state.surah.ayahs[state.ayahIdx];
  const verse = verseFor(state.surah, ayah);
  const wc = verse.words.length;

  verseEl.dataset.length = wc < 15 ? 'short'
    : wc < 30 ? 'medium'
    : wc < 60 ? 'long'
    : 'very-long';

  translationView.setText(verse.translation || '');
  translationView.close(true);
  popup.hide(true);
  verseView.render(verse, { animate: false });
  updateChrome(ayah);
  fireFlash();
}

function updateChrome(ayah) {
  if (ayahIndexEl) ayahIndexEl.textContent = toArabicDigits(ayah.v);
  if (ayahProgressEl) {
    const pct = state.surah.ayah_count ? Math.min(1, ayah.v / state.surah.ayah_count) : 0;
    ayahProgressEl.style.transform = `scaleX(${pct.toFixed(4)})`;
  }
}

function fireFlash() {
  if (!flashEl || prefersReducedMotion()) return;
  flashEl.classList.remove('is-firing');
  void flashEl.offsetWidth;
  flashEl.classList.add('is-firing');
}

/* ---- Copy --------------------------------------------------------------- */
function initCopy() {
  if (!copyBtn) return;
  on(copyBtn, 'click', async () => {
    const ayah = state.surah && state.surah.ayahs ? state.surah.ayahs[state.ayahIdx] : null;
    if (!ayah || !ayah.ar) return;
    try {
      await navigator.clipboard.writeText(ayah.ar);
      flashCopied();
    } catch {
      const ta = document.createElement('textarea');
      ta.value = ayah.ar;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); flashCopied(); } catch {}
      document.body.removeChild(ta);
    }
  });
}

function flashCopied() {
  if (!copyBtn) return;
  const a = copyBtn.querySelector('.icon-copy');
  const b = copyBtn.querySelector('.icon-check');
  if (!a || !b) return;
  a.style.display = 'none';
  b.style.display = 'block';
  copyBtn.classList.add('copied');
  setTimeout(() => {
    a.style.display = 'block';
    b.style.display = 'none';
    copyBtn.classList.remove('copied');
  }, 2000);
}

/* ---- Halo --------------------------------------------------------------- */
function initHalo() {
  if (!haloEl) return;
  let tx = 50, ty = 40, cx = 50, cy = 40, active = false;
  const move = (evt) => {
    tx = (evt.clientX / window.innerWidth) * 100;
    ty = (evt.clientY / window.innerHeight) * 100;
    if (!active) { active = true; loop(); }
  };
  const loop = () => {
    cx += (tx - cx) * TIMING.POINTER_EASE;
    cy += (ty - cy) * TIMING.POINTER_EASE;
    haloEl.style.setProperty('--halo-x', `${cx.toFixed(2)}%`);
    haloEl.style.setProperty('--halo-y', `${cy.toFixed(2)}%`);
    if (Math.abs(tx - cx) > 0.05 || Math.abs(ty - cy) > 0.05) requestAnimationFrame(loop);
    else active = false;
  };
  on(window, 'pointermove', move, { passive: true });
}

/* ---- Dock --------------------------------------------------------------- */
function initDock() {
  if (!dockEl) return;
  dockEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.dock__btn');
    if (!btn) return;
    const action = btn.dataset.action;
    if (action === 'prev')  goPrev();
    if (action === 'next')  goNext();
    if (action === 'surah') drawer.open();
  });

  let sx = 0, sy = 0, tracking = false;
  on(document, 'touchstart', (evt) => {
    if (!evt.touches || evt.touches.length !== 1) return;
    if (evt.target.closest('.word') || evt.target.closest('.dock')) return;
    sx = evt.touches[0].clientX;
    sy = evt.touches[0].clientY;
    tracking = true;
  }, { passive: true });
  on(document, 'touchend', (evt) => {
    if (!tracking) return;
    tracking = false;
    const t = evt.changedTouches && evt.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - sx;
    const dy = t.clientY - sy;
    if (Math.abs(dx) < 56) return;
    if (Math.abs(dy) > Math.abs(dx) * 0.7) return;
    if (dx > 0) goPrev();
    else goNext();
  }, { passive: true });
}

/* ---- DeepSeek wiring ---------------------------------------------------- */
function initDeepSeek() {
  // Open DeepSeek with prompt
  if (deepseekOpenBtn) {
    deepseekOpenBtn.addEventListener('click', async () => {
      const prompt = deepseekPromptEl.value || '';
      const url = buildDeepSeekUrl(prompt);
      window.open(url, '_blank', 'noopener');
      await copyToClipboard(prompt);
      showToast('DeepSeek باز شد — پرامپت هم کپی شد');
    });
  }

  // Clickable URL anchor: clicking copies the prompt as backup
  if (deepseekUrlAnchor) {
    deepseekUrlAnchor.addEventListener('click', () => {
      copyToClipboard(deepseekPromptEl.value || '');
    });
  }

  // Paste URL field → apply
  if (deepseekApplyUrlBtn) {
    deepseekApplyUrlBtn.addEventListener('click', async () => {
      const raw = (deepseekResultUrl.value || '').trim();
      if (!raw) { showToast('URL را پیست کنید'); return; }
      const params = parseUrlParams(raw);
      if (!params) { showToast('URL معتبر نیست'); return; }

      const original = deepseekApplyUrlBtn.textContent;
      deepseekApplyUrlBtn.disabled = true;
      deepseekApplyUrlBtn.textContent = '...';
      try {
        const ok = await applyTranslationParams(params, { autoPopup: true });
        if (ok) {
          closeDeepSeekModal();
        } else {
          showToast('اعمال ناموفق');
        }
      } finally {
        deepseekApplyUrlBtn.disabled = false;
        deepseekApplyUrlBtn.textContent = original;
      }
    });
  }

  if (deepseekCancelBtn) deepseekCancelBtn.addEventListener('click', closeDeepSeekModal);
  if (deepseekBackdrop) deepseekBackdrop.addEventListener('click', closeDeepSeekModal);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && deepseekModal && deepseekModal.dataset.open === 'true') {
      closeDeepSeekModal();
    }
  });
}

/* ---- Keyboard ----------------------------------------------------------- */
function initKeyboard() {
  on(document, 'keydown', (evt) => {
    if (evt.target && evt.target.closest('.word')) return;
    if (evt.target && evt.target.matches('input, textarea, select')) return;
    if (deepseekModal && deepseekModal.dataset.open === 'true') return;

    if (evt.key === 'Escape') { popup.hide(); translationView.close(); return; }
    if (evt.key === 'ArrowRight') { evt.preventDefault(); goPrev(); return; }
    if (evt.key === 'ArrowLeft')  { evt.preventDefault(); goNext(); return; }
    if (evt.key === 't' || evt.key === 'T') translationView.toggle();
    if (evt.key === 's' || evt.key === 'S') drawer.open();
  });
}

/* ---- Resize ------------------------------------------------------------- */
const handleResize = debounce(() => popup.reposition(), TIMING.RESIZE_DEBOUNCE);

/* ---- Boot --------------------------------------------------------------- */
async function boot() {
  const started = performance.now();
  appEl.dataset.boot = 'loading';

  // 1. Load index
  try {
    state.surahsIndex = await loadSurahsIndex();
  } catch (e) {
    console.error('[quran] index load failed', e);
    showBootError(
      `Could not load the surah index.\n\n${e.message}\n\n` +
      `Attempted paths:\n${getLastAttemptedPaths().join('\n')}`
    );
    appEl.dataset.boot = 'error';
    return;
  }

  if (!state.surahsIndex.length) {
    showBootError('Surah index is empty.');
    appEl.dataset.boot = 'error';
    return;
  }

  drawer.setIndex(state.surahsIndex);

  // 2. If URL has translation params → apply them
  const incoming = parseIncomingParams();
  let loaded = false;

  if (incoming) {
    const ok = await applyTranslationParams(incoming, { autoPopup: true, silent: true });
    stripIncomingParams();
    if (ok) loaded = true;
  }

  // 3. Otherwise, normal last-read boot
  if (!loaded) {
    state.lastRead = loadLastRead();
    const tried = new Set();
    const attempts = [];
    const push = (s, a) => {
      const k = `${s}:${a}`;
      if (tried.has(k)) return;
      tried.add(k);
      attempts.push([s, a]);
    };

    push(state.lastRead.surah, state.lastRead.ayah);
    push(1, 1);
    for (const s of state.surahsIndex) push(s.number, 1);

    let lastErr = null;
    for (const [s, a] of attempts) {
      try {
        await goToSurahStrict(s, a);
        loaded = true;
        break;
      } catch (e) {
        lastErr = e;
        console.warn(`[quran] surah ${s}:${a} failed:`, e && e.message);
      }
    }

    if (!loaded) {
      showBootError(
        `No surah file could be loaded.\n\n` +
        `Last error:\n${lastErr ? lastErr.message : 'unknown'}\n\n` +
        `Attempted paths (last 20):\n${getLastAttemptedPaths().slice(-20).join('\n')}`
      );
      appEl.dataset.boot = 'error';
      return;
    }
  }

  const elapsed = performance.now() - started;
  if (elapsed < TIMING.BOOT_MIN) await wait(TIMING.BOOT_MIN - elapsed);

  appEl.dataset.boot = 'ready';
  await wait(120);

  if (arabicEl) {
    arabicEl.dataset.state = 'in';
    setTimeout(() => { if (arabicEl) arabicEl.dataset.state = ''; }, 1100);
  }
}

/* ---- Wiring ------------------------------------------------------------- */
on(window, 'resize', handleResize, { passive: true });
on(window, 'orientationchange', handleResize, { passive: true });
on(document, 'visibilitychange', () => {
  if (document.hidden) backdrop.stop();
  else backdrop.start();
});

if (surahOpenBtn) surahOpenBtn.addEventListener('click', () => drawer.open());
if (settingsBtn)  settingsBtn.addEventListener('click',  () => settings.open());

initHalo();
initDock();
initKeyboard();
initCopy();
initDeepSeek();
boot();
