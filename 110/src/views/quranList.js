import {
  getSurahs,
  getLocalLastRead,
  syncLastReadOnLoad
} from '../data/quran.js';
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
    if (rail) {
      rail.innerHTML = '';
      rail.classList.remove('on');
    }

    const surahs = getSurahs();
    let lastRead = getLocalLastRead();

    host.innerHTML = `
      <main id="content">
        <div class="q-wrap">
          <div class="q-head">
            <div class="q-title" dir="rtl">قرآن کریم</div>
            <div class="q-sub">${toArabicDigits(surahs.length)} سوره</div>
          </div>
          <div class="q-tools">
            <input class="q-search" type="search" placeholder="جستجوی سوره…" />
          </div>
          <div class="q-continue-slot"></div>
          <div class="q-list"></div>
          <div class="q-foot">
            تنظیمات کلیدها و مدل از دکمه «تنظیمات» در بالای صفحه در دسترس است.
          </div>
        </div>
      </main>`;

    const wrap = host.querySelector('.q-wrap');
    const listEl = wrap.querySelector('.q-list');
    const searchEl = wrap.querySelector('.q-search');
    const contSlot = wrap.querySelector('.q-continue-slot');

    const drawList = (query) => {
      const q = norm(query);
      const items = !q ? surahs : surahs.filter(s =>
        norm(s.number).includes(q) ||
        norm(s.name_fa).includes(q) ||
        norm(s.name_ar).includes(q) ||
        norm(s.name_en).includes(q) ||
        norm(s.revelation).includes(q)
      );

      listEl.innerHTML = '';
      const frag = document.createDocumentFragment();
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
        frag.appendChild(a);
      });
      listEl.appendChild(frag);

      if (!items.length) {
        listEl.innerHTML = '<div class="q-error">یافت نشد</div>';
      }
    };

    const drawContinue = (lr) => {
      if (!lr || !lr.surah || !lr.ayah) {
        contSlot.innerHTML = '';
        return;
      }
      const meta = surahs.find(s => s.number === Number(lr.surah));
      if (!meta) {
        contSlot.innerHTML = '';
        return;
      }
      contSlot.innerHTML = `
        <div class="q-continue">
          <a class="cont-chip" href="#/quran/${lr.surah}/${lr.ayah}">
            <span class="cont-label">آخرین آیه</span>
            <span>سوره ${meta.name_fa} · آیه ${toArabicDigits(lr.ayah)}</span>
            <span class="cont-arrow" aria-hidden="true">←</span>
          </a>
        </div>`;
    };

    searchEl.addEventListener('input', () => drawList(searchEl.value));

    drawList('');
    drawContinue(lastRead);

    syncLastReadOnLoad().then(lr => {
      if (signal && signal.aborted) return;
      if (lr && (!lastRead || lr.surah !== lastRead.surah || lr.ayah !== lastRead.ayah)) {
        lastRead = lr;
        drawContinue(lastRead);
      }
    }).catch(() => {});

    return () => {};
  }
};
