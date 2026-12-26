import { fetchSurah, readLastRead, writeLastRead, getToken } from '../data/quran.js';
import { toArabicDigits } from '../utils/digits.js';
import { initReveal } from '../effects/reveal.js';

const DIVIDER_SVG = `
<svg width="240" height="20" viewBox="0 0 240 20" fill="none" aria-hidden="true">
  <line x1="0" y1="10" x2="94" y2="10" stroke="#f2cf96" stroke-opacity=".3"/>
  <line x1="146" y1="10" x2="240" y2="10" stroke="#f2cf96" stroke-opacity=".3"/>
  <path d="M120 2 L123.2 7 L128 10 L123.2 13 L120 18 L116.8 13 L112 10 L116.8 7 Z" fill="#f2cf96" fill-opacity=".85"/>
  <circle cx="102" cy="10" r="1.6" fill="#f2cf96" fill-opacity=".5"/>
  <circle cx="138" cy="10" r="1.6" fill="#f2cf96" fill-opacity=".5"/>
  <circle cx="110" cy="10" r="1" fill="#7fe3ff" fill-opacity=".6"/>
  <circle cx="130" cy="10" r="1" fill="#7fe3ff" fill-opacity=".6"/>
</svg>`;

export const quranReaderView = {
  async mount(host, { surah, signal } = {}) {
    const num = Number(surah);
    if (!Number.isInteger(num) || num < 1 || num > 114) {
      host.innerHTML = '<main id="content"><div class="q-wrap"><div class="q-error">سوره یافت نشد</div></div></main>';
      return () => {};
    }

    const rail = document.getElementById('rail');
    if (rail) { rail.innerHTML = ''; rail.classList.remove('on'); }

    host.innerHTML = `
      <main id="content">
        <div class="q-wrap">
          <div class="q-loading">در حال بارگذاری…</div>
        </div>
      </main>`;

    let data, lastRead;
    try {
      [data, lastRead] = await Promise.all([fetchSurah(num, signal), readLastRead()]);
    } catch (e) {
      if (signal && signal.aborted) return () => {};
      host.innerHTML = '<main id="content"><div class="q-wrap"><div class="q-error">خطا در بارگذاری</div></div></main>';
      return () => {};
    }
    if (signal && signal.aborted) return () => {};

    document.title = `سوره ${data.name_fa}`;

    const wrap = host.querySelector('.q-wrap');
    wrap.innerHTML = `
      <div class="q-surah-head">
        <div class="q-surah-ar" dir="rtl">${data.name_ar}</div>
        <div class="q-surah-meta">سوره ${data.name_fa} · ${toArabicDigits(data.ayah_count)} آیه · ${data.revelation}</div>
      </div>
      <div class="q-ayahs"></div>
      <div class="q-surah-nav">
        ${num > 1 ? `<a class="q-pn" href="#/quran/${num - 1}">→ سوره قبلی</a>` : '<span></span>'}
        <a class="q-pn q-pn-list" href="#/quran">فهرست سوره‌ها</a>
        ${num < 114 ? `<a class="q-pn" href="#/quran/${num + 1}">سوره بعدی ←</a>` : '<span></span>'}
      </div>`;

    const list = wrap.querySelector('.q-ayahs');
    const ayahs = data.ayahs || [];

    ayahs.forEach(a => {
      const art = document.createElement('article');
      art.className = 'verse';
      art.id = 'a' + a.v;
      art.dataset.ayah = a.v;

      const head = document.createElement('div');
      head.className = 'verse-head';
      head.innerHTML = `<span class="medallion">${toArabicDigits(a.v)}</span>`;

      const ar = document.createElement('p');
      ar.className = 'arabic';
      ar.setAttribute('dir', 'rtl');
      ar.setAttribute('lang', 'ar');
      ar.textContent = a.ar;

      const divider = document.createElement('div');
      divider.className = 'divider';
      divider.innerHTML = DIVIDER_SVG;

      const fa = document.createElement('p');
      fa.className = 'persian';
      fa.setAttribute('dir', 'rtl');
      fa.setAttribute('lang', 'fa');
      fa.textContent = a.fa;

      art.append(head, ar, divider, fa);
      list.appendChild(art);
    });

    const verses = host.querySelectorAll('.verse');
    const cleanupReveal = initReveal(verses);

    if (lastRead && Number(lastRead.surah) === num && lastRead.ayah) {
      requestAnimationFrame(() => {
        const target = host.querySelector('#a' + Number(lastRead.ayah));
        if (target) target.scrollIntoView({ block: 'center' });
      });
    }

    let activeV = null;
    let pending = null;
    let timer = null;
    let lastWritten = '';

    const flush = () => {
      if (!pending || !getToken()) return;
      const key = `${pending.surah}:${pending.ayah}`;
      if (key === lastWritten) return;
      lastWritten = key;
      writeLastRead(pending.surah, pending.ayah);
    };

    let tick = false;
    const onScroll = () => {
      if (tick) return;
      tick = true;
      requestAnimationFrame(() => {
        tick = false;
        const mid = window.innerHeight * 0.46;
        let active = null;
        for (let i = 0; i < verses.length; i++) {
          const r = verses[i].getBoundingClientRect();
          if (r.top <= mid && r.bottom >= mid) { active = verses[i]; break; }
          if (r.top > mid) { active = verses[i - 1] || verses[0]; break; }
        }
        if (!active && verses.length) active = verses[verses.length - 1];
        const v = active ? Number(active.dataset.ayah) : null;
        if (v && v !== activeV) {
          activeV = v;
          pending = { surah: num, ayah: v };
          clearTimeout(timer);
          timer = setTimeout(flush, 1200);
        }
      });
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    const onHide = () => flush();
    window.addEventListener('pagehide', onHide);

    return () => {
      cleanupReveal();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pagehide', onHide);
      clearTimeout(timer);
      flush();
    };
  }
};
