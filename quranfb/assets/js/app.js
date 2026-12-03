/**
 * app.js — bootstrap: sidebar, top bar, routing, keyboard.
 */
import { store } from './store.js';
import { getIndex } from './content.js';
import { initReader, renderSurah, jumpAyah } from './reader.js';
import { startRouter } from './router.js';
import { mountPendingIndicator } from './review.js';
import { openSettings } from './settings.js';
import { openAdmin } from './admin.js';
import { openBookmarks } from './bookmarks.js';
import { el, icon, faNum, toast, on, emit, debounce } from './utils.js';

const $ = (id) => document.getElementById(id);

let indexRows = [];

/* ------------------------------------------------------------------ */
/* Sidebar                                                             */
/* ------------------------------------------------------------------ */

async function buildSidebar() {
  const list = $('surah-list');
  try {
    indexRows = await getIndex();
  } catch (err) {
    console.error(err);
    list.replaceChildren(el('div', { class: 'empty' }, el('p', { text: 'فهرست سوره‌ها بارگذاری نشد.' })));
    return;
  }

  $('surah-count').textContent = faNum(indexRows.length);
  renderSurahList(indexRows);

  const filter = $('surah-filter');
  filter.addEventListener('input', debounce(() => {
    const query = normalise(filter.value);
    if (!query) return renderSurahList(indexRows);
    const filtered = indexRows.filter((row) =>
      normalise(row.fa).includes(query) ||
      normalise(row.ar).includes(query) ||
      normalise(row.en).includes(query) ||
      String(row.n) === query ||
      faNum(row.n) === query);
    renderSurahList(filtered);
  }, 120));

  filter.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      const first = list.querySelector('.surah-item');
      if (first) {
        window.location.hash = `#/s/${first.dataset.surah}`;
        filter.blur();
      }
    }
  });
}

function normalise(text) {
  return String(text || '')
    .replace(/[ىي]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .trim()
    .toLowerCase();
}

function renderSurahList(rows) {
  const list = $('surah-list');
  if (!rows.length) {
    list.replaceChildren(el('div', { class: 'empty' }, el('p', { text: 'سوره‌ای با این نام پیدا نشد.' })));
    return;
  }
  list.replaceChildren(...rows.map((row) => el('button', {
    class: 'surah-item',
    type: 'button',
    dataset: { surah: String(row.n) },
    'aria-label': `سورهٔ ${row.fa}`,
    on: {
      click: () => {
        window.location.hash = `#/s/${row.n}`;
        closeDrawer();
      },
    },
  },
  el('span', { class: 'surah-item__no', text: faNum(row.n) }),
  el('span', { class: 'surah-item__body' },
    el('span', { class: 'surah-item__name', text: row.fa }),
    el('span', { class: 'surah-item__meta' }, el('i', { text: row.rev }), el('i', { text: row.en })),
  ),
  el('span', { class: 'surah-item__count', text: faNum(row.count) }),
  )));

  const current = Number((window.location.hash.match(/^#\/s\/(\d+)/) || [])[1]);
  if (current) highlightSidebar(current);
}

function highlightSidebar(n) {
  const list = $('surah-list');
  for (const item of list.querySelectorAll('.surah-item')) {
    const isActive = Number(item.dataset.surah) === Number(n);
    item.classList.toggle('is-active', isActive);
    if (isActive) item.setAttribute('aria-current', 'true');
    else item.removeAttribute('aria-current');
  }
  const active = list.querySelector('.surah-item.is-active');
  if (active) active.scrollIntoView({ block: 'nearest' });
}

/* ------------------------------------------------------------------ */
/* Drawer                                                              */
/* ------------------------------------------------------------------ */

const drawerQuery = window.matchMedia('(max-width: 960px)');

function openDrawer() {
  if (!drawerQuery.matches) return;
  $('sidebar').classList.add('is-open');
  $('scrim').hidden = false;
  $('btn-menu').setAttribute('aria-expanded', 'true');
}

function closeDrawer() {
  $('sidebar').classList.remove('is-open');
  $('scrim').hidden = true;
  $('btn-menu').setAttribute('aria-expanded', 'false');
}

function toggleDrawer() {
  if ($('sidebar').classList.contains('is-open')) closeDrawer();
  else openDrawer();
}

drawerQuery.addEventListener('change', (event) => {
  if (!event.matches) closeDrawer();
});

/* ------------------------------------------------------------------ */
/* Routing                                                             */
/* ------------------------------------------------------------------ */

function handleRoute(route) {
  if (route.name !== 'surah') return;
  highlightSidebar(route.surah);
  renderSurah(route.surah, { ayah: route.ayah });
  const meta = indexRows.find((row) => Number(row.n) === Number(route.surah));
  document.title = `${meta?.fa || 'سوره'} — قرآن کریم`;
  closeDrawer();
}

/* ------------------------------------------------------------------ */
/* Top bar                                                             */
/* ------------------------------------------------------------------ */

function syncTranslationChip() {
  const chip = $('btn-translation');
  const on2 = Boolean(store.get('showTranslation'));
  chip.setAttribute('aria-pressed', on2 ? 'true' : 'false');
  chip.title = on2 ? 'پنهان‌کردن ترجمه (T)' : 'نمایش ترجمه (T)';
}

function wireTopbar() {
  $('btn-translation').addEventListener('click', () => {
    store.set({ showTranslation: !store.get('showTranslation') });
    syncTranslationChip();
  });
  syncTranslationChip();

  $('btn-bookmarks').addEventListener('click', () => openBookmarks());
  $('btn-admin').addEventListener('click', () => openAdmin());
  $('btn-settings').addEventListener('click', () => openSettings());
  $('btn-menu').addEventListener('click', toggleDrawer);
  $('scrim').addEventListener('click', closeDrawer);

  const sidebar = $('sidebar');
  sidebar.addEventListener('click', (event) => {
    if (event.target.closest('.surah-item')) closeDrawer();
  });

  on('ui:open-settings', () => openSettings());
  on('ui:open-admin', () => openAdmin());
  window.addEventListener('qrn:open-settings', () => openSettings());
  window.addEventListener('qrn:open-admin', () => openAdmin());
}

/* ------------------------------------------------------------------ */
/* Keyboard                                                            */
/* ------------------------------------------------------------------ */

function wireShortcuts() {
  document.addEventListener('keydown', (event) => {
    const target = event.target;
    const typing = target instanceof HTMLElement &&
      (target.matches('input, textarea, select') || target.isContentEditable);
    if (typing || event.metaKey || event.ctrlKey || event.altKey) return;

    const sheetOpen = !$('sheet-layer').hidden;
    if (event.key === 'Escape') {
      closeDrawer();
      return;
    }
    if (sheetOpen) return;

    const key = event.key.toLowerCase();

    if (key === 't') {
      event.preventDefault();
      store.set({ showTranslation: !store.get('showTranslation') });
      syncTranslationChip();
      return;
    }
    if (key === 'b') {
      event.preventDefault();
      openBookmarks();
      return;
    }
    if (key === 'j') {
      event.preventDefault();
      jumpAyah(1);
      return;
    }
    if (key === 'k') {
      event.preventDefault();
      jumpAyah(-1);
      return;
    }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      const current = Number((window.location.hash.match(/^#\/s\/(\d+)/) || [])[1]) || 1;
      const next = event.key === 'ArrowLeft'
        ? Math.min(114, current + 1)
        : Math.max(1, current - 1);
      if (next !== current) {
        event.preventDefault();
        window.location.hash = `#/s/${next}`;
      }
      return;
    }
    if (event.key === '/') {
      event.preventDefault();
      openDrawer();
      setTimeout(() => $('surah-filter').focus(), 120);
    }
  });
}

/* ------------------------------------------------------------------ */
/* Boot                                                                */
/* ------------------------------------------------------------------ */

function boot() {
  store.init();
  initReader();
  wireTopbar();
  wireShortcuts();
  mountPendingIndicator();

  buildSidebar().then(() => {
    startRouter(handleRoute);
    if (!store.available) {
      toast('حافظهٔ مرورگر در دسترس نیست؛ تنظیمات و ترجمه‌های محلی ذخیره نمی‌شوند.', { type: 'warn', timeout: 8000 });
    }
  }).catch((err) => {
    console.error(err);
    $('view').replaceChildren(el('div', { class: 'reader' },
      el('div', { class: 'reader-error' },
        el('strong', { text: 'راه‌اندازی ناموفق بود' }),
        el('span', { text: err.message || 'خطای نامشخص' }),
      ),
    ));
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
