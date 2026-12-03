/**
 * reader.js — renders a surah: header, basmala, ayah cards, clickable words.
 */
import { getIndex, getSurah, splitAyahWords, totalWordCount } from './content.js';
import { wordCache, pendingQueue } from './cache.js';
import { fetchSurahWords } from './supabase.js';
import { translateAyah, translateSurah } from './ai.js';
import { openWordSheet } from './word.js';
import { openReview } from './review.js';
import { openDialog } from './sheet.js';
import { store } from './store.js';
import { copyAyah, shareAyah } from './share.js';
import { CONFIG } from './config.js';
import {
  el, icon, iconButton, faNum, pct, toast, on, emit, debounce,
} from './utils.js';

const view = () => document.getElementById('view');

const state = {
  no: 0,
  surah: null,
  index: [],
  nodes: new Map(),
  controller: null,
  observer: null,
  token: 0,
  statsEl: null,
  progressFill: null,
  totalWords: 0,
};

let initialised = false;

export function initReader() {
  if (initialised) return;
  initialised = true;

  const host = view();
  host.addEventListener('click', (event) => {
    const jump = event.target.closest('[data-jump]');
    if (!jump) return;
    const target = jump.getAttribute('data-jump');
    if (target) {
      event.preventDefault();
      window.location.hash = target;
    }
  });

  on('words:changed', (event) => {
    const detail = event.detail || {};
    if (detail.surah && detail.surah !== state.no) return;
    queueRepaint(detail);
  });
  on('pending:changed', (event) => queueRepaint(event.detail || {}));
  store.addEventListener('change', (event) => {
    const patch = event.detail?.patch || {};
    if ('showTranslation' in patch) applyTranslation();
    if ('showGloss' in patch) applyGloss();
  });
}

/* ------------------------------------------------------------------ */
/* Repaint scheduling                                                  */
/* ------------------------------------------------------------------ */

/** Ayahs touched since the last repaint; an empty set means "repaint all". */
const dirtyAyahs = new Set();
let dirtyAll = false;

/**
 * Repaint only the ayahs that actually changed. A bulk AI run emits one event
 * per ayah, and repainting 6,000 words each time is what made the page crawl.
 */
function queueRepaint(detail = {}) {
  const list = Array.isArray(detail.ayahs) ? detail.ayahs : null;
  if (!list || !list.length) dirtyAll = true;
  else for (const entry of list) if (entry.surah === state.no) dirtyAyahs.add(Number(entry.ayah));
  refresh();
}

const refresh = debounce(() => {
  if (!state.surah) {
    dirtyAll = false;
    dirtyAyahs.clear();
    return;
  }
  if (dirtyAll || !dirtyAyahs.size) paintAll();
  else for (const ayahNo of dirtyAyahs) paint(ayahNo);
  dirtyAll = false;
  dirtyAyahs.clear();
  updateStats();
}, 90);

/* ------------------------------------------------------------------ */
/* Rendering                                                           */
/* ------------------------------------------------------------------ */

export async function renderSurah(no, { ayah = null, token = 0 } = {}) {
  const host = view();
  const number = Number(no);
  if (!(number >= 1 && number <= 114)) {
    host.replaceChildren(errorView('شمارهٔ سوره باید بین ۱ و ۱۱۴ باشد.'));
    return;
  }

  const localToken = token || ++state.token;
  state.token = localToken;
  state.controller?.abort();
  state.controller = null;
  state.observer?.disconnect();

  if (!state.surah || state.no !== number) {
    host.replaceChildren(skeleton());
    host.scrollTop = 0;
  }

  let surah;
  let index;
  try {
    [surah, index] = await Promise.all([getSurah(number), getIndex()]);
  } catch (err) {
    console.error(err);
    host.replaceChildren(errorView(err.message || 'بارگذاری سوره ناموفق بود.'));
    return;
  }
  if (localToken !== state.token) return;

  state.no = number;
  state.surah = surah;
  state.index = index;
  state.nodes = new Map();
  state.totalWords = totalWordCount(surah);
  dirtyAyahs.clear();
  dirtyAll = false;

  host.replaceChildren(buildSurah(surah, index));
  applyGloss();
  paintAll();
  applyTranslation();
  updateStats();
  setupObserver();

  if (ayah) {
    requestAnimationFrame(() => scrollToAyah(ayah, { smooth: false }));
  }

  // Server snapshot in the background: newest stored meaning per word wins.
  hydrateFromServer(number, localToken);
}

async function hydrateFromServer(no, token) {
  const result = await fetchSurahWords(no);
  if (token !== state.token) return;
  if (!result.ok) return;
  if (result.rows?.length) {
    // hydrate() emits `words:changed` with the touched ayahs, which repaints.
    wordCache.hydrate(no, result.rows);
  }
}

function skeleton() {
  return el('div', { class: 'reader' },
    el('div', { class: 'surah-head' },
      el('div', { class: 'skeleton', style: { height: '16px', width: '40%', marginBottom: '12px' } }),
      el('div', { class: 'skeleton', style: { height: '30px', width: '55%' } }),
    ),
    el('div', { class: 'reader-skeleton' },
      ...Array.from({ length: 5 }, () => el('div', { class: 'skeleton card' })),
    ),
  );
}

function errorView(message) {
  return el('div', { class: 'reader' },
    el('div', { class: 'reader-error' },
      el('strong', { text: 'خطا در بارگذاری' }),
      el('span', { text: message }),
      el('button', {
        class: 'btn btn--sm', type: 'button',
        on: { click: () => renderSurah(state.no || 1, { token: ++state.token }) },
      }, 'تلاش دوباره'),
    ),
  );
}

/* ------------------------------------------------------------------ */
/* Surah shell                                                         */
/* ------------------------------------------------------------------ */

function buildSurah(surah, index) {
  const reader = el('div', { class: 'reader' });

  reader.append(buildHeader(surah, index));

  if (surah.basmala) {
    reader.append(el('div', { class: 'basmala' },
      el('div', { class: 'basmala__ar', text: 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ' }),
      el('div', { class: 'basmala__fa', text: 'به نام خداوند بخشندهٔ مهربان' }),
    ));
  }

  const list = el('div', { class: 'ayah-list' });
  for (const ayah of surah.ayahs) list.append(buildAyah(ayah));
  reader.append(list);

  const position = index.findIndex((item) => Number(item.n) === surah.number);
  const prev = index[position - 1];
  const next = index[position + 1];
  reader.append(el('nav', { class: 'row', style: { justifyContent: 'space-between', marginTop: '26px', gap: '10px' } },
    prev ? el('a', { class: 'btn btn--ghost', href: `#/s/${prev.n}` }, icon('arrowStart'), `سورهٔ ${prev.fa}`) : el('span'),
    next ? el('a', { class: 'btn btn--ghost', href: `#/s/${next.n}`, style: { marginInlineStart: 'auto' } }, `سورهٔ ${next.fa}`, icon('arrowStart')) : el('span'),
  ));

  return reader;
}

function buildHeader(surah, index) {
  state.statsEl = el('span', { class: 'surah-head__eyebrow' });
  state.progressFill = el('i');

  const bulkProgress = el('div', { class: 'progress-line', hidden: true },
    el('div', { class: 'row', style: { justifyContent: 'space-between' } },
      el('span', { dataset: { role: 'label' }, text: 'آماده…' }),
      el('button', {
        class: 'btn btn--sm btn--ghost', type: 'button', hidden: true,
        dataset: { role: 'stop' },
        on: {
          click: () => {
            state.controller?.abort();
            toast('درخواست‌ها لغو شدند.', { type: 'info' });
          },
        },
      }, icon('stop'), 'توقف'),
    ),
    el('div', { class: 'progress-line__bar' }, el('i')),
  );

  const bulkButton = el('button', {
    class: 'btn btn--primary',
    type: 'button',
    on: { click: () => startBulk(bulkProgress, bulkButton) },
  }, icon('sparkles'), el('span', null, 'ترجمهٔ واژه‌های سوره'));

  const pendingCount = pendingQueue.list().filter((item) => item.surah === surah.number).length;
  const reviewButton = pendingCount
    ? el('button', {
        class: 'btn',
        type: 'button',
        on: { click: () => openReview() },
      }, icon('check'), el('span', null, `بررسی ${faNum(pendingCount)} پیشنهاد`))
    : null;

  return el('header', { class: 'surah-head' },
    el('div', { class: 'surah-head__top' },
      el('span', { class: 'badge badge--gold', text: `سورهٔ ${faNum(surah.number)}` }),
      el('span', { class: 'badge', text: surah.revelation || '—' }),
      el('span', { class: 'badge', text: `${faNum(surah.ayah_count)} آیه` }),
      el('span', { class: 'badge', text: `ترجمهٔ ${CONFIG.translationName}` }),
    ),
    el('h1', { class: 'surah-head__name', text: surah.name_fa }),
    el('div', { class: 'surah-head__ar', text: surah.name_ar }),
    el('div', { class: 'surah-head__meta' }, state.statsEl),
    el('div', { class: 'surah-head__progress' }, state.progressFill),
    el('div', { class: 'surah-head__actions' },
      bulkButton,
      reviewButton,
      el('button', {
        class: 'btn',
        type: 'button',
        on: {
          click: async () => {
            const result = await fetchSurahWords(surah.number);
            if (!result.ok) return toast(`همگام‌سازی ناموفق: ${result.error}`, { type: 'error' });
            wordCache.hydrate(surah.number, result.rows);
            toast(`${faNum(result.rows.length)} ردیف از سرور خوانده شد.`, { type: 'info' });
          },
        },
      }, icon('refresh'), el('span', null, 'همگام‌سازی')),
    ),
    bulkProgress,
  );
}

/* ------------------------------------------------------------------ */
/* Ayah                                                                */
/* ------------------------------------------------------------------ */

function buildAyah(ayah) {
  const words = splitAyahWords(ayah.ar);
  const arNode = el('div', { class: 'ayah__ar' });

  for (const word of words) {
    const span = el('span', {
      class: 'word',
      role: 'button',
      tabindex: '0',
      dataset: { w: String(word.i) },
      title: 'نمایش معنا و ویرایش',
      'aria-label': `${word.core} — نمایش معنا`,
    }, word.display);

    const activate = () => openWordSheet({
      surahNo: state.no,
      surahName: state.surah.name_fa,
      ayah,
      wordIndex: word.i,
    });
    span.addEventListener('click', activate);
    span.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); activate(); }
    });
    arNode.append(span);
  }

  const faNode = el('div', { class: 'ayah__fa', hidden: true },
    el('div', { class: 'ayah__fa-label', text: `ترجمهٔ ${CONFIG.translationName}` }),
    el('p', { text: ayah.fa || 'ترجمه‌ای برای این آیه در دسترس نیست.' }),
  );

  const bookmarkBtn = iconButton('bookmark', {
    label: 'نشان‌کردن آیه',
    onClick: () => {
      const added = store.toggleBookmark(state.no, ayah.a);
      toast(added ? 'آیه نشان شد.' : 'نشان آیه برداشته شد.', { type: 'info', timeout: 2200 });
      paint(ayah.a);
    },
  });

  const actions = el('div', { class: 'ayah__actions' },
    iconButton('sparkles', {
      label: 'ترجمهٔ واژه‌های این آیه با هوش مصنوعی',
      onClick: (event) => translateOne(ayah, event.currentTarget),
    }),
    iconButton('copy', {
      label: 'کپی آیه',
      onClick: () => copyAyah({ surahName: state.surah.name_fa, surahNo: state.no, ayah }),
    }),
    iconButton('share', {
      label: 'هم‌رسانی آیه',
      onClick: () => shareAyah({ surahName: state.surah.name_fa, surahNo: state.no, ayah }),
    }),
    bookmarkBtn,
    iconButton('eye', {
      label: 'نمایش/پنهان‌کردن ترجمه',
      onClick: () => {
        const node = document.getElementById(`a-${ayah.a}`);
        if (!node) return;
        node.dataset.forced = faNode.hidden ? 'open' : 'closed';
        applyTranslation();
      },
    }),
  );

  const aiStatus = el('div', { class: 'ayah__ai', hidden: true });

  const node = el('div', {
    class: 'ayah',
    id: `a-${ayah.a}`,
    dataset: { ayah: String(ayah.a) },
  },
  el('div', { class: 'ayah__head' },
    el('span', { class: 'ayah__no', text: faNum(ayah.a) }),
    el('span', { class: 'ayah__spacer' }),
    actions,
  ),
  arNode,
  faNode,
  aiStatus,
  );

  state.nodes.set(ayah.a, { node, arNode, words, ayah, faNode, actions, aiStatus, bookmarkBtn });
  return node;
}

/* ------------------------------------------------------------------ */
/* Painting                                                            */
/* ------------------------------------------------------------------ */

function paintAll() {
  for (const ayahNo of state.nodes.keys()) paint(ayahNo);
}

function paint(ayahNo) {
  const record = state.nodes.get(Number(ayahNo));
  if (!record) return;
  const { arNode, ayah, faNode, bookmarkBtn, words } = record;
  const saved = wordCache.forAyah(state.no, ayah.a);

  for (const word of words) {
    const span = arNode.children[word.i];
    if (!span) continue;
    const meaning = saved.get(word.i);
    const pending = !meaning && pendingQueue.has(state.no, ayah.a, word.i);
    span.classList.toggle('has-meaning', Boolean(meaning));
    span.classList.toggle('is-pending', pending);
    let gloss = span.firstElementChild;
    if (!gloss || !gloss.classList.contains('word__gloss')) gloss = null;
    if (meaning) {
      if (!gloss) {
        gloss = el('span', { class: 'word__gloss' });
        span.append(gloss);
      }
      // Writing identical text would still invalidate layout, so compare first.
      if (gloss.textContent !== meaning.meaning) {
        gloss.textContent = meaning.meaning;
        gloss.title = meaning.meaning;
      }
    } else if (gloss) {
      gloss.remove();
    }
  }

  const bookmarked = store.isBookmarked(state.no, ayah.a);
  record.node.classList.toggle('is-bookmarked', bookmarked);
  bookmarkBtn?.classList.toggle('is-on', bookmarked);
  bookmarkBtn?.setAttribute('aria-pressed', bookmarked ? 'true' : 'false');

  faNode.hidden = isTranslationVisible(record.node);
}

function isTranslationVisible(node) {
  const forced = node.dataset.forced;
  if (forced === 'open') return false;
  if (forced === 'closed') return true;
  return !store.get('showTranslation');
}

function applyTranslation() {
  const chip = document.getElementById('btn-translation');
  const on = Boolean(store.get('showTranslation'));
  chip?.setAttribute('aria-pressed', on ? 'true' : 'false');
  for (const record of state.nodes.values()) {
    record.faNode.hidden = isTranslationVisible(record.node);
  }
}

function applyGloss() {
  const on = Boolean(store.get('showGloss'));
  for (const record of state.nodes.values()) {
    record.node.classList.toggle('is-gloss-off', !on);
  }
}

function updateStats() {
  if (!state.surah) return;
  const total = state.totalWords || totalWordCount(state.surah);
  let done = 0;
  for (const record of state.nodes.values()) {
    const words = wordCache.forAyah(state.no, record.ayah.a);
    if (!words.size) continue;
    for (const word of record.words) if (words.has(word.i)) done += 1;
  }

  if (state.statsEl) {
    state.statsEl.textContent = `${faNum(done)} از ${faNum(total)} واژه معنا شده (${pct(done, total)})`;
  }
  if (state.progressFill) state.progressFill.style.width = `${total ? (done / total) * 100 : 0}%`;
}

/* ------------------------------------------------------------------ */
/* AI actions                                                          */
/* ------------------------------------------------------------------ */

function ensureAIReady() {
  if (!store.get('apiKey')) {
    toast('اول کلید API اوپن‌روتر را در تنظیمات ثبت کنید.', {
      type: 'warn',
      action: { label: 'تنظیمات', onClick: () => emit('ui:open-settings') },
    });
    return false;
  }
  if (!store.enabledModels().length) {
    toast('هیچ مدلی فعال نیست. در مدیریت هوش مصنوعی مدلی را فعال کنید.', {
      type: 'warn',
      action: { label: 'مدیریت', onClick: () => emit('ui:open-admin') },
    });
    return false;
  }
  return true;
}

function markBusy(ayahNo, busy) {
  const record = state.nodes.get(Number(ayahNo));
  if (!record) return;
  for (const span of record.arNode.children) span.classList.toggle('is-busy', busy);
}

async function translateOne(ayah, button) {
  if (!ensureAIReady()) return;
  const savedMap = wordCache.forAyah(state.no, ayah.a);
  if (savedMap.size) {
    const ok = await openDialog({
      title: 'ترجمهٔ دوباره',
      message: `برای ${faNum(savedMap.size)} واژهٔ این آیه معنا ثبت شده است. ترجمهٔ دوباره انجام شود؟ نتیجه تا تأیید شما جای قبلی را عوض نمی‌کند.`,
      confirmLabel: 'ترجمهٔ دوباره',
    });
    if (!ok) return;
  }

  button.disabled = true;
  markBusy(ayah.a, true);
  const record = state.nodes.get(ayah.a);
  if (record) {
    record.aiStatus.hidden = false;
    record.aiStatus.replaceChildren(el('span', { class: 'spinner' }), el('span', { class: 'ayah__ai-note', text: 'در حال ترجمهٔ واژه‌ها…' }));
  }

  let result;
  try {
    result = await translateAyah({
      surahNo: state.no,
      surahName: state.surah.name_fa,
      ayah,
      force: true,
    });
  } catch (err) {
    result = { ok: false, error: err?.message || 'خطای نامشخص' };
  }

  button.disabled = false;
  markBusy(ayah.a, false);

  if (!result.ok) {
    if (record) {
      record.aiStatus.hidden = false;
      record.aiStatus.replaceChildren(el('span', { class: 'badge badge--danger', text: 'ناموفق' }),
        el('span', { class: 'ayah__ai-note', text: result.error || 'ترجمه ناموفق بود.' }));
    }
    return;
  }

  const added = pendingQueue.addMany(result.items.map((item) => ({
    surah: state.no,
    ayah: ayah.a,
    word: item.word,
    ar: item.ar,
    meaning: item.meaning,
    model: result.servedBy || '',
    fa: ayah.fa,
  })));

  if (record) {
    record.aiStatus.hidden = false;
    record.aiStatus.replaceChildren(
      el('span', { class: 'badge badge--accent', text: `${faNum(added)} پیشنهاد` }),
      el('span', { class: 'ayah__ai-note', text: 'آمادهٔ تأیید — تا تأیید شما ذخیره نمی‌شود.' }),
      el('button', {
        class: 'btn btn--sm', type: 'button', on: { click: () => openReview() },
      }, 'بررسی و تأیید'),
    );
  }
  paint(ayah.a);
  toast(`${faNum(added)} پیشنهاد آمادهٔ بررسی است.`, {
    type: 'success',
    action: { label: 'بررسی', onClick: () => openReview() },
  });
}

async function startBulk(progressEl, button) {
  if (!ensureAIReady()) return;
  if (state.controller) {
    state.controller.abort();
    return;
  }

  const ok = await openDialog({
    title: 'ترجمهٔ واژه‌های کل سوره',
    message: `برای هر آیه یک درخواست به مدل فعال فرستاده می‌شود (${faNum(state.surah.ayah_count)} درخواست). نتیجه فقط در صف تأیید قرار می‌گیرد و تا شما تأیید نکنید چیزی ذخیره نمی‌شود. ادامه می‌دهید؟`,
    confirmLabel: 'شروع',
  });
  if (!ok) return;

  const controller = new AbortController();
  state.controller = controller;

  const label = progressEl.querySelector('[data-role="label"]');
  const fill = progressEl.querySelector('.progress-line__bar i');
  const stop = progressEl.querySelector('[data-role="stop"]');
  progressEl.hidden = false;
  stop.hidden = false;
  button.disabled = true;
  button.querySelector('span').textContent = 'در حال ترجمه…';

  const result = await translateSurah({
    surahNo: state.no,
    surahName: state.surah.name_fa,
    signal: controller.signal,
    onProgress: ({ done, total, ayah, queued, failed }) => {
      if (label) {
        label.textContent = `آیهٔ ${faNum(ayah)} — ${faNum(done)} از ${faNum(total)} • ${faNum(queued)} پیشنهاد${failed ? ` • ${faNum(failed)} خطا` : ''}`;
      }
      if (fill) fill.style.width = `${total ? (done / total) * 100 : 0}%`;
    },
  });

  state.controller = null;
  stop.hidden = true;
  button.disabled = false;
  button.querySelector('span').textContent = 'ترجمهٔ واژه‌های سوره';

  if (label) {
    label.textContent = result.aborted
      ? `متوقف شد — ${faNum(result.queued)} پیشنهاد ذخیره‌نشده در صف`
      : `پایان — ${faNum(result.queued)} پیشنهاد آمادهٔ تأیید${result.failed ? ` • ${faNum(result.failed)} خطا` : ''}`;
  }

  toast(
    result.queued
      ? `${faNum(result.queued)} پیشنهاد آمادهٔ بررسی است.`
      : 'پیشنهادی تولید نشد.',
    {
      type: result.queued ? 'success' : 'warn',
      timeout: 7000,
      action: result.queued ? { label: 'بررسی', onClick: () => openReview() } : null,
    },
  );

  if (result.queued) openReview();
}

/* ------------------------------------------------------------------ */
/* Navigation helpers                                                  */
/* ------------------------------------------------------------------ */

function setupObserver() {
  state.observer?.disconnect();
  if (!('IntersectionObserver' in window)) return;
  const host = view();
  const observer = new IntersectionObserver((entries) => {
    const visible = entries
      .filter((entry) => entry.isIntersecting)
      .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
    if (!visible) return;
    const ayahNo = Number(visible.target.dataset.ayah);
    if (!ayahNo) return;
    store.setLastRead(state.no, ayahNo);
    const url = `#/s/${state.no}/a/${ayahNo}`;
    if (window.location.hash !== url) history.replaceState(null, '', url);
  }, { root: host, rootMargin: '-38% 0px -45% 0px', threshold: 0 });

  for (const { node } of state.nodes.values()) observer.observe(node);
  state.observer = observer;
}

export function scrollToAyah(ayahNo, { smooth = true } = {}) {
  const node = document.getElementById(`a-${ayahNo}`);
  if (!node) return;
  node.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'center' });
  for (const record of state.nodes.values()) record.node.classList.remove('is-target');
  node.classList.add('is-target');
  setTimeout(() => node.classList.remove('is-target'), 2400);
}

export function currentSurahNumber() {
  return state.no;
}

export function currentSurah() {
  return state.surah;
}

export function jumpAyah(delta) {
  if (!state.surah) return;
  const active = Array.from(state.nodes.values()).find((record) => {
    const rect = record.node.getBoundingClientRect();
    return rect.top >= 60 && rect.top < window.innerHeight * 0.6;
  });
  const currentAyah = active ? active.ayah.a : 1;
  const next = Math.min(state.surah.ayah_count, Math.max(1, currentAyah + delta));
  scrollToAyah(next);
  window.location.hash = `#/s/${state.no}/a/${next}`;
}

export function focusWordAtCurrentAyah() {
  const node = document.querySelector('.ayah.is-target .word') || document.querySelector('.ayah .word');
  node?.focus();
}
