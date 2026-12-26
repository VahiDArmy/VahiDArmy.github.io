import { fetchSurahs, readLastRead, getToken, setToken } from '../data/quran.js';
import { toArabicDigits } from '../utils/digits.js';

const norm = (s) => String(s || '')
  .replace(/[يى]/g, 'ی')
  .replace(/ك/g, 'ک')
  .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
  .replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
  .toLowerCase();

export const quranListView = {
  async mount(host, { signal } = {}) {
    document.title = 'قرآن کریم';
    const rail = document.getElementById('rail');
    if (rail) { rail.innerHTML = ''; rail.classList.remove('on'); }

    host.innerHTML = `
      <main id="content">
        <div class="q-wrap">
          <div class="q-loading">در حال بارگذاری…</div>
        </div>
      </main>`;

    let surahs, lastRead;
    try {
      [surahs, lastRead] = await Promise.all([fetchSurahs(signal), readLastRead()]);
    } catch (e) {
      if (signal && signal.aborted) return () => {};
      host.innerHTML = `<main id="content"><div class="q-wrap"><div class="q-error">خطا در بارگذاری</div></div></main>`;
      return () => {};
    }
    if (signal && signal.aborted) return () => {};

    const wrap = host.querySelector('.q-wrap');

    const renderPage = () => {
      let tokenOn = !!getToken();
      let editing = false;

      const lastSurah = lastRead && surahs.find(s => s.number === Number(lastRead.surah));

      wrap.innerHTML = `
        <div class="q-head">
          <div class="q-title" dir="rtl">قرآن کریم</div>
          <div class="q-sub">${toArabicDigits(surahs.length)} سوره</div>
        </div>
        <div class="q-tools">
          <input class="q-search" type="search" placeholder="جستجوی سوره…" />
        </div>
        ${lastRead && lastSurah ? `
        <div class="q-continue">
          <a class="cont-chip" href="#/quran/${lastRead.surah}">
            <span class="cont-label">ادامه</span>
            <span>سوره ${lastSurah.name_fa} · آیه ${toArabicDigits(lastRead.ayah)}</span>
            <span class="cont-arrow" aria-hidden="true">←</span>
          </a>
        </div>` : ''}
        <div class="q-list"></div>
        <div class="q-foot">
          <div class="q-token"></div>
        </div>`;

      const listEl = wrap.querySelector('.q-list');
      const searchEl = wrap.querySelector('.q-search');
      const tokenEl = wrap.querySelector('.q-token');

      const drawList = (query) => {
        const q = norm(query);
        const items = !q ? surahs : surahs.filter(s =>
          norm(s.number).includes(q) ||
          norm(s.name_fa).includes(q) ||
          norm(s.name_ar).includes(q) ||
          norm(s.name_en).includes(q)
        );
        listEl.innerHTML = '';
        items.forEach(s => {
          const a = document.createElement('a');
          a.className = 'srow';
          a.href = '#/quran/' + s.number;
          a.innerHTML = `
            <span class="srow-num">${toArabicDigits(s.number)}</span>
            <span class="srow-main">
              <span class="srow-ar" dir="rtl">${s.name_ar}</span>
              <span class="srow-meta">${s.name_fa} · ${toArabicDigits(s.ayah_count)} آیه · ${s.revelation}</span>
            </span>`;
          listEl.appendChild(a);
        });
        if (!items.length) {
          listEl.innerHTML = '<div class="q-error">یافت نشد</div>';
        }
      };

      searchEl.addEventListener('input', () => drawList(searchEl.value));
      drawList('');

      const drawToken = () => {
        tokenOn = !!getToken();
        if (!editing) {
          tokenEl.innerHTML = tokenOn
            ? `<span class="tok-ok">ذخیره آخرین مطالعه فعال است</span>
               <button class="tok-btn" data-act="edit">تغییر توکن</button>
               <button class="tok-btn tok-cancel" data-act="clear">حذف</button>`
            : `<span>برای ذخیره آخرین مطالعه، توکن گیت‌هاب را وارد کنید</span>
               <button class="tok-btn" data-act="edit">تنظیم توکن</button>`;
        } else {
          tokenEl.innerHTML = `
            <input class="tok-input" type="password" placeholder="GitHub PAT" value="${getToken() ? '' : ''}" />
            <button class="tok-btn" data-act="save">ذخیره</button>
            <button class="tok-btn tok-cancel" data-act="cancel">انصراف</button>`;
        }
      };

      tokenEl.addEventListener('click', (e) => {
        const b = e.target.closest('[data-act]');
        if (!b) return;
        const act = b.dataset.act;
        if (act === 'edit') {
          editing = true;
          drawToken();
          const inp = tokenEl.querySelector('.tok-input');
          if (inp) inp.focus();
        } else if (act === 'cancel') {
          editing = false;
          drawToken();
        } else if (act === 'save') {
          const inp = tokenEl.querySelector('.tok-input');
          if (inp) setToken(inp.value);
          editing = false;
          drawToken();
        } else if (act === 'clear') {
          setToken('');
          editing = false;
          drawToken();
        }
      });

      drawToken();
    };

    renderPage();
    return () => {};
  }
};
