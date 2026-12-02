import { state } from './state.js';
import { startRouter, onRoute, currentRoute, toHome, toSurah } from './router.js';
import { initNav } from './ui/nav.js';
import { loadSettings, toggleTranslation } from './ui/theme.js';
import { renderIndex, prefetchFirstSurahs } from './ui/index-page.js';
import { renderReader, cleanupReader } from './ui/reader.js';
import { preloadAllSaved } from './api/saved-words.js';
import { fetchAiModels } from './api/ai-models.js';
import { ensureSession, sb, onAuthChange, getUserId } from './supabase.js';
import { el } from './utils/dom.js';
import { TABLES } from './config.js';

async function bootstrap() {
  loadSettings();

  const storedKey = localStorage.getItem('qrn_ds_or_key');
  if (storedKey) state.set('openrouterKey', storedKey);

  try {
    await ensureSession();
  } catch (err) {
    console.warn('anonymous session failed', err);
  }

  try {
    const userId = await getUserId();
    state.set('user', userId);
  } catch {
    state.set('user', null);
  }

  onAuthChange((_event, session) => {
    state.set('user', session?.user?.id ?? null);
  });

  Promise.allSettled([
    preloadAllSaved(),
    fetchAiModels({ force: true }),
    loadReadingState(),
    loadBookmarks(),
    loadNotes(),
  ]).then(() => state.set('ready', true));

  initNav();
  startRouter();
  onRoute(handleRoute);
  handleRoute(currentRoute());

  prefetchFirstSurahs().catch(() => {});
}

async function loadReadingState() {
  const userId = state.get('user');
  if (!userId) return;
  try {
    const { data } = await sb
      .from(TABLES.readingState)
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();
    if (data) state.set('readingState', data);
  } catch {}
}

async function loadBookmarks() {
  const userId = state.get('user');
  if (!userId) return;
  try {
    const { data } = await sb
      .from(TABLES.bookmarks)
      .select('*')
      .eq('user_id', userId);
    const map = new Map();
    for (const b of data || []) map.set(`${b.surah}:${b.ayah}`, b);
    state.set('bookmarks', map);
  } catch {}
}

async function loadNotes() {
  const userId = state.get('user');
  if (!userId) return;
  try {
    const { data } = await sb
      .from(TABLES.notes)
      .select('*')
      .eq('user_id', userId);
    const map = new Map();
    for (const n of data || []) map.set(`${n.surah}:${n.ayah}`, n);
    state.set('notes', map);
  } catch {}
}

let lastRenderedRoute = '';

async function handleRoute(route) {
  const view = document.getElementById('view');
  if (!view) return;
  const key = JSON.stringify(route);
  if (key === lastRenderedRoute) return;
  lastRenderedRoute = key;

  cleanupReader();
  window.scrollTo({ top: 0, behavior: 'auto' });

  if (route.name === 'home') {
    renderIndex(view);
    return;
  }

  if (route.name === 'surah') {
    if (!route.params.surah) {
      toHome();
      return;
    }
    await renderReader(view, route.params.surah, route.params.ayah);

    if (route.params.word != null && route.params.word >= 0) {
      try {
        const { loadSurah } = await import('./api/content.js');
        const { openWordModal } = await import('./ui/word.js');
        const s = await loadSurah(route.params.surah);
        const a = s.ayahs.find((x) => x.number === route.params.ayah);
        if (a && a.words[route.params.word]) {
          openWordModal({
            surah: route.params.surah,
            ayah: route.params.ayah,
            wordIndex: route.params.word,
            wordAr: a.words[route.params.word].text,
            ayahArabic: a.ar,
          });
        }
      } catch {}
    }
  }
}

document.addEventListener('keydown', (e) => {
  if (e.defaultPrevented) return;
  if (e.target instanceof HTMLElement && e.target.matches('input, textarea, select, [contenteditable="true"]')) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;

  const route = state.get('route');

  if (e.key === 't' || e.key === 'T') {
    e.preventDefault();
    toggleTranslation();
    return;
  }
  if (e.key === 'ArrowLeft' && route.name === 'surah' && route.params.surah < 114) {
    e.preventDefault();
    toSurah(route.params.surah + 1, 1);
    return;
  }
  if (e.key === 'ArrowRight' && route.name === 'surah' && route.params.surah > 1) {
    e.preventDefault();
    toSurah(route.params.surah - 1, 1);
    return;
  }
});

bootstrap().catch((err) => {
  console.error(err);
  const view = document.getElementById('view');
  if (view) {
    view.replaceChildren(
      el('div', { class: 'empty' },
        el('div', { class: 'empty__title' }, 'خطا در راه‌اندازی'),
        el('div', { class: 'empty__desc' }, String(err?.message || err))
      )
    );
  }
});
