
```js
import { state, keyOf } from '../state.js';
import { el, icon, replace } from '../utils/dom.js';
import { toFa, toAr } from '../utils/format.js';
import { loadSurah } from '../api/content.js';
import {
  preloadSurahSaved, getSavedWord, ingestSavedWords,
} from '../api/saved-words.js';
import { toSurah } from '../router.js';
import { showContextMenu } from './context-menu.js';
import { openWordModal } from './word.js';
import { openNoteModal } from './settings.js';
import { toastError } from './toast.js';
import { sb, ensureSession } from '../supabase.js';
import { TABLES } from '../config.js';
import { toggleTranslation } from './theme.js';

let currentSurahNumber = null;
let savedMap = new Map();
let unsubscribeSaved = null;

export async function renderReader(root, surahNumber, ayahNumber) {
  const n = Number(surahNumber);
  if (!Number.isFinite(n) || n < 1 || n > 114) {
    replace(root, el('div', { class: 'empty' },
      el('div', { class: 'empty__title' }, 'سوره یافت نشد'),
      el('div', { class: 'empty__desc' }, 'لطفاً یک سوره از فهرست انتخاب کنید.')
    ));
    return;
  }

  currentSurahNumber = n;
  replace(root, el('div', { class: 'surah-header' },
    el('div', { class: 'skeleton skeleton--text short' }),
  ));

  let surah;
  try {
    surah = await loadSurah(n);
  } catch (err) {
    replace(root, el('div', { class: 'empty' },
      el('div', { class: 'empty__title' }, 'بارگذاری ناموفق'),
      el('div', { class: 'empty__desc' }, err.message || 'خطای شبکه'),
      el('button', { class: 'btn btn--primary', onClick: () => location.reload() }, 'تلاش مجدد')
    ));
    return;
  }

  await preloadSurahSaved(n);

  savedMap = new Map();
  for (const [k, v] of state.get('savedWords').entries()) {
    if (Number(v.surah) === n) savedMap.set(k, v);
  }

  const controls = buildControls();
  const header = buildHeader(surah);
  const list = el('div', { class: 'ayah-list' });

  for (const ayah of surah.ayahs) {
    list.appendChild(buildAyah(surah, ayah));
  }

  const nav = buildReaderNav(surah);

  replace(root, header, list, nav, controls);

  if (unsubscribeSaved) unsubscribeSaved();
  unsubscribeSaved = state.on('savedWords', () => {
    refreshSavedWordsInPlace();
  });

  requestAnimationFrame(() => {
    if (ayahNumber) {
      const target = list.querySelector(`[data-ayah="${ayahNumber}"]`);
      if (target) {
        target.classList.add('is-target');
        target.scrollIntoView({ block: 'start', behavior: 'smooth' });
        setTimeout(() => target.classList.remove('is-target'), 3000);
      }
    }
    saveReadingState(n, ayahNumber || 1);
  });
}

function buildHeader(surah) {
  return el('header', { class: 'surah-header' },
    el('div', { class: 'surah-header__ornament' }, '۞'),
    el('div', { class: 'surah-header__name-ar' }, surah.nameAr),
    el('div', { class: 'surah-header__name-fa' }, `سورهٔ ${surah.nameFa}`),
    el('div', { class: 'surah-header__meta' },
      el('span', { class: `badge ${surah.revelation === 'مکی' ? 'badge--accent' : 'badge--info'}` }, surah.revelation),
      el('span', { class: 'badge' }, `${toFa(surah.ayahCount)} آیه`),
      el('span', { class: 'badge' }, surah.nameEn)
    )
  );
}

function buildControls() {
  const settings = state.get('settings');
  const transBtn = el(
    'button',
    {
      class: `icon-btn${settings.translationVisible ? ' is-active' : ''}`,
      type: 'button',
      'aria-label': 'ترجمه',
      title: 'نمایش/پنهان‌سازی ترجمه',
      onClick: () => {
        const visible = toggleTranslation();
        transBtn.classList.toggle('is-active', visible);
      },
    },
    icon('translate', 20)
  );

  const settingsBtn = el(
    'button',
    {
      class: 'icon-btn',
      type: 'button',
      'aria-label': 'تنظیمات',
      title: 'تنظیمات',
      onClick: async () => { const { openSettingsModal } = await import('./settings.js'); openSettingsModal(); },
    },
    icon('settings', 20)
  );

  const askBtn = el(
    'button',
    {
      class: 'icon-btn',
      type: 'button',
      'aria-label': 'پرسش',
      title: 'پرسش از هوش',
      onClick: async () => { const { openAskModal } = await import('./ask.js'); openAskModal(); },
    },
    icon('sparkles', 20)
  );

  const topBtn = el(
    'button',
    {
      class: 'icon-btn',
      type: 'button',
      'aria-label': 'بالا',
      title: 'بازگشت به بالا',
      onClick: () => window.scrollTo({ top: 0, behavior: 'smooth' }),
    },
    icon('chevronUp', 20)
  );

  return el(
    'div',
    { class: 'reader-controls', role: 'toolbar' },
    transBtn,
    el('div', { class: 'reader-controls__sep' }),
    askBtn,
    settingsBtn,
    el('div', { class: 'reader-controls__sep' }),
    topBtn
  );
}

function buildAyah(surah, ayah) {
  const arNode = el('p', { class: 'ayah__ar' });
  const tokens = tokenizeArabic(ayah.ar);
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (!token.text) {
      arNode.appendChild(document.createTextNode(token.raw));
      continue;
    }
    const span = el(
      'span',
      {
        class: 'ayah__word',
        dataset: { wordIndex: String(token.wordIndex) },
        role: 'button',
        tabindex: '0',
        'aria-label': `واژه: ${token.text}`,
      },
      token.text
    );
    span.addEventListener('click', (e) => {
      e.stopPropagation();
      handleWordClick(surah, ayah, token.wordIndex, token.text, e);
    });
    span.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleWordClick(surah, ayah, token.wordIndex, token.text, e);
      }
    });
    span.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      handleWordContext(e, surah, ayah, token.wordIndex, token.text);
    });
    arNode.appendChild(span);
  }

  const faNode = el('div', { class: 'ayah__fa' }, ayah.fa || '');
  const savedRow = el('div', { class: 'ayah__saved-words' });

  const top = el('div', { class: 'ayah__topline' },
    el('span', { class: 'ayah__num' }, toFa(ayah.number)),
    el('div', { class: 'ayah__actions' },
      el('button', {
        class: 'icon-btn', type: 'button', 'aria-label': 'رونوشت',
        onClick: () => copyAyah(surah, ayah),
      }, icon('copy', 16)),
      el('button', {
        class: 'icon-btn', type: 'button', 'aria-label': 'نشانک',
        onClick: () => toggleBookmark(surah, ayah),
      }, icon('bookmark', 16)),
      el('button', {
        class: 'icon-btn', type: 'button', 'aria-label': 'یادداشت',
        onClick: () => openNoteModal(surah, ayah),
      }, icon('note', 16)),
    )
  );

  const wrapper = el('article', {
    class: 'ayah',
    id: `ayah-${ayah.number}`,
    dataset: { ayah: String(ayah.number), surah: String(surah.number) },
  }, top, arNode, faNode, savedRow);

  wrapper.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    openAyahContext(e, surah, ayah, wrapper);
  });

  // populate saved words
  hydrateSavedWords(surah.number, ayah.number, savedRow, arNode);

  return wrapper;
}

function tokenizeArabic(text) {
  const tokens = [];
  const re = /([^\s\u200c\u200f\u200e]+)/g;
  let lastIndex = 0;
  let wordIndex = 0;
  let m;
  while ((m = re.exec(text)) !== null) {
    if (m.index > lastIndex) tokens.push({ text: '', raw: text.slice(lastIndex, m.index), wordIndex: null });
    tokens.push({ text: m[1], raw: m[1], wordIndex });
    wordIndex++;
    lastIndex = m.index + m[1].length;
  }
  if (lastIndex < text.length) tokens.push({ text: '', raw: text.slice(lastIndex), wordIndex: null });
  return tokens;
}

function hydrateSavedWords(surah, ayah, savedRow, arNode) {
  const saved = [];
  for (const [k, v] of savedMap.entries()) {
    if (Number(v.surah) === surah && Number(v.ayah) === ayah) saved.push(v);
  }
  saved.sort((a, b) => a.word_index - b.word_index);
  if (!saved.length) { savedRow.hidden = true; return; }
  savedRow.hidden = false;
  replace(savedRow, ...saved.map((w) => el(
    'button',
    {
      type: 'button',
      class: 'saved-word',
      onClick: (e) => handleWordClick(
        { number: surah, nameFa: '', nameAr: '', ayahs: [] },
        { number: ayah, ar: '', fa: '' },
        w.word_index, w.word_ar, e, savedRow
      ),
    },
    el('span', { class: 'saved-word__ar' }, w.word_ar),
    el('span', { class: 'saved-word__sep' }, '—'),
    el('span', { class: 'saved-word__fa' }, w.translation_fa)
  )));
  for (const w of saved) {
    const token = arNode.querySelector(`[data-word-index="${w.word_index}"]`);
    if (token) token.classList.add('is-saved');
  }
}

async function handleWordClick(surah, ayah, wordIndex, wordText, evt) {
  const target = evt?.currentTarget || evt?.target;
  if (target) {
    target.classList.add('is-loading');
  }
  try {
    openWordModal({
      surah: Number(surah.number ?? surah),
      ayah: Number(ayah.number ?? ayah),
      wordIndex,
      wordAr: wordText,
      ayahArabic: ayah.ar || '',
      onSaved: () => refreshSavedWordsInPlace(),
    });
  } finally {
    if (target) target.classList.remove('is-loading');
  }
}

function handleWordContext(e, surah, ayah, wordIndex, wordText) {
  const existing = getSavedWord(surah.number, ayah.number, wordIndex);
  const items = [
    { type: 'header', label: wordText },
    { label: 'ترجمه', icon: 'sparkles', onClick: () => handleWordClick(surah, ayah, wordIndex, wordText) },
  ];
  if (existing) {
    items.push(
      { label: 'حذف ترجمه', icon: 'trash', danger: true, onClick: async () => {
          if (!confirm('حذف ترجمه؟')) return;
          const { deleteSavedWord } = await import('../api/saved-words.js');
          await deleteSavedWord(surah.number, ayah.number, wordIndex);
          refreshSavedWordsInPlace();
        } }
    );
  }
  items.push('-', { label: 'رونوشت واژه', icon: 'copy', onClick: () => navigator.clipboard.writeText(wordText) });
  showContextMenu(e.clientX, e.clientY, items);
}

function openAyahContext(e, surah, ayah) {
  const items = [
    { type: 'header', label: `آیهٔ ${toFa(ayah.number)}` },
    { label: 'رونوشت آیه', icon: 'copy', onClick: () => copyAyah(surah, ayah) },
    { label: 'نشانک', icon: 'bookmark', onClick: () => toggleBookmark(surah, ayah) },
    { label: 'یادداشت', icon: 'note', onClick: () => openNoteModal(surah, ayah) },
    '-',
    { label: 'پرسش از هوش', icon: 'sparkles', onClick: async () => {
        const { openAskModal } = await import('./ask.js');
        openAskModal({ surah: surah.number, ayah: ayah.number });
      } },
    { label: 'نمایش/پنهان ترجمه', icon: 'translate', onClick: () => toggleTranslation() },
  ];
  showContextMenu(e.clientX, e.clientY, items);
}

function refreshSavedWordsInPlace() {
  if (!currentSurahNumber) return;
  const newMap = new Map();
  for (const [k, v] of state.get('savedWords').entries()) {
    if (Number(v.surah) === currentSurahNumber) newMap.set(k, v);
  }
  savedMap = newMap;
  const list = document.querySelector('.ayah-list');
  if (!list) return;
  for (const ayahEl of list.querySelectorAll('.ayah')) {
    const ayahNum = Number(ayahEl.dataset.ayah);
    const arNode = ayahEl.querySelector('.ayah__ar');
    const savedRow = ayahEl.querySelector('.ayah__saved-words');
    if (arNode) for (const t of arNode.querySelectorAll('.ayah__word')) t.classList.remove('is-saved');
    hydrateSavedWords(currentSurahNumber, ayahNum, savedRow, arNode);
  }
}

function buildReaderNav(surah) {
  const prev = surah.number > 1 ? surah.number - 1 : null;
  const next = surah.number < 114 ? surah.number + 1 : null;
  return el('nav', { class: 'reader-nav' },
    prev
      ? el('button', {
          class: 'reader-nav__link',
          type: 'button',
          onClick: () => toSurah(prev, 1),
        },
        icon('chevronRight', 20),
        el('div', {},
          el('div', { class: 'reader-nav__label' }, 'قبلی'),
          el('div', { class: 'reader-nav__title' }, `سورهٔ ${toFa(prev)}`)
        ))
      : el('div'),
    next
      ? el('button', {
          class: 'reader-nav__link reader-nav__link--next',
          type: 'button',
          onClick: () => toSurah(next, 1),
        },
        icon('chevronLeft', 20),
        el('div', {},
          el('div', { class: 'reader-nav__label' }, 'بعدی'),
          el('div', { class: 'reader-nav__title' }, `سورهٔ ${toFa(next)}`)
        ))
      : el('div')
  );
}

async function copyAyah(surah, ayah) {
  const text = `${ayah.ar}\n\n${ayah.fa}\n\n— سورهٔ ${surah.nameFa}، آیهٔ ${toFa(ayah.number)}`;
  try {
    await navigator.clipboard.writeText(text);
    const { toastSuccess } = await import('./toast.js');
    toastSuccess('آیه رونوشت شد');
  } catch {
    toastError('رونوشت ناموفق');
  }
}

async function toggleBookmark(surah, ayah) {
  try {
    await ensureSession();
    const userId = state.get('user');
    if (!userId) return;
    const existing = state.get('bookmarks').get(`${surah.number}:${ayah.number}`);
    if (existing) {
      await sb.from(TABLES.bookmarks).delete().eq('id', existing.id);
      const map = new Map(state.get('bookmarks'));
      map.delete(`${surah.number}:${ayah.number}`);
      state.set('bookmarks', map);
    } else {
      const { data, error } = await sb.from(TABLES.bookmarks).insert({
        user_id: userId,
        surah: surah.number,
        ayah: ayah.number,
      }).select().single();
      if (error) throw error;
      const map = new Map(state.get('bookmarks'));
      map.set(`${surah.number}:${ayah.number}`, data);
      state.set('bookmarks', map);
    }
    const target = document.getElementById(`ayah-${ayah.number}`);
    if (target) target.classList.toggle('is-bookmarked');
  } catch (err) {
    toastError('نشانک ناموفق');
  }
}

async function saveReadingState(surah, ayah) {
  try {
    await ensureSession();
    const userId = state.get('user');
    if (!userId) return;
    await sb.from(TABLES.readingState).upsert({
      user_id: userId,
      surah,
      ayah,
    }, { onConflict: 'user_id' });
    state.set('readingState', { surah, ayah });
  } catch (e) {
    // silent
  }
}

export function cleanupReader() {
  if (unsubscribeSaved) { unsubscribeSaved(); unsubscribeSaved = null; }
  currentSurahNumber = null;
  savedMap = new Map();
}
