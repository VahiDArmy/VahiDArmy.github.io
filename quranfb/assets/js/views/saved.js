/* =========================================================================
   saved.js — the user's saved word meanings (Supabase, per account)
   ========================================================================= */

import * as sb from '../supabase.js';
import { getManifest } from '../data.js';
import { normaliseEntry } from '../cards.js';
import { currentSession, openAuthSheet } from '../auth.js';
import { uncacheMeaning } from '../store.js';
import {
  esc,
  icon,
  toFa,
  toast,
  emptyState,
  skeleton,
  debounce
} from '../ui.js';

function shortModel(model) {
  if (!model) return '';
  const tail = String(model).split('/').pop() || String(model);
  return tail.replace(/:free$/, '');
}

function formatDate(value) {
  try {
    return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium' }).format(new Date(value));
  } catch {
    return '';
  }
}

export async function mountSaved(root, params, ctx) {
  document.title = 'کلمات ذخیره‌شده · قرآن کریم';

  const manifest = (await getManifest()).map(normaliseEntry).filter(Boolean);
  const byNumber = new Map(manifest.map((entry) => [entry.n, entry]));

  root.innerHTML = `<div class="container container--narrow">
    <div class="section__head" style="margin-top:clamp(20px,4vw,40px)">
      <div>
        <div class="section__eyebrow">کتابخانهٔ من</div>
        <h1 class="section__title">کلمات ذخیره‌شده <small id="saved-count"></small></h1>
      </div>
      <a class="section__link" href="?page=surahs" data-nav>${icon('book')} سوره‌ها</a>
    </div>

    <div class="panel">
      <div style="position:relative">
        ${icon('search', 'search-inline')}
        <input class="input" id="saved-search" type="search" autocomplete="off"
               placeholder="جستجو در واژه، معنی یا سوره…"
               aria-label="جستجو در کلمات ذخیره‌شده" style="padding-inline-start:40px" />
      </div>
      <div class="filters mt-2" id="saved-stats"></div>
    </div>

    <div id="saved-list">${skeleton(4)}</div>
  </div>`;

  const listEl = root.querySelector('#saved-list');
  const countEl = root.querySelector('#saved-count');
  const statsEl = root.querySelector('#saved-stats');
  const searchEl = root.querySelector('#saved-search');

  if (!sb.hasCredentials()) {
    listEl.innerHTML = emptyState({
      iconName: 'key',
      title: 'Supabase تنظیم نشده است',
      text: 'برای ذخیره و مرور معانی، نشانی پروژه و کلید قابل‌انتشار را در تنظیمات وارد کنید.',
      action: '<a class="btn btn--gold" href="?page=settings" data-nav>رفتن به تنظیمات</a>'
    });
    return;
  }

  const session = currentSession();
  if (!session) {
    listEl.innerHTML = emptyState({
      iconName: 'bookmark',
      title: 'برای دیدن ذخیره‌ها وارد شوید',
      text: 'معانی ذخیره‌شده به حساب شما تعلق دارند؛ با ایمیل وارد شوید تا اینجا دیده شوند.',
      action: '<button class="btn btn--gold" type="button" data-signin>ورود با ایمیل</button>'
    });
    listEl.querySelector('[data-signin]')?.addEventListener('click', () => {
      openAuthSheet({ reason: 'برای دیدن کلمات ذخیره‌شده وارد شوید.' });
    });
    return;
  }

  let rows = [];
  let query = '';

  const matches = (row) => {
    if (!query) return true;
    const entry = byNumber.get(Number(row.surah));
    const haystack = [
      row.arabic,
      row.meaning,
      row.model,
      entry?.fa,
      entry?.en,
      toFa(row.surah),
      toFa(row.ayah)
    ].join(' ').toLowerCase();
    return haystack.includes(query);
  };

  const draw = () => {
    const filtered = rows.filter(matches);
    countEl.textContent = rows.length ? `· ${toFa(rows.length)} واژه` : '';

    const surahs = new Set(rows.map((row) => Number(row.surah)));
    const models = new Set(rows.map((row) => row.model).filter(Boolean));
    statsEl.innerHTML = rows.length
      ? `<span class="tag">${icon('bookmark')} ${toFa(rows.length)} معنی</span>
         <span class="tag">${icon('book')} ${toFa(surahs.size)} سوره</span>
         <span class="tag">${icon('sparkles')} ${toFa(models.size)} مدل</span>`
      : '';

    if (!rows.length) {
      listEl.innerHTML = emptyState({
        iconName: 'bookmark',
        title: 'هنوز چیزی ذخیره نکرده‌اید',
        text: 'در خواندن سوره، روی یک واژهٔ عربی بزنید؛ معنی آن در بافت آیه ساخته و به اینجا افزوده می‌شود.',
        action: '<a class="btn btn--gold" href="?page=read&s=1" data-nav>شروع از فاتحه</a>'
      });
      return;
    }

    if (!filtered.length) {
      listEl.innerHTML = emptyState({
        iconName: 'search',
        title: 'نتیجه‌ای پیدا نشد',
        text: 'واژهٔ دیگری را جستجو کنید یا جستجو را پاک کنید.'
      });
      return;
    }

    listEl.innerHTML = filtered
      .map((row) => {
        const entry = byNumber.get(Number(row.surah));
        const surahName = entry?.fa || `سورهٔ ${toFa(row.surah)}`;
        return `<div class="savedrow" data-id="${esc(row.id)}" data-s="${row.surah}" data-a="${row.ayah}" data-w="${row.word_index}">
          <div>
            <div class="savedrow__ar">${esc(row.arabic)}</div>
            <div class="savedrow__meaning">${esc(row.meaning)}</div>
            <div class="savedrow__meta">
              <span class="tag tag--gold">${esc(surahName)} · ${toFa(row.ayah)}</span>
              <span>${icon('sparkles')} ${esc(shortModel(row.model))}</span>
              <span>${formatDate(row.created_at)}</span>
            </div>
          </div>
          <div class="savedrow__actions">
            <a class="iconbtn iconbtn--ghost" href="?page=read&s=${row.surah}&a=${row.ayah}"
               data-nav aria-label="رفتن به آیه" title="رفتن به آیه">${icon('arrowLeft')}</a>
            <button class="iconbtn iconbtn--ghost" type="button" data-delete
                    aria-label="حذف" title="حذف">${icon('trash')}</button>
          </div>
        </div>`;
      })
      .join('');
  };

  try {
    rows = await sb.fetchMeanings();
  } catch (error) {
    listEl.innerHTML = emptyState({
      iconName: 'info',
      title: 'ذخیره‌ها خوانده نشد',
      text: error?.message || 'خطا در خواندن از Supabase',
      action: '<button class="btn btn--ghost" type="button" data-retry>تلاش دوباره</button>'
    });
    listEl.querySelector('[data-retry]')?.addEventListener('click', () => mountSaved(root, params, ctx));
    return;
  }

  draw();

  searchEl?.addEventListener('input', debounce(() => {
    query = searchEl.value.trim().toLowerCase();
    draw();
  }, 150));

  listEl.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-delete]');
    if (!button) return;

    if (button.dataset.confirm !== '1') {
      button.dataset.confirm = '1';
      button.innerHTML = icon('check');
      button.style.color = 'var(--bad)';
      window.setTimeout(() => {
        if (!document.contains(button)) return;
        button.dataset.confirm = '';
        button.innerHTML = icon('trash');
        button.style.color = '';
      }, 4000);
      toast('برای حذف، دوباره بزنید.', 'warn', 2200);
      return;
    }

    const row = button.closest('.savedrow');
    const id = row?.dataset.id;
    if (!id) return;
    button.disabled = true;
    try {
      await sb.deleteMeaning(id);
      uncacheMeaning(Number(row.dataset.s), Number(row.dataset.a), Number(row.dataset.w));
      rows = rows.filter((item) => item.id !== id);
      draw();
      toast('معنی حذف شد.', 'ok');
    } catch (error) {
      button.disabled = false;
      toast(error?.message || 'حذف ناموفق بود.', 'bad');
    }
  });
}
