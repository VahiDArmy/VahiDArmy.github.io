/* =========================================================================
   app.js — bootstrap. Wires everything together.
   Uses a scrollable verse stream (one panel per day) instead of a single
   swap target. Chrome, dock, copy, telemetry, and popup are unchanged
   in spirit — they simply track the *active* panel of the stream.
   ========================================================================= */

import {
  SUPABASE_URL,
  SUPABASE_KEY,
  TIMING,
  DEBUG,
} from './config.js';

import {
  daySerial,
  padArabic,
  wait,
  debounce,
  prefersReducedMotion,
} from './utils.js';

import { el, on } from './dom.js';
import { store } from './store.js';
import { createSupabase } from './supabase.js';
import { loadContent } from './content.js';
import { verseForDay, resolveDailyOverride, dayProgress } from './daily.js';
import { createBackdrop } from './backdrop.js';
import { createVerseStream } from './verse-stream.js';
import { createPopup } from './popup.js';
import { createDock } from './dock.js';
import { createTelemetry } from './telemetry.js';

if (DEBUG) console.__debug = true;

/* ---- Elements ----------------------------------------------------------- */

const appEl = el('#app');
const stageEl = el('#stage');
const streamEl = el('#verse-stream');
const templateEl = el('#verse-template');
const dayIndexEl = el('#day-index');
const dayProgressEl = el('#day-progress');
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

/* ---- State -------------------------------------------------------------- */

let verses = [];
let baseSerial = daySerial(new Date());
let activePanel = null;

/* ---- Stream ------------------------------------------------------------- */

const stream = createVerseStream({
  stageEl,
  streamEl,
  templateEl,
  resolveByOffset: (offset) => verseForDay(verses, baseSerial + offset),
  onWordSelect: (word, node) => {
    popup.show({ tr: word.tr, tl: word.tl }, node);
  },
  onWordDeselect: () => {
    popup.hide();
  },
  onActiveChange: (offset, resolved, panel) => {
    activePanel = panel;
    updateDayChrome(baseSerial + offset);
    updateDockState();
    store.set(
      {
        daySerial: baseSerial + offset,
        verseIndex: resolved.index,
        verse: resolved.verse,
      },
      { silent: true }
    );
    telemetry.record(resolved.verse, baseSerial + offset);
  },
});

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
  if (dock) dock.setAtToday(stream.getCurrentOffset() === 0);
}

/* ---- Navigation --------------------------------------------------------- */

function navByDay(delta) {
  const target = stream.getCurrentOffset() + delta;
  stream.scrollToOffset(target);
  fireFlash();
}

function navToToday() {
  stream.scrollToOffset(0);
  fireFlash();
}

/* ---- Dock --------------------------------------------------------------- */

const dock = createDock(dockEl, {
  onPrev: () => navByDay(-1),
  onNext: () => navByDay(1),
  onToday: () => navToToday(),
});

/* ---- Copy Logic --------------------------------------------------------- */

function initCopy() {
  if (!copyBtn) return;

  on(copyBtn, 'click', async () => {
    const current = stream.getCurrentVerse();
    if (!current || !current.arabic) return;

    const textToCopy = current.arabic;

    try {
      await navigator.clipboard.writeText(textToCopy);
      indicateCopySuccess();
    } catch (err) {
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
        /* ignore */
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
      if (activePanel) activePanel.translation.close();
      return;
    }

    if (evt.key === 'ArrowRight') {
      evt.preventDefault();
      navByDay(-1);
      return;
    }

    if (evt.key === 'ArrowLeft') {
      evt.preventDefault();
      navByDay(1);
      return;
    }

    if (evt.key === 't' || evt.key === 'T') {
      if (activePanel) activePanel.translation.toggle();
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
      if (stream.getCurrentOffset() === 0) {
        window.location.reload();
      }
    }
  }, 30000);
}

/* ---- Popup hides on any scroll ----------------------------------------- */

on(stageEl, 'scroll', () => popup.hide(), { passive: true });

/* ---- Boot --------------------------------------------------------------- */

async function boot() {
  const started = performance.now();

  appEl.dataset.boot = 'loading';

  try {
    verses = await loadContent({ supabase });
  } catch {
    verses = [];
  }

  if (!verses.length) {
    appEl.dataset.boot = 'error';
    return;
  }

  store.set({
    totalVerses: verses.length,
    source: 'ready',
  });

  const today = verseForDay(verses, baseSerial);
  if (today) {
    updateDayChrome(baseSerial);
    updateDockState();
    store.set(
      {
        daySerial: baseSerial,
        verseIndex: today.index,
        verse: today.verse,
      },
      { silent: true }
    );
  }

  stream.init();

  const elapsed = performance.now() - started;
  if (elapsed < TIMING.BOOT_MIN) await wait(TIMING.BOOT_MIN - elapsed);

  appEl.dataset.boot = 'ready';

  await wait(120);

  if (today) telemetry.record(today.verse, baseSerial);

  // Late remote override for today's panel, if the daily table has one.
  resolveDailyOverride(supabase, verses, baseSerial).then((remote) => {
    if (!remote) return;
    const panel = stream.getPanel(0);
    if (!panel || remote.verse.id === panel.verse.id) return;
    panel.verse = remote.verse;
    panel.resolved = remote;
    try {
      panel.verseView.render(remote.verse, { animate: false });
      panel.translation.setText(remote.verse.translation || '');
    } catch {
      /* ignore */
    }
    store.set({ verseIndex: remote.index, verse: remote.verse }, { silent: true });
  });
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

boot();

if (DEBUG) {
  window.__istghfar = { store, supabase, verses: () => verses, stream };
}
