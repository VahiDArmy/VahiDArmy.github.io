import {
  getSurahs,
  getLocalLastRead,
  syncLastReadOnLoad,
  getToken,
  setToken,
  getOpenRouterKey,
  setOpenRouterKey,
  getOpenRouterModel,
  setOpenRouterModel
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
            <div class="q-token" data-slot="gh"></div>
            <div class="q-token" data-slot="or"></div>
          </div>
        </div>
      </main>`;

    const wrap = host.querySelector('.q-wrap');
    const listEl = wrap.querySelector('.q-list');
    const searchEl = wrap.querySelector('.q-search');
    const contSlot = wrap.querySelector('.q-continue-slot');
    const ghEl = wrap.querySelector('[data-slot="gh"]');
    const orEl = wrap.querySelector('[data-slot="or"]');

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
            <span class="cont-label">ادامه</span>
            <span>سوره ${meta.name_fa} · آیه ${toArabicDigits(lr.ayah)}</span>
            <span class="cont-arrow" aria-hidden="true">←</span>
          </a>
        </div>`;
    };

    let editingGh = false;
    let editingOr = false;

    const drawGh = () => {
      const on = !!getToken();
      if (!editingGh) {
        ghEl.innerHTML = on
          ? `<span class="tok-ok">توکن گیت‌هاب فعال است</span>
             <button class="tok-btn" type="button" data-gh="edit">تغییر</button>
             <button class="tok-btn tok-cancel" type="button" data-gh="clear">حذف</button>`
          : `<span>توکن گیت‌هاب برای ذخیره آخرین مطالعه و معانی کلمات</span>
             <button class="tok-btn" type="button" data-gh="edit">تنظیم</button>`;
      } else {
        ghEl.innerHTML = `
          <input class="tok-input" type="password" placeholder="GitHub PAT" />
          <button class="tok-btn" type="button" data-gh="save">ذخیره</button>
          <button class="tok-btn tok-cancel" type="button" data-gh="cancel">انصراف</button>`;
      }
    };

    const drawOr = () => {
      const on = !!getOpenRouterKey();
      if (!editingOr) {
        orEl.innerHTML = on
          ? `<span class="tok-ok">کلید OpenRouter فعال است (${getOpenRouterModel()})</span>
             <button class="tok-btn" type="button" data-or="edit">تغییر</button>
             <button class="tok-btn tok-cancel" type="button" data-or="clear">حذف</button>`
          : `<span>کلید OpenRouter برای تولید معانی کلمات</span>
             <button class="tok-btn" type="button" data-or="edit">تنظیم</button>`;
      } else {
        orEl.innerHTML = `
          <input class="tok-input" type="password" placeholder="OpenRouter API Key" />
          <input class="tok-input" type="text" placeholder="مدل" value="${getOpenRouterModel()}" />
          <button class="tok-btn" type="button" data-or="save">ذخیره</button>
          <button class="tok-btn tok-cancel" type="button" data-or="cancel">انصراف</button>`;
      }
    };

    ghEl.addEventListener('click', (e) => {
      const b = e.target.closest('[data-gh]');
      if (!b) return;
      const act = b.dataset.gh;
      if (act === 'edit') {
        editingGh = true;
        drawGh();
        const inp = ghEl.querySelector('input');
        if (inp) inp.focus();
      } else if (act === 'cancel') {
        editingGh = false;
        drawGh();
      } else if (act === 'save') {
        const inp = ghEl.querySelector('input');
        if (inp) setToken(inp.value);
        editingGh = false;
        drawGh();
      } else if (act === 'clear') {
        setToken('');
        editingGh = false;
        drawGh();
      }
    });

    orEl.addEventListener('click', (e) => {
      const b = e.target.closest('[data-or]');
      if (!b) return;
      const act = b.dataset.or;
      if (act === 'edit') {
        editingOr = true;
        drawOr();
        const inp = orEl.querySelector('input[type="password"]');
        if (inp) inp.focus();
      } else if (act === 'cancel') {
        editingOr = false;
        drawOr();
      } else if (act === 'save') {
        const inputs = orEl.querySelectorAll('input');
        if (inputs[0]) setOpenRouterKey(inputs[0].value);
        if (inputs[1]) setOpenRouterModel(inputs[1].value);
        editingOr = false;
        drawOr();
      } else if (act === 'clear') {
        setOpenRouterKey('');
        editingOr = false;
        drawOr();
      }
    });

    searchEl.addEventListener('input', () => drawList(searchEl.value));

    drawList('');
    drawContinue(lastRead);
    drawGh();
    drawOr();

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
