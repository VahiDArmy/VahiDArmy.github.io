/* =========================================================================
   reader.js — surah reader: verse list, hidden translation, AI word glosses
   ========================================================================= */

import { loadSurah, getManifest, verseWords } from '../data.js';
import {
  getSettings,
  patchSettings,
  saveProgress,
  cacheMeaning,
  getCachedMeaning,
  uncacheMeaning
} from '../store.js';
import {
  esc,
  icon,
  toFa,
  toast,
  openSheet,
  closeSheet,
  openPopover,
  closePopover,
  reflowPopover,
  skeleton,
  copyText,
  clamp
} from '../ui.js';
import * as ai from '../ai.js';
import * as sb from '../supabase.js';
import { currentSession, onSession, openAuthSheet } from '../auth.js';
import { normaliseEntry } from '../cards.js';

let activeController = null;
let pendingSave = null;
let modelRows = [];
let modelsLoaded = false;

async function ensureModels() {
  if (modelsLoaded) return modelRows;
  modelsLoaded = true;
  try {
    modelRows = await sb.fetchModels();
  } catch {
    modelRows = [];
  }
  return modelRows;
}

function shortModel(model) {
  if (!model) return 'مدل نامشخص';
  const tail = String(model).split('/').pop() || String(model);
  return tail.replace(/:free$/, '');
}

function headBlock({ number, nameFa, nameAr, nameEn, revelation, ayahCount }) {
  return `<div class="reader-head">
    <span class="reader-head__num">${icon('book')} سورهٔ ${toFa(number)}</span>
    <h1 class="reader-head__name">${esc(nameFa || 'سوره')}</h1>
    <div class="reader-head__ar">${esc(nameAr || '')}</div>
    ${nameEn ? `<div class="reader-head__en">${esc(nameEn)}</div>` : ''}
    <div class="reader-head__meta">
      ${revelation ? `<span class="tag">${esc(revelation)}</span>` : ''}
      ${ayahCount ? `<span class="tag">${toFa(ayahCount)} آیه</span>` : ''}
      <span class="tag tag--gold">${icon('sparkles')} ترجمه پنهان است</span>
    </div>
  </div>`;
}

export async function mountReader(root, params, ctx) {
  const number = clamp(Number(params.get('s') || 1) || 1, 1, 114);
  const jumpTo = Number(params.get('a') || 0) || 0;

  const manifest = (await getManifest()).map(normaliseEntry).filter(Boolean);
  const meta = manifest.find((entry) => entry.n === number) || {
    n: number,
    fa: 'سوره',
    ar: '',
    en: '',
    rev: '',
    ayahs: 0
  };

  document.title = `${meta.fa || 'سوره'} · قرآن کریم`;
  root.innerHTML = `<div class="container container--narrow reader">
    ${headBlock({
      number,
      nameFa: meta.fa,
      nameAr: meta.ar,
      nameEn: meta.en,
      revelation: meta.rev,
      ayahCount: meta.ayahs
    })}
    ${skeleton(5)}
  </div>`;

  const surah = await loadSurah(number);

  if (!surah) {
    renderUnavailable(root, manifest, number, meta);
    return;
  }

  document.title = `${surah.nameFa} · قرآن کریم`;

  const settings = getSettings();
  const showAll = Boolean(settings.showTranslation);
  const scale = settings.scale || 1;
  const fontLabel = settings.quranFont === 'scheherazade' ? 'Scheherazade New' : 'Amiri Quran';

  const ayahsHtml = surah.ayahs
    .map((ayah) => {
      const words = ayah.tokens
        .map((token) => {
          if (!token.isWord) {
            return `<span class="mark" aria-hidden="true">${esc(token.text)}</span>`;
          }
          const saved = getCachedMeaning(surah.number, ayah.v, token.index);
          return `<button class="w${saved ? ' has-meaning' : ''}" type="button" data-i="${token.index}"
            aria-label="ترجمهٔ واژهٔ ${esc(token.text)}">${esc(token.text)}</button>`;
        })
        .join(' ');

      return `<article class="ayah" id="v-${ayah.v}" data-v="${ayah.v}">
        <div class="ayah__head">
          <span class="medallion"><span>${toFa(ayah.v)}</span></span>
          <span class="ayah__meta">
            <span class="tag">${toFa(surah.number)}:${toFa(ayah.v)}</span>
          </span>
          <span class="ayah__actions">
            <button class="iconbtn iconbtn--ghost" type="button" data-ayah-copy
              aria-label="کپی آیه" title="کپی آیه">${icon('copy')}</button>
            <button class="iconbtn iconbtn--ghost" type="button" data-ayah-toggle
              aria-label="نمایش ترجمه" aria-pressed="false" title="نمایش ترجمه">${icon('type')}</button>
          </span>
        </div>
        <div class="wordline" lang="ar" dir="rtl">${words}</div>
        <div class="ayah__fa"><div><p>${esc(ayah.fa)}</p></div></div>
      </article>`;
    })
    .join('');

  const prev = manifest.find((entry) => entry.n === number - 1);
  const next = manifest.find((entry) => entry.n === number + 1);

  root.innerHTML = `<div class="container container--narrow reader">
    ${headBlock({
      number: surah.number,
      nameFa: surah.nameFa,
      nameAr: surah.nameAr,
      nameEn: surah.nameEn,
      revelation: surah.revelation,
      ayahCount: surah.ayahCount
    })}

    ${surah.basmala ? `<div class="basmala">${esc(surah.basmala)}</div>` : ''}

    <div class="reader-tools">
      <button class="btn btn--sm ${showAll ? 'btn--gold' : 'btn--soft'}" type="button"
              data-toggle-all aria-pressed="${showAll}">
        ${icon('type')} ${showAll ? 'پنهان کردن ترجمه' : 'نمایش ترجمه'}
      </button>
      <span class="reader-tools__sep"></span>
      <span class="reader-tools__group">
        <button class="iconbtn iconbtn--ghost" type="button" data-zoom="-1" aria-label="کوچک‌تر">${icon('minus')}</button>
        <span class="zoomlabel" data-zoom-label>${toFa(Math.round(scale * 100))}٪</span>
        <button class="iconbtn iconbtn--ghost" type="button" data-zoom="1" aria-label="بزرگ‌تر">${icon('plus')}</button>
      </span>
      <button class="btn btn--sm btn--soft" type="button" data-font-toggle>${icon('type')} ${esc(fontLabel)}</button>
      <span class="spacer"></span>
      <button class="btn btn--sm btn--ghost" type="button" data-jump>${icon('pin')} پرش به آیه</button>
      <span class="reader-tools__bar" data-readbar></span>
    </div>

    <div id="ayah-list">${ayahsHtml}</div>

    <div class="reader-nav">
      ${prev
        ? `<a class="reader-nav__card" href="?page=read&s=${prev.n}" data-nav>
            ${icon('chevronRight')}
            <span><span class="reader-nav__label">سورهٔ قبل</span><span class="reader-nav__name">${esc(prev.fa)}</span></span>
          </a>`
        : '<span></span>'}
      ${next
        ? `<a class="reader-nav__card reader-nav__card--next" href="?page=read&s=${next.n}" data-nav>
            <span><span class="reader-nav__label">سورهٔ بعد</span><span class="reader-nav__name">${esc(next.fa)}</span></span>
            ${icon('chevronLeft')}
          </a>`
        : '<span></span>'}
    </div>
  </div>`;

  const wrap = root.querySelector('.reader');
  const list = root.querySelector('#ayah-list');
  const ayahEls = Array.from(root.querySelectorAll('.ayah'));

  if (!wrap || !list) return;

  const setAyahTranslated = (element, on) => {
    element.classList.toggle('is-translated', on);
    element.querySelector('[data-ayah-toggle]')?.setAttribute('aria-pressed', String(on));
  };

  if (showAll) ayahEls.forEach((element) => element.classList.add('is-translated'));

  const scrollToAyah = (value, { instant = false } = {}) => {
    const element = root.querySelector(`.ayah[data-v="${value}"]`);
    if (!element) return;
    const topbar = document.getElementById('topbar');
    const tools = wrap.querySelector('.reader-tools');
    const offset = (topbar?.offsetHeight || 66) + (tools?.getBoundingClientRect().height || 0) + 14;
    const top = window.scrollY + element.getBoundingClientRect().top - offset;
    window.scrollTo({ top: Math.max(0, top), behavior: instant ? 'auto' : 'smooth' });
    element.classList.add('is-flash');
    window.setTimeout(() => element.classList.remove('is-flash'), 1900);
    saveProgress(surah.number, value);
  };

  wrap.querySelector('[data-toggle-all]')?.addEventListener('click', (event) => {
    const button = event.currentTarget;
    const nextState = !button.classList.contains('btn--gold');
    patchSettings({ showTranslation: nextState });
    ayahEls.forEach((element) => setAyahTranslated(element, nextState));
    button.classList.toggle('btn--gold', nextState);
    button.classList.toggle('btn--soft', !nextState);
    button.innerHTML = `${icon('type')} ${nextState ? 'پنهان کردن ترجمه' : 'نمایش ترجمه'}`;
    button.setAttribute('aria-pressed', String(nextState));
  });

  wrap.querySelectorAll('[data-zoom]').forEach((button) => {
    button.addEventListener('click', () => {
      const delta = Number(button.dataset.zoom);
      const current = getSettings().scale || 1;
      const nextScale = Math.round(clamp(current + delta * 0.1, 0.8, 1.8) * 10) / 10;
      patchSettings({ scale: nextScale });
      const label = wrap.querySelector('[data-zoom-label]');
      if (label) label.textContent = `${toFa(Math.round(nextScale * 100))}٪`;
    });
  });

  wrap.querySelector('[data-font-toggle]')?.addEventListener('click', (event) => {
    const button = event.currentTarget;
    const nextFont = getSettings().quranFont === 'scheherazade' ? 'amiri' : 'scheherazade';
    patchSettings({ quranFont: nextFont });
    button.innerHTML = `${icon('type')} ${nextFont === 'scheherazade' ? 'Scheherazade New' : 'Amiri Quran'}`;
  });

  const openJump = () => {
    closePopover();
    openSheet({
      title: 'پرش به آیه',
      html: `<form data-jump-form>
        <div class="field">
          <label class="field__label" for="jump-input">شمارهٔ آیه (۱ تا ${toFa(surah.ayahCount)})</label>
          <input class="input" id="jump-input" name="a" type="number" inputmode="numeric"
                 min="1" max="${surah.ayahCount}" value="${spyAyah || 1}" />
        </div>
        <button class="btn btn--gold btn--block" type="submit">${icon('pin')} برو به آیه</button>
      </form>`,
      onMount(element) {
        const form = element.querySelector('[data-jump-form]');
        const input = element.querySelector('#jump-input');
        window.setTimeout(() => input?.select?.(), 60);
        form?.addEventListener('submit', (event) => {
          event.preventDefault();
          const value = Number(input?.value);
          if (!Number.isInteger(value) || value < 1 || value > surah.ayahCount) {
            toast(`شمارهٔ آیه باید بین ۱ و ${toFa(surah.ayahCount)} باشد.`, 'warn');
            return;
          }
          closeSheet();
          scrollToAyah(value);
        });
      }
    });
  };

  wrap.querySelector('[data-jump]')?.addEventListener('click', openJump);

  wrap.addEventListener('click', async (event) => {
    const wordButton = event.target.closest('.w');
    if (wordButton && list.contains(wordButton)) {
      const ayahElement = wordButton.closest('.ayah');
      const ayah = surah.ayahs.find((item) => item.v === Number(ayahElement?.dataset.v));
      const wordIndex = Number(wordButton.dataset.i);
      const wordToken = ayah ? verseWords(ayah).find((token) => token.index === wordIndex) : null;
      if (ayah && wordToken) {
        ayahElement.querySelectorAll('.w.is-active').forEach((element) => element.classList.remove('is-active'));
        wordButton.classList.add('is-active');
        openWordPanel({
          surah,
          ayah,
          word: wordToken.text,
          wordIndex,
          anchor: wordButton,
          onSaved: () => wordButton.classList.add('has-meaning')
        });
      }
      return;
    }

    const toggle = event.target.closest('[data-ayah-toggle]');
    if (toggle) {
      const element = toggle.closest('.ayah');
      if (element) setAyahTranslated(element, !element.classList.contains('is-translated'));
      return;
    }

    const copyButton = event.target.closest('[data-ayah-copy]');
    if (copyButton) {
      const element = copyButton.closest('.ayah');
      const ayah = surah.ayahs.find((item) => item.v === Number(element?.dataset.v));
      if (!ayah) return;
      const payload = `${ayah.ar}\n\n${ayah.fa}\n\n${surah.nameFa} · آیهٔ ${toFa(ayah.v)}`;
      const ok = await copyText(payload);
      toast(ok ? 'آیه کپی شد.' : 'کپی ناموفق بود.', ok ? 'ok' : 'bad');
    }
  });

  /* ---- scroll spy + reading progress ---------------------------------- */

  let spyAyah = 0;
  let urlAyah = 0;
  let urlTimer = 0;
  let rafPending = false;
  /* تا رسیدن به آیهٔ ادامه، موقعیت خواندن بازنویسی نشود. */
  let restoring = Boolean(jumpTo);

  const onScroll = () => {
    if (rafPending) return;
    rafPending = true;
    window.requestAnimationFrame(() => {
      rafPending = false;

      const bar = wrap.querySelector('[data-readbar]');
      if (bar) {
        const rect = list.getBoundingClientRect();
        const total = Math.max(1, rect.height - window.innerHeight * 0.45);
        const progress = clamp((170 - rect.top) / total, 0, 1);
        bar.style.width = `${Math.round(progress * 100)}%`;
      }

      let current = 1;
      for (const element of ayahEls) {
        if (element.getBoundingClientRect().top <= 170) current = Number(element.dataset.v);
        else break;
      }
      if (current !== spyAyah) {
        spyAyah = current;
        if (!restoring) saveProgress(surah.number, current);
      }
      if (current !== urlAyah) {
        urlAyah = current;
        if (!urlTimer) {
          urlTimer = window.setTimeout(() => {
            urlTimer = 0;
            const target = `?page=read&s=${surah.number}&a=${urlAyah}`;
            if (window.location.search !== target) {
              try { window.history.replaceState(null, '', target); } catch { /* ignore */ }
            }
          }, 800);
        }
      }
    });
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  if (jumpTo) {
    window.setTimeout(() => scrollToAyah(jumpTo, { instant: true }), 60);
    window.setTimeout(() => {
      restoring = false;
      urlAyah = spyAyah;
    }, 420);
  }

  /* ---- pending save after sign-in ------------------------------------- */

  const offSession = onSession(async (session) => {
    if (!session || !pendingSave) return;
    const job = pendingSave;
    pendingSave = null;
    try {
      const row = await sb.saveMeaning({
        user_id: session.user.id,
        surah: job.surah,
        ayah: job.ayah,
        word_index: job.wordIndex,
        arabic: job.word,
        meaning: job.meaning,
        model: job.model
      });
      if (row) {
        cacheMeaning(row);
        toast('معنی ذخیره شد.', 'ok');
        job.onSaved?.();
      }
    } catch (error) {
      console.warn(error);
      toast('ذخیره در Supabase ناموفق بود.', 'warn');
    }
  });

  return () => {
    window.removeEventListener('scroll', onScroll);
    window.clearTimeout(urlTimer);
    closePopover();
    offSession?.();
    if (activeController) {
      try { activeController.abort(); } catch { /* ignore */ }
      activeController = null;
    }
  };
}

/* ---- missing content file --------------------------------------------- */

function renderUnavailable(root, manifest, number, meta) {
  const prev = manifest.find((entry) => entry.n === number - 1);
  const next = manifest.find((entry) => entry.n === number + 1);
  document.title = 'سوره در دسترس نیست';

  root.innerHTML = `<div class="container container--narrow reader">
    ${headBlock({
      number,
      nameFa: meta.fa,
      nameAr: meta.ar,
      nameEn: meta.en,
      revelation: meta.rev,
      ayahCount: meta.ayahs
    })}
    <div class="empty">
      <span class="empty__icon">${icon('info')}</span>
      <h2 class="empty__title">این سوره در این نسخه بارگذاری نشده است</h2>
      <p class="empty__text">
        فایل <span class="mono">content/${number}.json</span> پیدا نشد. پوشهٔ
        <span class="mono">content/</span> را با ۱۱۴ فایل کامل در مخزن قرار دهید؛
        فهرست سوره‌ها هم از همان فایل‌ها ساخته می‌شود.
      </p>
      <a class="btn btn--gold" href="?page=surahs" data-nav>${icon('layers')} فهرست سوره‌ها</a>
    </div>
    <div class="reader-nav">
      ${prev
        ? `<a class="reader-nav__card" href="?page=read&s=${prev.n}" data-nav>
            ${icon('chevronRight')}
            <span><span class="reader-nav__label">سورهٔ قبل</span><span class="reader-nav__name">${esc(prev.fa)}</span></span>
          </a>`
        : '<span></span>'}
      ${next
        ? `<a class="reader-nav__card reader-nav__card--next" href="?page=read&s=${next.n}" data-nav>
            <span><span class="reader-nav__label">سورهٔ بعد</span><span class="reader-nav__name">${esc(next.fa)}</span></span>
            ${icon('chevronLeft')}
          </a>`
        : '<span></span>'}
    </div>
  </div>`;
}

/* ---- word panel ------------------------------------------------------- */

function openWordPanel({ surah, ayah, word, wordIndex, anchor, onSaved }) {
  if (activeController) {
    try { activeController.abort(); } catch { /* ignore */ }
  }
  const controller = new AbortController();
  activeController = controller;

  const words = verseWords(ayah).map((token) => token.text);
  const cached = getCachedMeaning(surah.number, ayah.v, wordIndex);

  let current = cached
    ? { meaning: cached.meaning, model: cached.model, validated: true }
    : null;
  let savedRow = cached || null;

  const overlay = openPopover({
    anchor,
    prefer: anchor.closest('.ayah')?.classList.contains('is-translated') ? 'above' : 'below',
    html: `<div class="wordpanel">
      <div class="wordpanel__head">
        <span class="wordpanel__word">${esc(word)}</span>
        <span class="wordpanel__ref">${esc(surah.nameFa)} · ${toFa(ayah.v)}</span>
      </div>
      <div id="word-slot">${skeleton(2)}</div>
    </div>`,
    onClose() {
      try { controller.abort(); } catch { /* ignore */ }
    }
  });

  const slot = overlay?.querySelector('#word-slot');
  if (!slot) return;
  const setSlot = (html) => {
    if (!document.contains(slot)) return;
    slot.innerHTML = html;
    reflowPopover();
  };

  const renderResult = (result) => {
    const session = currentSession();
    const saved = Boolean(savedRow);

    setSlot(`<div class="wres">
        <span class="wres__meaning">${esc(result.meaning)}</span>
        <span class="wres__meta">
          <span class="wres__dot ${result.validated ? 'is-ok' : 'is-warn'}"
            title="${result.validated ? 'عیناً از ترجمهٔ مرجع' : 'در ترجمهٔ مرجع پیدا نشد'}"></span>
          <span class="wres__model">${esc(shortModel(result.model))}</span>
          ${result.validated ? '' : '<span class="wres__warn">بازبینی</span>'}
        </span>
      </div>
      <div class="wres__bar">
        <button class="wact" type="button" data-word-ref aria-label="ترجمهٔ آیه" title="ترجمهٔ آیه">${icon('book')}</button>
        <button class="wact" type="button" data-word-copy aria-label="کپی" title="کپی">${icon('copy')}</button>
        <button class="wact" type="button" data-word-redo aria-label="ترجمهٔ مجدد" title="ترجمهٔ مجدد">${icon('refresh')}</button>
        ${saved
          ? `<button class="wact wact--danger" type="button" data-word-delete aria-label="حذف" title="حذف">${icon('trash')}</button>`
          : session
            ? ''
            : `<button class="wact" type="button" data-word-signin aria-label="ذخیره" title="ذخیره">${icon('bookmark')}</button>`}
      </div>
      <p class="wres__ref" hidden>${esc(ayah.fa)}</p>`);
  };

  const persist = async (result) => {
    const session = currentSession();
    if (!session) return null;
    try {
      const row = await sb.saveMeaning({
        user_id: session.user.id,
        surah: surah.number,
        ayah: ayah.v,
        word_index: wordIndex,
        arabic: word,
        meaning: result.meaning,
        model: result.model
      });
      if (row) {
        cacheMeaning(row);
        onSaved?.();
      }
      return row;
    } catch (error) {
      console.warn(error);
      toast('ذخیره در Supabase ناموفق بود.', 'warn');
      return null;
    }
  };

  const run = async () => {
    if (!ai.getApiKey()) {
      setSlot(`<div class="wres__note">برای ترجمه، کلید OpenRouter را در تنظیمات وارد کنید.</div>
        <div class="wres__bar">
          <a class="wact" href="?page=settings" data-nav aria-label="تنظیمات" title="تنظیمات">${icon('key')}</a>
        </div>`);
      return;
    }

    const modelId = getSettings().model;
    if (!modelId) {
      setSlot(`<div class="wres__note">مدلی برای ترجمه انتخاب نشده است.</div>
        <div class="wres__bar">
          <a class="wact" href="?page=settings" data-nav aria-label="انتخاب مدل" title="انتخاب مدل">${icon('sparkles')}</a>
        </div>`);
      return;
    }

    setSlot(`<div class="wres__loader"><span class="loader"></span> در حال ترجمه…</div>`);

    try {
      await ensureModels();
      const modelRow = modelRows.find((row) => row.id === modelId) || null;
      const result = await ai.translateWord({
        surah,
        ayah,
        words,
        target: word,
        targetIndex: wordIndex,
        modelRow,
        modelId,
        signal: controller.signal
      });
      current = result;
      savedRow = await persist(result);
      renderResult(result);
    } catch (error) {
      if (error?.name === 'AbortError') return;
      setSlot(`<div class="wres__note is-bad">${esc(error?.message || 'خطای نامشخص')}</div>
        <div class="wres__bar">
          <button class="wact" type="button" data-word-redo aria-label="تلاش دوباره" title="تلاش دوباره">${icon('refresh')}</button>
        </div>`);
    }
  };

  slot.addEventListener('click', async (event) => {
    if (event.target.closest('[data-word-ref]')) {
      const ref = slot.querySelector('.wres__ref');
      if (ref) {
        ref.hidden = !ref.hidden;
        reflowPopover();
      }
      return;
    }

    if (event.target.closest('[data-word-copy]')) {
      const text = slot.querySelector('.wordresult__meaning')?.textContent?.trim() || '';
      const ok = await copyText(text);
      toast(ok ? 'معنی کپی شد.' : 'کپی ناموفق بود.', ok ? 'ok' : 'bad');
      return;
    }

    if (event.target.closest('[data-word-redo]')) {
      run();
      return;
    }

    if (event.target.closest('[data-word-signin]')) {
      if (current) {
        pendingSave = {
          surah: surah.number,
          ayah: ayah.v,
          wordIndex,
          word,
          meaning: current.meaning,
          model: current.model,
          onSaved
        };
      }
      openAuthSheet({ reason: 'با ورود، معنی این واژه در حساب شما ذخیره می‌شود.' });
      return;
    }

    const remove = event.target.closest('[data-word-delete]');
    if (remove) {
      if (!savedRow?.id) return;
      remove.disabled = true;
      try {
        await sb.deleteMeaning(savedRow.id);
        uncacheMeaning(surah.number, ayah.v, wordIndex);
        savedRow = null;
        toast('این معنی از ذخیره‌ها حذف شد.', 'ok');
        if (current) renderResult(current);
      } catch (error) {
        remove.disabled = false;
        toast(error?.message || 'حذف ناموفق بود.', 'bad');
      }
    }
  });

  if (cached) {
    renderResult(current);
  } else {
    run();
  }
}
