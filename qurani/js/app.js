/* =========================================================================
   app.js — bootstrap. Wires everything together.
   Adds shared-link mode: ?ar=...&fa=... renders one section directly,
   bypassing the daily rotation, with the rest of the app untouched.
   ========================================================================= */

import {
  SUPABASE_URL,
  SUPABASE_KEY,
  TIMING,
  CACHE_KEYS,
  DEBUG,
} from './config.js';

import {
  daySerial,
  padArabic,
  wait,
  debounce,
  prefersReducedMotion,
  toArabicDigits,
  clamp,
  readJSON,
  writeJSON,
} from './utils.js';

import { el, on } from './dom.js';
import { store } from './store.js';
import { createSupabase } from './supabase.js';
import { loadContent } from './content.js';
import { decodeShareFromLocation } from './share.js';
import { verseForDay, resolveDailyOverride, dayProgress } from './daily.js';
import { createBackdrop } from './backdrop.js';
import { createVerseView } from './verse.js';
import { createPopup } from './popup.js';
import { createTranslationView } from './translation.js';
import { createDock } from './dock.js';
import { createTelemetry } from './telemetry.js';

if (DEBUG) console.__debug = true;

/* ---- Elements ----------------------------------------------------------- */

const appEl = el('#app');
const verseEl = el('#verse');
const arabicEl = el('#verse-arabic');
const refEl = el('#verse-ref');
const dayIndexEl = el('#day-index');
const dayProgressEl = el('#day-progress');
const translationRoot = el('#translation');
const translationToggle = el('#translation-toggle');
const translationText = el('#translation-text');
const popupEl = el('#popup');
const popupArrow = el('#popup-arrow');
const popupTl = el('#popup-tl');
const popupTr = el('#popup-tr');
const dockEl = el('#dock');
const backdropCanvas = el('#backdrop');
const flashEl = el('#flash');
const haloEl = el('#halo');
const copyBtn = el('#copy-btn');

/* ---- Services ----------------------------------------------------------- */

const supabase = createSupabase(SUPABASE_URL, SUPABASE_KEY, { timeout: 9000 });
const popup = createPopup(popupEl, popupArrow, popupTl, popupTr);
const telemetry = createTelemetry(supabase);
const backdrop = createBackdrop(backdropCanvas);

const translation = createTranslationView(translationRoot, translationToggle, translationText);

const verseView = createVerseView(
  { verseEl, arabicEl, refEl },
  {
    onWordSelect: (word, node) => {
      popup.show({ tr: word.tr, tl: word.tl }, node);
    },
    onWordDeselect: () => {
      popup.hide();
    },
  }
);

/* ---- State -------------------------------------------------------------- */

let verses = [];
let baseSerial = daySerial(new Date());
let offset = 0;
let busy = false;
let sharedMode = false;

/* ---- UI sync ------------------------------------------------------------ */

function updateDayChrome(serial) {
  if (dayIndexEl) {
    const local = new Date(serial * 86400000);
    const n = local.getDate();
    dayIndexEl.textContent = padArabic(n, 2);
  }
  if (dayProgressEl) {
    dayProgressEl.style.transform = `scaleX(${dayProgress(serial).toFixed(4)})`;
  }
}

function updateDockState() {
  if (dock) dock.setAtToday(offset === 0);
}

/* ---- Rendering ---------------------------------------------------------- */

async function showDay(serial, { animate = true, override = null } = {}) {
  if (!verses.length) return;

  let resolved = override;
  if (!resolved) {
    resolved = verseForDay(verses, serial);
    if (!sharedMode) {
      const remote = await resolveDailyOverride(supabase, verses, serial);
      if (remote) resolved = remote;
    }
  }

  if (!resolved) return;

  store.set({
    daySerial: serial,
    verseIndex: resolved.index,
    totalVerses: verses.length,
    verse: resolved.verse,
  });

  translation.setText(resolved.verse.translation || '');
  translation.close(true);
  popup.hide(true);

  await verseView.swap(resolved.verse, { animate });

  updateDayChrome(serial);
  updateDockState();

  if (!sharedMode) telemetry.record(resolved.verse, serial);
}

async function goToOffset(nextOffset, { animate = true } = {}) {
  if (busy) return;
  busy = true;

  try {
    const clampedOffset = clamp(nextOffset, -3650, 3650);
    offset = clampedOffset;
    const serial = baseSerial + offset;
    await showDay(serial, { animate });
  } finally {
    busy = false;
  }
}

/* ---- Dock --------------------------------------------------------------- */

const dock = createDock(dockEl, {
  onPrev: () => goToOffset(offset - 1),
  onNext: () => goToOffset(offset + 1),
  onToday: () => goToOffset(0),
});

/* ---- Copy Logic --------------------------------------------------------- */

function initCopy() {
  if (!copyBtn) return;

  on(copyBtn, 'click', async () => {
    const current = verseView.getCurrent();
    if (!current || !current.arabic) return;

    const textToCopy = current.arabic;

    try {
      await navigator.clipboard.writeText(textToCopy);
      indicateCopySuccess();
    } catch (err) {
      // Fallback for non-secure contexts or older browsers
      const ta = document.createElement('textarea');
      ta.value = textToCopy;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        indicateCopySuccess();
      } catch (e) {
        // Ignore
      }
      document.body.removeChild(ta);
    }
  });
}

function indicateCopySuccess() {
  const iconCopy = copyBtn.querySelector('.icon-copy');
  const iconCheck = copyBtn.querySelector('.icon-check');
  if (!iconCopy || !iconCheck) return;

  iconCopy.style.display = 'none';
  iconCheck.style.display = 'block';
  copyBtn.classList.add('copied');

  setTimeout(() => {
    iconCopy.style.display = 'block';
    iconCheck.style.display = 'none';
    copyBtn.classList.remove('copied');
  }, 2000);
}

/* ---- Flash -------------------------------------------------------------- */

function fireFlash() {
  if (!flashEl || prefersReducedMotion()) return;
  flashEl.classList.remove('is-firing');
  void flashEl.offsetWidth;
  flashEl.classList.add('is-firing');
}

/* ---- Halo --------------------------------------------------------------- */

function initHalo() {
  if (!haloEl) return;
  let tx = 50;
  let ty = 40;
  let cx = 50;
  let cy = 40;
  let active = false;

  const move = (evt) => {
    tx = (evt.clientX / window.innerWidth) * 100;
    ty = (evt.clientY / window.innerHeight) * 100;
    if (!active) {
      active = true;
      loop();
    }
  };

  const loop = () => {
    cx += (tx - cx) * TIMING.POINTER_EASE;
    cy += (ty - cy) * TIMING.POINTER_EASE;
    haloEl.style.setProperty('--halo-x', `${cx.toFixed(2)}%`);
    haloEl.style.setProperty('--halo-y', `${cy.toFixed(2)}%`);
    if (Math.abs(tx - cx) > 0.05 || Math.abs(ty - cy) > 0.05) {
      requestAnimationFrame(loop);
    } else {
      active = false;
    }
  };

  on(window, 'pointermove', move, { passive: true });
}

/* ---- Resize ------------------------------------------------------------- */

const handleResize = debounce(() => {
  popup.reposition();
}, TIMING.RESIZE_DEBOUNCE);

/* ---- Keyboard ----------------------------------------------------------- */

function initKeyboard() {
  on(document, 'keydown', (evt) => {
    if (evt.target && evt.target.closest('.word')) return;

    if (evt.key === 'Escape') {
      popup.hide();
      translation.close();
      return;
    }

    if (evt.key === 'ArrowRight') {
      evt.preventDefault();
      goToOffset(offset - 1);
      return;
    }

    if (evt.key === 'ArrowLeft') {
      evt.preventDefault();
      goToOffset(offset + 1);
      return;
    }

    if (evt.key === 't' || evt.key === 'T') {
      translation.toggle();
    }
  });
}

/* ---- Day rollover ------------------------------------------------------- */

function initRollover() {
  let lastSerial = baseSerial;
  setInterval(() => {
    const now = daySerial(new Date());
    if (now !== lastSerial) {
      lastSerial = now;
      baseSerial = now;
      if (offset === 0) {
        goToOffset(0, { animate: true });
      }
    }
  }, 30000);
}

/* ---- Boot --------------------------------------------------------------- */

async function boot() {
  const started = performance.now();

  appEl.dataset.boot = 'loading';

  const shared = decodeShareFromLocation();

  if (shared) {
    sharedMode = true;
    verses = [shared];
  } else {
    try {
      verses = await loadContent({ supabase });
    } catch {
      verses = [];
    }
  }

  if (!verses.length) {
    appEl.dataset.boot = 'error';
    verseView.setState('empty');
    return;
  }

  store.set({
    totalVerses: verses.length,
    source: shared ? 'shared' : 'ready',
  });

  const serial = baseSerial + offset;

  // Render immediately, without animation, then fade the shell in.
  const resolved = verseForDay(verses, serial);
  if (resolved) {
    translation.setText(resolved.verse.translation || '');
    verseView.render(resolved.verse, { animate: false });
    updateDayChrome(serial);
    updateDockState();
  }

  const elapsed = performance.now() - started;
  if (elapsed < TIMING.BOOT_MIN) await wait(TIMING.BOOT_MIN - elapsed);

  appEl.dataset.boot = 'ready';

  await wait(120);

  if (resolved) {
    arabicEl.dataset.state = 'in';
    window.setTimeout(() => {
      if (arabicEl) arabicEl.dataset.state = '';
    }, 1100);
    if (!sharedMode) telemetry.record(resolved.verse, serial);
  }

  // Late remote resolution (in case the daily table has an override).
  if (!sharedMode) {
    resolveDailyOverride(supabase, verses, serial).then((remote) => {
      if (remote && resolved && remote.verse.id !== resolved.verse.id) {
        translation.setText(remote.verse.translation || '');
        translation.close(true);
        verseView.swap(remote.verse, { animate: true });
        store.set({ verseIndex: remote.index, verse: remote.verse });
      }
    });
  }
}

/* ---- Wiring ------------------------------------------------------------- */

on(window, 'resize', handleResize, { passive: true });
on(window, 'orientationchange', handleResize, { passive: true });

on(document, 'visibilitychange', () => {
  if (document.hidden) backdrop.stop();
  else backdrop.start();
});

initHalo();
initKeyboard();
initRollover();
initCopy();

store.subscribe((state, changed) => {
  if (changed && changed.keys && changed.keys.includes('verse')) {
    const v = state.verse;
    if (v) fireFlash();
  }
});

boot();

// Expose nothing globally except in debug mode.
if (DEBUG) {
  window.__istghfar = { store, supabase, verses: () => verses };
}
