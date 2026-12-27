import {
  fetchSurah,
  getSurahMeta,
  fetchWbw,
  generateWbwVerseByVerse,
  generateWbwForSingleAyah,
  countValidWbwAyahs,
  saveLocalWbw,
  saveWbwToGitHub,
  tokenizeArabic,
  getOpenRouterKey,
  setOpenRouterKey,
  getOpenRouterModel,
  setOpenRouterModel,
  getLocalLastRead,
  syncLastReadOnLoad,
  saveLastRead,
  flushLastReadWrite,
  getFontScale,
  setFontScale
} from '../data/quran.js';
import { toArabicDigits } from '../utils/digits.js';
import { initReveal } from '../effects/reveal.js';
import { initHotWords } from '../effects/hotWords.js';
import { initRail } from '../components/rail.js';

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

function isGlossText(g) {
  const s = String(g || '').trim();
  return s && s !== '—' && s !== '-' && s !== 'ـ';
}

function applyPlainArabic(art, a) {
  const arEl = art.querySelector('.arabic');
  if (!arEl) return;
  arEl.textContent = a.ar;
  const oldWbw = art.querySelector('.q-wbw-line');
  if (oldWbw) oldWbw.remove();
}

function applyWbwToAyah(art, a, glosses) {
  const arEl = art.querySelector('.arabic');
  if (!arEl) return;

  let faEl = art.querySelector('.q-fluent');
  if (!faEl) {
    faEl = art.querySelector('.persian');
    if (faEl) faEl.classList.add('q-fluent');
  }

  const tokens = tokenizeArabic(a.ar);
  const valid = Array.isArray(glosses) && glosses.length === tokens.length;

  if (!valid) {
    applyPlainArabic(art, a);
    return;
  }

  arEl.innerHTML = '';
  tokens.forEach((tok, wi) => {
    const s = document.createElement('span');
    s.className = 'w';
    s.style.setProperty('--i', wi);
    s.dataset.i = wi;
    const g = String(glosses[wi] || '').trim();
    if (isGlossText(g)) {
      s.dataset.fa = g;
    } else {
      s.classList.add('no-fa');
    }
    s.textContent = tok + (wi < tokens.length - 1 ? ' ' : '');
    arEl.appendChild(s);
  });

  let wbwLine = art.querySelector('.q-wbw-line');
  if (!wbwLine) {
    wbwLine = document.createElement('p');
    wbwLine.className = 'persian q-wbw-line';
    wbwLine.setAttribute('dir', 'rtl');
    wbwLine.setAttribute('lang', 'fa');
    if (faEl) art.insertBefore(wbwLine, faEl);
    else art.appendChild(wbwLine);
  }

  wbwLine.innerHTML = '';
  tokens.forEach((tok, wi) => {
    const g = String(glosses[wi] || '').trim();
    if (!isGlossText(g)) return;
    const sp = document.createElement('span');
    sp.className = 'pw';
    sp.dataset.i = wi;
    sp.textContent = g;
    wbwLine.appendChild(sp);
    wbwLine.appendChild(document.createTextNode(' '));
  });
}

function setInlineStatus(art, msg, kind) {
  if (!art) return;
  let el = art.querySelector('.ayah-inline-status');
  if (!el) {
    el = document.createElement('div');
    el.className = 'ayah-inline-status';
    el.style.cssText = 'display:none;margin:10px auto 0;padding:6px 10px;border-radius:8px;font-size:.70rem;line-height:1.8;text-align:center;max-width:94%;direction:rtl;word-break:break-word;';
    art.appendChild(el);
  }
  if (!msg) {
    el.style.display = 'none';
    el.textContent = '';
    return;
  }
  el.style.display = 'block';
  el.textContent = msg;
  if (kind === 'error') {
    el.style.color = '#ffb3c6';
    el.style.background = 'rgba(255,90,120,.10)';
    el.style.border = '1px solid rgba(255,120,150,.35)';
  } else if (kind === 'ok') {
    el.style.color = '#f2cf96';
    el.style.background = 'rgba(242,207,150,.08)';
    el.style.border = '1px solid rgba(242,207,150,.25)';
  } else {
    el.style.color = 'var(--muted)';
    el.style.background = 'rgba(10,12,26,.55)';
    el.style.border = '1px solid rgba(242,207,150,.14)';
  }
}

export const quranReaderView = {
  async mount(host, { surah, ayah, signal } = {}) {
    const num = Number(surah);
    const meta = getSurahMeta(num);

    if (!Number.isInteger(num) || num < 1 || num > 114 || !meta) {
      host.innerHTML = '<main id="content"><div class="q-wrap"><div class="q-error">سوره یافت نشد</div></div></main>';
      return () => {};
    }

    const rail = document.getElementById('rail');
    if (rail) {
      rail.innerHTML = '';
      rail.classList.remove('on');
    }

    document.title = `سوره ${meta.name_fa}`;
    const initialScale = getFontScale();

    host.innerHTML = `
      <main id="content">
        <div class="q-wrap" style="--q-scale:${initialScale}">
          <div class="q-surah-head">
            <div class="q-surah-ar" dir="rtl">${meta.name_ar}</div>
            <div class="q-surah-meta">سوره ${meta.name_fa} · ${toArabicDigits(meta.ayah_count)} آیه · ${meta.revelation} · ${meta.name_en}</div>
            <div class="q-reader-bar">
              <span class="q-pos"></span>
              <span class="q-fs">
                <button type="button" class="q-fs-btn" data-fs="-1" title="کوچک‌تر">−</button>
                <button type="button" class="q-fs-btn" data-fs="1" title="بزرگ‌تر">+</button>
              </span>
              <button type="button" class="q-gen-btn" data-gen hidden></button>
              <button type="button" class="q-fs-btn" data-or-toggle title="تنظیم کلید و مدل" style="width:auto;padding:0 10px;font-size:.68rem;">کلید/مدل</button>
              <span data-or-inline style="display:none;align-items:center;gap:6px;flex-wrap:wrap;justify-content:center;width:100%;margin-top:6px;">
                <input class="tok-input" type="password" data-or-input placeholder="OpenRouter API Key" style="min-width:180px;padding:6px 12px;font-size:.72rem;" />
                <input class="tok-input" type="text" data-model-input placeholder="مدل" style="min-width:220px;padding:6px 12px;font-size:.72rem;" />
                <button type="button" class="tok-btn" data-or-save>ذخیره</button>
                <button type="button" class="tok-btn tok-cancel" data-or-cancel>بستن</button>
              </span>
            </div>
          </div>
          <div class="q-loading">در حال بارگذاری…</div>
          <div class="q-ayahs"></div>
          <div class="q-surah-nav">
            ${num > 1 ? `<a class="q-pn" href="#/quran/${num - 1}">→ سوره قبلی</a>` : '<span></span>'}
            <a class="q-pn q-pn-list" href="#/quran">فهرست سوره‌ها</a>
            ${num < 114 ? `<a class="q-pn" href="#/quran/${num + 1}">سوره بعدی ←</a>` : '<span></span>'}
          </div>
        </div>
      </main>`;

    const wrap = host.querySelector('.q-wrap');
    const list = wrap.querySelector('.q-ayahs');
    const loadingEl = wrap.querySelector('.q-loading');
    const posEl = wrap.querySelector('.q-pos');
    const fsGroup = wrap.querySelector('.q-fs');
    const genBtn = wrap.querySelector('[data-gen]');
    const orToggle = wrap.querySelector('[data-or-toggle]');
    const orInline = wrap.querySelector('[data-or-inline]');
    const orInput = wrap.querySelector('[data-or-input]');
    const modelInput = wrap.querySelector('[data-model-input]');
    const orSave = wrap.querySelector('[data-or-save]');
    const orCancel = wrap.querySelector('[data-or-cancel]');

    let data;
    try {
      data = await fetchSurah(num, signal);
    } catch (e) {
      if (signal && signal.aborted) return () => {};
      loadingEl.textContent = 'خطا در بارگذاری: ' + (e && e.message ? e.message : String(e));
      return () => {};
    }
    if (signal && signal.aborted) return () => {};

    loadingEl.remove();
    const ayahs = data.ayahs || [];
    const total = ayahs.length;

    let wbw = null;
    try {
      wbw = await fetchWbw(num, data, signal);
    } catch (e) {
      if (e && e.name === 'AbortError') return () => {};
    }
    if (signal && signal.aborted) return () => {};

    let currentWbw = wbw && wbw.ayahs ? wbw : { number: num, ayahs: {} };

    const frag = document.createDocumentFragment();
    ayahs.forEach(a => {
      const art = document.createElement('article');
      art.className = 'verse q-ayah';
      art.id = 'a' + a.v;
      art.dataset.ayah = a.v;

      const head = document.createElement('div');
      head.className = 'verse-head';
      head.style.gap = '10px';
      head.style.alignItems = 'center';
      head.innerHTML = `
        <span class="medallion" title="کپی لینک آیه">${toArabicDigits(a.v)}</span>
        <button type="button" class="q-fs-btn" data-ayah-gen="${a.v}" title="تولید یا حذف معانی این آیه" style="width:auto;border-radius:100px;padding:0 10px;font-size:.68rem;height:24px;">معانی</button>
      `;

      const ar = document.createElement('p');
      ar.className = 'arabic';
      ar.setAttribute('dir', 'rtl');
      ar.setAttribute('lang', 'ar');
      ar.textContent = a.ar;

      const divider = document.createElement('div');
      divider.className = 'divider';
      divider.innerHTML = DIVIDER_SVG;

      const fa = document.createElement('p');
      fa.className = 'persian q-fluent';
      fa.setAttribute('dir', 'rtl');
      fa.setAttribute('lang', 'fa');
      fa.textContent = a.fa;

      art.append(head, ar, divider, fa);
      frag.appendChild(art);
    });
    list.appendChild(frag);

    const updateAyahButton = (v, hasWbw) => {
      const btn = list.querySelector(`[data-ayah-gen="${v}"]`);
      if (!btn) return;
      if (hasWbw) {
        btn.textContent = '✓';
        btn.title = 'حذف/رد کردن معانی این آیه (بازگشت به متن ساده)';
        btn.disabled = false;
        btn.style.opacity = '.85';
      } else {
        btn.textContent = 'معانی';
        btn.title = 'تولید معانی فقط برای این آیه';
        btn.disabled = false;
        btn.style.opacity = '1';
      }
    };

    const applyOneAyah = (a, glosses) => {
      const art = list.querySelector('#a' + a.v);
      if (!art) return;
      if (Array.isArray(glosses) && glosses.length === tokenizeArabic(a.ar).length) {
        applyWbwToAyah(art, a, glosses);
        updateAyahButton(a.v, true);
      } else {
        applyPlainArabic(art, a);
        updateAyahButton(a.v, false);
      }
    };

    const applyAllWbw = (wbwData) => {
      ayahs.forEach(a => {
        const g = wbwData && wbwData.ayahs ? wbwData.ayahs[String(a.v)] : null;
        applyOneAyah(a, g);
      });
    };

    applyAllWbw(currentWbw);

    const verses = wrap.querySelectorAll('.verse');
    const cleanupReveal = initReveal(verses);
    const cleanupHot = initHotWords(wrap);
    const cleanupRail = initRail(verses, { prefix: 'آیه' });

    const toast = document.createElement('div');
    toast.className = 'q-toast';
    document.body.appendChild(toast);
    let toastTimer = null;
    const showToast = (msg, ms = 2400) => {
      toast.textContent = msg;
      toast.classList.add('on');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove('on'), ms);
    };

    const fixedStatus = document.createElement('div');
    fixedStatus.style.cssText = 'position:fixed;top:56px;left:50%;transform:translateX(-50%);z-index:95;max-width:min(92vw,720px);display:none;align-items:flex-start;gap:10px;padding:10px 14px;border-radius:12px;font-size:.74rem;line-height:1.85;direction:rtl;text-align:center;box-shadow:0 10px 30px rgba(0,0,0,.55);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);';
    const fixedStatusText = document.createElement('span');
    fixedStatusText.style.cssText = 'flex:1;word-break:break-word;';
    const fixedStatusClose = document.createElement('button');
    fixedStatusClose.type = 'button';
    fixedStatusClose.textContent = '×';
    fixedStatusClose.setAttribute('aria-label', 'بستن');
    fixedStatusClose.style.cssText = 'background:none;border:0;color:inherit;font-size:1.05rem;line-height:1;cursor:pointer;opacity:.7;padding:0 2px;flex:0 0 auto;';
    fixedStatus.append(fixedStatusText, fixedStatusClose);
    document.body.appendChild(fixedStatus);

    let fixedTimer = null;
    const hideFixedStatus = () => {
      clearTimeout(fixedTimer);
      fixedStatus.style.display = 'none';
    };
    fixedStatusClose.addEventListener('click', hideFixedStatus);

    const showFixedStatus = (msg, isError = false, autoHideMs = 0) => {
      clearTimeout(fixedTimer);
      fixedStatus.style.display = 'flex';
      fixedStatusText.textContent = msg;
      if (isError) {
        fixedStatusText.style.color = '#ffb3c6';
        fixedStatus.style.background = 'rgba(30,10,18,.94)';
        fixedStatus.style.border = '1px solid rgba(255,120,150,.45)';
      } else {
        fixedStatusText.style.color = '#f4ecdd';
        fixedStatus.style.background = 'rgba(10,12,26,.92)';
        fixedStatus.style.border = '1px solid rgba(242,207,150,.28)';
      }
      if (autoHideMs > 0) {
        fixedTimer = setTimeout(() => {
          fixedStatus.style.display = 'none';
        }, autoHideMs);
      }
    };

    const persistWbw = async () => {
      saveLocalWbw(num, currentWbw);
      let ghOk = false;
      try { ghOk = await saveWbwToGitHub(num, currentWbw); } catch {}
      return ghOk;
    };

    const openConfig = () => {
      orInline.style.display = 'inline-flex';
      orInput.value = '';
      modelInput.value = getOpenRouterModel();
    };

    const updateGenBtn = () => {
      genBtn.hidden = false;
      const done = countValidWbwAyahs(data, currentWbw);
      if (done === total && total > 0) {
        genBtn.disabled = true;
        genBtn.classList.add('on');
        genBtn.textContent = '✓ معانی همه آیات';
      } else if (done > 0) {
        genBtn.disabled = false;
        genBtn.classList.remove('on');
        genBtn.textContent = `تکمیل آیات بدون معانی (${toArabicDigits(done)}/${toArabicDigits(total)})`;
      } else {
        genBtn.disabled = false;
        genBtn.classList.remove('on');
        genBtn.textContent = 'تولید معانی کلمات (آیه به آیه)';
      }
    };
    updateGenBtn();

    let generating = false;
    let currentAyahTask = null;

    genBtn.addEventListener('click', async () => {
      if (generating || currentAyahTask) return;
      if (!getOpenRouterKey()) {
        openConfig();
        showFixedStatus('ابتدا کلید OpenRouter را وارد کنید', true);
        return;
      }

      generating = true;
      genBtn.disabled = true;

      try {
        const out = await generateWbwVerseByVerse(data, {
          existingWbw: currentWbw,
          signal,
          onProgress: (done, tot) => {
            genBtn.textContent = `تولید تک‌آیه‌ای ${toArabicDigits(done)}/${toArabicDigits(tot)}…`;
            showFixedStatus(`در حال تولید تک‌آیه‌ای: ${toArabicDigits(done)} از ${toArabicDigits(tot)} آیه`, false);
          },
          onAyah: (v, glosses, partialWbw) => {
            const a = ayahs.find(x => x.v === v);
            if (a) {
              applyOneAyah(a, glosses);
              const art = list.querySelector('#a' + a.v);
              setInlineStatus(art, null);
            }
            currentWbw = partialWbw;
            saveLocalWbw(num, currentWbw);
          }
        });
        currentWbw = out;
        await persistWbw();
        const done = countValidWbwAyahs(data, currentWbw);
        showFixedStatus(`ذخیره شد — ${toArabicDigits(done)} از ${toArabicDigits(total)} آیه دارای معانی`, false, 4000);
      } catch (e) {
        if (e && e.name === 'AbortError') return;
        if (e && e.partial) {
          currentWbw = e.partial;
          applyAllWbw(currentWbw);
          await persistWbw();
        }
        const msg = e && e.message ? e.message : String(e);
        console.error(e);
        if (e && e.ayah) {
          const art = list.querySelector('#a' + e.ayah);
          setInlineStatus(art, 'خطا در آیه ' + toArabicDigits(e.ayah) + ': ' + msg, 'error');
        }
        const done = countValidWbwAyahs(data, currentWbw);
        showFixedStatus(`خطا: ${msg} — ${toArabicDigits(done)} از ${toArabicDigits(total)} آیه ذخیره شده؛ عربی دست‌نخورده است`, true);
      } finally {
        generating = false;
        updateGenBtn();
      }
    });

    list.addEventListener('click', async (e) => {
      const ayahBtn = e.target.closest('[data-ayah-gen]');
      if (ayahBtn) {
        if (generating || currentAyahTask) return;
        const v = Number(ayahBtn.dataset.ayahGen);
        const a = ayahs.find(x => x.v === v);
        if (!a) return;
        const art = list.querySelector('#a' + v);

        const hasWbw = Array.isArray(currentWbw.ayahs[String(v)]) &&
          currentWbw.ayahs[String(v)].length === tokenizeArabic(a.ar).length;

        if (hasWbw) {
          delete currentWbw.ayahs[String(v)];
          applyOneAyah(a, null);
          setInlineStatus(art, 'معانی این آیه حذف شد', 'ok');
          setTimeout(() => {
            const cur = list.querySelector('#a' + v);
            if (cur) setInlineStatus(cur, null);
          }, 1600);
          await persistWbw();
          const done = countValidWbwAyahs(data, currentWbw);
          showFixedStatus(`معانی آیه ${toArabicDigits(v)} حذف شد — ${toArabicDigits(done)} از ${toArabicDigits(total)} آیه دارای معانی`, false, 2500);
          updateGenBtn();
          return;
        }

        if (!getOpenRouterKey()) {
          openConfig();
          showFixedStatus('ابتدا کلید OpenRouter را وارد کنید', true);
          return;
        }

        currentAyahTask = v;
        ayahBtn.disabled = true;
        ayahBtn.textContent = '…';
        setInlineStatus(art, `در حال تولید معانی آیه ${toArabicDigits(v)}…`, 'info');
        showFixedStatus(`در حال تولید معانی آیه ${toArabicDigits(v)}…`, false);

        try {
          const res = await generateWbwForSingleAyah(a, currentWbw, { signal });
          currentWbw = res.wbw;
          applyOneAyah(a, res.glosses);
          setInlineStatus(list.querySelector('#a' + v), '✓ معانی ذخیره شد', 'ok');
          setTimeout(() => {
            const cur = list.querySelector('#a' + v);
            if (cur) setInlineStatus(cur, null);
          }, 2000);
          await persistWbw();
          const done = countValidWbwAyahs(data, currentWbw);
          showFixedStatus(`معانی آیه ${toArabicDigits(v)} ذخیره شد — ${toArabicDigits(done)} از ${toArabicDigits(total)}`, false, 3000);
        } catch (err) {
          if (!(err && err.name === 'AbortError')) {
            const msg = err && err.message ? err.message : String(err);
            const curArt = list.querySelector('#a' + v);
            if (curArt) {
              const btn = curArt.querySelector(`[data-ayah-gen="${v}"]`);
              if (btn) {
                btn.disabled = false;
                btn.textContent = 'تلاش مجدد';
              }
              setInlineStatus(curArt, 'خطا: ' + msg, 'error');
            }
            showFixedStatus(`خطا در آیه ${toArabicDigits(v)}: ${msg}`, true);
          }
        } finally {
          currentAyahTask = null;
          updateGenBtn();
        }
        return;
      }

      const med = e.target.closest('.medallion');
      if (!med) return;
      const art = med.closest('.verse');
      if (!art) return;
      const v = Number(art.dataset.ayah);
      if (!v) return;
      const url = `${location.origin}${location.pathname}#/quran/${num}/${v}`;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(() => showToast('لینک آیه کپی شد')).catch(() => {});
      } else {
        showToast('لینک آیه: ' + url);
      }
    });

    orToggle.addEventListener('click', openConfig);
    orSave.addEventListener('click', () => {
      if (orInput.value && orInput.value.trim()) setOpenRouterKey(orInput.value);
      if (modelInput.value && modelInput.value.trim()) setOpenRouterModel(modelInput.value);
      orInline.style.display = 'none';
      orInput.value = '';
      updateGenBtn();
    });
    orCancel.addEventListener('click', () => {
      orInline.style.display = 'none';
      orInput.value = '';
    });

    let scale = initialScale;
    fsGroup.addEventListener('click', (e) => {
      const b = e.target.closest('[data-fs]');
      if (!b) return;
      const dir = Number(b.dataset.fs);
      scale = setFontScale(scale + dir * 0.08);
      wrap.style.setProperty('--q-scale', scale);
    });

    let lastRead = getLocalLastRead();
    const wantedAyah = Number(ayah) || (lastRead && Number(lastRead.surah) === num ? Number(lastRead.ayah) : 0);

    let activeV = wantedAyah || 1;
    const updatePos = (v) => {
      posEl.textContent = `آیه ${toArabicDigits(v)} از ${toArabicDigits(total)}`;
    };
    updatePos(activeV);

    let jumped = false;
    const jumpTo = (v) => {
      if (jumped || !v || v < 1 || v > total) return;
      jumped = true;
      const target = wrap.querySelector('#a' + v);
      if (!target) return;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          target.scrollIntoView({ block: 'center', behavior: 'auto' });
          target.classList.add('in');
          updatePos(v);
          if (location.hash !== `#/quran/${num}/${v}`) {
            history.replaceState(null, '', `#/quran/${num}/${v}`);
          }
        });
      });
    };

    if (wantedAyah > 1) {
      setTimeout(() => jumpTo(wantedAyah), 60);
    }

    syncLastReadOnLoad().then(lr => {
      if (signal && signal.aborted) return;
      if (!lr || !lr.surah || !lr.ayah) return;
      lastRead = lr;
      if (!jumped && !ayah && Number(lr.surah) === num && Number(lr.ayah) > 1) {
        jumpTo(Number(lr.ayah));
      }
    }).catch(() => {});

    let tick = false;
    let saveDebounce = null;

    const findActive = () => {
      const mid = window.innerHeight * 0.46;
      for (let i = 0; i < verses.length; i++) {
        const r = verses[i].getBoundingClientRect();
        if (r.top <= mid && r.bottom >= mid) return Number(verses[i].dataset.ayah);
        if (r.top > mid) {
          return i > 0 ? Number(verses[i - 1].dataset.ayah) : Number(verses[0].dataset.ayah);
        }
      }
      return verses.length ? Number(verses[verses.length - 1].dataset.ayah) : 1;
    };

    const onScroll = () => {
      if (tick) return;
      tick = true;
      requestAnimationFrame(() => {
        tick = false;
        const v = findActive();
        if (v && v !== activeV) {
          activeV = v;
          updatePos(v);
          const targetHash = `#/quran/${num}/${v}`;
          if (location.hash !== targetHash) {
            history.replaceState(null, '', targetHash);
          }
          clearTimeout(saveDebounce);
          saveDebounce = setTimeout(() => {
            saveLastRead(num, v, false);
          }, 450);
        }
      });
    };

    window.addEventListener('scroll', onScroll, { passive: true });

    const onPageHide = () => {
      if (activeV) saveLastRead(num, activeV, true);
      flushLastReadWrite(true);
    };
    window.addEventListener('pagehide', onPageHide);

    return () => {
      cleanupReveal();
      cleanupHot();
      cleanupRail();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pagehide', onPageHide);
      clearTimeout(saveDebounce);
      clearTimeout(toastTimer);
      clearTimeout(fixedTimer);
      if (activeV) saveLastRead(num, activeV, true);
      flushLastReadWrite(true);
      if (toast.parentNode) toast.parentNode.removeChild(toast);
      if (fixedStatus.parentNode) fixedStatus.parentNode.removeChild(fixedStatus);
    };
  }
};
