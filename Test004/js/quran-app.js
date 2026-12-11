/* =========================================================================
   quran-app.js — bootstrap for the Quran site.
   ========================================================================= */

import { SUPABASE_URL, SUPABASE_KEY, TIMING } from './quran-config.js';
import { QURAN_STORAGE } from './quran-config.js';
import { el, on } from './dom.js';
import {
  toArabicDigits, wait, debounce, prefersReducedMotion,
  readRaw, writeRaw,
} from './utils.js';
import { createSupabase } from './supabase.js';
import { loadSurahsIndex, loadSurah } from './quran-content.js';
import { loadLastRead, saveLastRead } from './last-read.js';
import { createBackdrop } from './backdrop.js';
import { createVerseView } from './verse.js';
import { createTranslationView } from './translation.js';
import { createQuranPopup } from './quran-popup.js';
import { createSettings } from './settings.js';
import { createSurahDrawer } from './surah-drawer.js';
import { getApiKey, getSelectedModel, translateAyah } from './ai-translate.js';
import {
  createTranslationCache, fetchAyahTranslations,
  upsertWordTranslation, updateTranslationStatus,
} from './word-translations.js';

/* ---- Elements ----------------------------------------------------------- */
const appEl            = el('#app');
const verseEl          = el('#verse');
const arabicEl         = el('#verse-arabic');
const refEl            = el('#verse-ref');
const ayahIndexEl      = el('#ayah-index');
const ayahProgressEl   = el('#ayah-progress');
const translationRoot  = el('#translation');
const translationToggle= el('#translation-toggle');
const translationText  = el('#translation-text');
const popupEl          = el('#popup');
const popupArrow       = el('#popup-arrow');
const popupTl          = el('#popup-tl');
const popupTr          = el('#popup-tr');
const popupActions     = el('#popup-actions');
const dockEl           = el('#dock');
const backdropCanvas   = el('#backdrop');
const flashEl          = el('#flash');
const haloEl           = el('#halo');
const copyBtn          = el('#copy-btn');
const surahOpenBtn     = el('#surah-open');
const settingsBtn      = el('#settings-btn');

const drawerEl         = el('#surah-drawer');
const drawerList       = el('#drawer-list');
const drawerClose      = el('#drawer-close');
const drawerBackdrop   = el('#drawer-backdrop');

const settingsModal    = el('#settings-modal');
const settingsKey      = el('#settings-key');
const settingsModel    = el('#settings-model');
const settingsSave     = el('#settings-save');
const settingsCancel   = el('#settings-cancel');
const settingsBackdrop = el('#settings-backdrop');

/* ---- Services ----------------------------------------------------------- */
const supabase    = createSupabase(SUPABASE_URL, SUPABASE_KEY, { timeout: 9000 });
const backdrop    = createBackdrop(backdropCanvas);
const translationsCache = createTranslationCache();

/* ---- State -------------------------------------------------------------- */
const state = {
  surahsIndex: [],
  surah: null,
  ayahIdx: 0,
  lastRead: { surah: 1, ayah: 1 },
  busy: false,
};

/* ---- Verse view --------------------------------------------------------- */
const verseView = createVerseView(
  { verseEl, arabicEl, refEl },
  {
    onWordSelect: (word, node, index) => {
      const ayah = state.surah?.ayahs?.[state.ayahIdx];
      if (!ayah) return;
      const cached = translationsCache.get(state.surah.number, ayah.v, index);
      openWordPopup({
        ar: word.ar,
        tr: cached?.tr || '',
        status: cached?.status || null,
        surah: state.surah.number,
        ayahNum: ayah.v,
        wordIndex: index,
        words: wordsOfAyah(ayah),
      }, node);
    },
    onWordDeselect: () => popup.hide(),
  },
);

const translationView = createTranslationView(translationRoot, translationToggle, translationText);

/* ---- Popup -------------------------------------------------------------- */
const popup = createQuranPopup(
  { popupEl, arrowEl: popupArrow, tlEl: popupTl, trEl: popupTr, actionsEl: popupActions },
  {
    onTranslateAyah: async (p) => {
      const apiKey = getApiKey();
      const model  = getSelectedModel() || (await defaultModel());
      if (!apiKey) {
        settings.open({ onSave: () => {} });
        throw new Error('Set your API key first');
      }
      if (!model) throw new Error('No model configured');

      const list = p.words;
      const results = await translateAyah({ words: list, apiKey, model });

      // Persist only words that are not already approved/edited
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
      if (!mine?.tr) throw new Error('Could not translate this word');
      return { tr: mine.tr, status: mine.status || 'ai' };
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
  },
);

function openWordPopup(payload, anchor) {
  popup.show(payload, anchor);
}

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
  {
    drawerEl,
    listEl: drawerList,
    closeBtn: drawerClose,
    backdropEl: drawerBackdrop,
  },
  { onSelect: (n) => goToSurah(n, 1) },
);

let defaultModelCache = null;
async function defaultModel() {
  if (defaultModelCache) return defaultModelCache;
  try {
    const { fetchAiModels } = await import('./word-translations.js');
    const models = await fetchAiModels(supabase);
    defaultModelCache = models.find((m) => m.is_default)?.model_id
      || models[0]?.model_id
      || '';
    return defaultModelCache;
  } catch {
    return '';
  }
}

/* ---- Navigation --------------------------------------------------------- */
function wordsOfAyah(ayah) {
  return String(ayah.ar || '').split(/\s+/).filter(Boolean);
}

function verseFor(surah, ayah, translationsFromCache) {
  const words = wordsOfAyah(ayah).map((ar, i) => {
    const t = translationsFromCache.get(surah.number, ayah.v, i);
    return { ar, tr: t?.tr || '', tl: '' };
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

async function goToSurah(surahNum, ayahNum) {
  if (state.busy) return;
  state.busy = true;
  try {
    const surah = await loadSurah(surahNum);
    const idx = Math.max(0, surah.ayahs.findIndex((a) => a.v === ayahNum));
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

    renderCurrent();
  } catch (e) {
    // Silent — could show a toast
  } finally {
    state.busy = false;
  }
}

async function goPrev() {
  if (!state.surah) return;
  const ayah = state.surah.ayahs[state.ayahIdx];
  if (ayah.v > 1) {
    await goToSurah(state.surah.number, ayah.v - 1);
    return;
  }
  if (state.surah.number > 1) {
    const prev = await loadSurah(state.surah.number - 1);
    await goToSurah(prev.number, prev.ayah_count);
  }
}

async function goNext() {
  if (!state.surah) return;
  const ayah = state.surah.ayahs[state.ayahIdx];
  if (ayah.v < state.surah.ayah_count) {
    await goToSurah(state.surah.number, ayah.v + 1);
    return;
  }
  if (state.surah.number < 114) {
    await goToSurah(state.surah.number + 1, 1);
  }
}

/* ---- Render ------------------------------------------------------------- */
function renderCurrent() {
  if (!state.surah) return;
  const ayah = state.surah.ayahs[state.ayahIdx];
  const verse = verseFor(state.surah, ayah, translationsCache);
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
}

function updateChrome(ayah) {
  if (ayahIndexEl) ayahIndexEl.textContent = toArabicDigits(ayah.v);
  if (ayahProgressEl) {
    const pct = state.surah.ayah_count ? Math.min(1, ayah.v / state.surah.ayah_count) : 0;
    ayahProgressEl.style.transform = `scaleX(${pct.toFixed(4)})`;
  }
}

/* ---- Copy --------------------------------------------------------------- */
function initCopy() {
  if (!copyBtn) return;
  on(copyBtn, 'click', async () => {
    const ayah = state.surah?.ayahs?.[state.ayahIdx];
    if (!ayah?.ar) return;
    try {
      await navigator.clipboard.writeText(ayah.ar);
      flashCopied(true);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = ayah.ar;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); flashCopied(true); } catch {}
      document.body.removeChild(ta);
    }
  });
}
function flashCopied(ok) {
  if (!ok || !copyBtn) return;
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
    if (action === 'prev') goPrev();
    if (action === 'next') goNext();
    if (action === 'surah') drawer.open();
  });

  // Swipe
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

/* ---- Keyboard ----------------------------------------------------------- */
function initKeyboard() {
  on(document, 'keydown', (evt) => {
    if (evt.target && evt.target.closest('.word')) return;
    if (evt.target && evt.target.matches('input, textarea, select')) return;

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

  try {
    state.surahsIndex = await loadSurahsIndex();
  } catch {
    state.surahsIndex = [];
  }

  if (!state.surahsIndex.length) {
    appEl.dataset.boot = 'error';
    return;
  }

  drawer.setIndex(state.surahsIndex);

  state.lastRead = loadLastRead();
  await goToSurah(state.lastRead.surah, state.lastRead.ayah);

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

surahOpenBtn?.addEventListener('click', () => drawer.open());
settingsBtn?.addEventListener('click', () => settings.open());

initHalo();
initDock();
initKeyboard();
initCopy();
boot();

// Fire flash on ayah change (subtle cue matching original)
const originalRender = renderCurrent;
window.__quranBoot = true;
