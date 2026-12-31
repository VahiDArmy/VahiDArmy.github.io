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
  getOpenRouterModel,
  setOpenRouterModel,
  getFreeModelsForSelect,
  RECOMMENDED_FREE_MODELS,
  getToken,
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

const ICON_SPARK = `
<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z"/>
  <path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z"/>
</svg>`;

const ICON_TRASH = `
<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M4 7h16"/>
  <path d="M10 11v6M14 11v6"/>
  <path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12"/>
  <path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
</svg>`;

const ICON_BOOKMARK = `
<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M6 4h12v16l-6-4-6 4V4z"/>
</svg>`;

/* ── Custom dropdown CSS + RTL footer alignment + collapsible Persian ── */
const DROPDOWN_STYLES = `
  .q-ayah-foot {
    justify-content: flex-start !important;
  }

  /* Persian overall translation is collapsed by default */
  .q-fluent[hidden] {
    display: none !important;
  }
  .q-fa-toggle {
    display: block;
    margin: 0.55rem auto 0;
    padding: 3px 10px;
    border-radius: 100px;
    border: 1px solid rgba(242,207,150,.18);
    background: rgba(10,12,26,.5);
    color: var(--gold);
    font-family: inherit;
    font-size: .68rem;
    line-height: 1.4;
    cursor: pointer;
    transition: border-color .2s, background .2s;
  }
  .q-fa-toggle:hover {
    border-color: rgba(242,207,150,.45);
    background: rgba(242,207,150,.08);
  }

  .q-model-dd { position: relative; display: inline-block; direction: ltr; }
  .q-model-dd-btn {
    display: inline-flex; align-items: center; gap: 2px;
    padding: 1px 4px; border-radius: 4px;
    background: rgba(10,12,26,.7); color: var(--fg, #f4ecdd);
    border: 1px solid rgba(242,207,150,.25);
    font-family: inherit; font-size: 4px; line-height: 1.3;
    cursor: pointer; direction: ltr; max-width: 150px;
  }
  .q-model-dd-btn:hover { border-color: rgba(242,207,150,.5); }
  .q-model-dd-btn:focus-visible { outline: 1px solid rgba(242,207,150,.6); outline-offset: 1px; }
  .q-model-dd-val { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .q-model-dd-caret { flex: 0 0 auto; width: 5px; height: 5px; opacity: .65; transition: transform .15s ease; }
  .q-model-dd.on .q-model-dd-caret { transform: rotate(180deg); opacity: .95; }
  .q-model-dd-panel {
    position: absolute; top: 100%; right: 0; z-index: 60;
    margin-top: 2px; min-width: 130px; max-width: min(88vw, 240px);
    background: rgba(12,14,30,.98);
    border: 1px solid rgba(242,207,150,.28);
    border-radius: 6px;
    box-shadow: 0 8px 24px rgba(0,0,0,.65);
    overflow: hidden; direction: ltr;
    backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
  }
  .q-model-dd-panel[hidden] { display: none; }
  .q-model-dd-search { padding: 3px; border-bottom: 1px solid rgba(242,207,150,.12); }
  .q-model-dd-search input {
    width: 100%; box-sizing: border-box; padding: 2px 3px; border-radius: 4px;
    background: rgba(0,0,0,.4); color: var(--fg, #f4ecdd);
    border: 1px solid rgba(242,207,150,.18);
    font-family: inherit; font-size: 4px; direction: ltr; outline: none;
  }
  .q-model-dd-search input:focus { border-color: rgba(242,207,150,.5); }
  .q-model-dd-list {
    max-height: 180px; overflow-y: auto; padding: 2px;
    scrollbar-width: thin; scrollbar-color: rgba(242,207,150,.35) transparent;
  }
  .q-model-dd-list::-webkit-scrollbar { width: 4px; }
  .q-model-dd-list::-webkit-scrollbar-thumb { background: rgba(242,207,150,.3); border-radius: 2px; }
  .q-model-dd-opt {
    display: flex; align-items: center; gap: 2px; width: 100%;
    padding: 3px 4px; border: 0; border-radius: 3px;
    background: transparent; color: var(--fg, #f4ecdd);
    font-family: inherit; font-size: 4px; line-height: 1.3;
    cursor: pointer; text-align: left; direction: ltr;
  }
  .q-model-dd-opt:hover, .q-model-dd-opt:focus-visible {
    background: rgba(242,207,150,.10); outline: none;
  }
  .q-model-dd-opt.is-selected { background: rgba(242,207,150,.18); color: #f2cf96; }
  .q-opt-star {
    flex: 0 0 6px; width: 6px; text-align: center;
    color: #f2cf96; opacity: .85; font-size: 4px;
  }
  .q-model-dd-opt.is-selected .q-opt-star { opacity: 1; }
  .q-opt-label { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .q-model-dd-empty {
    padding: 6px 4px; text-align: center;
    color: var(--muted, #8b8fa3); font-size: 4px; direction: rtl;
  }
  .q-model-tag {
    font-size: 4px !important;
    max-width: 110px !important;
  }
  @media (max-width: 520px) {
    .q-model-dd-panel { min-width: 120px; }
    .q-model-dd-list { max-height: 150px; }
  }
`;

function ensureDropdownStyles() {
  if (document.getElementById('q-model-dd-styles-v2')) return;
  const style = document.createElement('style');
  style.id = 'q-model-dd-styles-v2';
  style.textContent = DROPDOWN_STYLES;
  document.head.appendChild(style);
}

function escapeHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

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
    if (faEl && faEl.parentNode === art) art.insertBefore(wbwLine, faEl);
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
    ensureDropdownStyles();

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

    let currentWbw = wbw && wbw.ayahs ? { ...wbw, meta: { ...(wbw.meta || {}) } } : { number: num, ayahs: {}, meta: {} };
    let freeModelsList = [];

    const frag = document.createDocumentFragment();
    ayahs.forEach(a => {
      const art = document.createElement('article');
      art.className = 'verse q-ayah';
      art.id = 'a' + a.v;
      art.dataset.ayah = a.v;

      const tools = document.createElement('div');
      tools.className = 'ayah-tools';
      tools.innerHTML = `
        <button type="button" class="ayah-icon-btn" data-ayah-gen="${a.v}" title="تولید یا تولید مجدد معانی" aria-label="تولید معانی">${ICON_SPARK}</button>
        <button type="button" class="ayah-icon-btn" data-ayah-clear="${a.v}" title="حذف معانی این آیه" aria-label="حذف معانی" hidden>${ICON_TRASH}</button>
        <button type="button" class="ayah-icon-btn q-mark-btn" data-mark-ayah="${a.v}" title="نشان کردن به عنوان آخرین آیه" aria-label="نشان">${ICON_BOOKMARK}</button>
      `;

      const head = document.createElement('div');
      head.className = 'verse-head';
      head.innerHTML = `<span class="medallion" title="کپی لینک آیه">${toArabicDigits(a.v)}</span>`;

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
      fa.hidden = true;

      const faToggle = document.createElement('button');
      faToggle.type = 'button';
      faToggle.className = 'q-fa-toggle';
      faToggle.dataset.faToggle = '';
      faToggle.setAttribute('aria-expanded', 'false');
      faToggle.textContent = 'نمایش ترجمه فارسی';

      art.append(tools, head, ar, divider, fa, faToggle);

      const foot = document.createElement('div');
      foot.className = 'q-ayah-foot';
      foot.innerHTML = `
        <div class="q-ayah-model">
          <span class="q-model-tag" data-model-tag dir="ltr"></span>
          <div class="q-model-dd" data-model-dd dir="ltr">
            <button type="button" class="q-model-dd-btn" data-model-dd-btn aria-haspopup="listbox" aria-expanded="false">
              <span class="q-model-dd-val" data-model-dd-val></span>
              <svg class="q-model-dd-caret" viewBox="0 0 10 10" aria-hidden="true">
                <path d="M1 3l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
              </svg>
            </button>
            <div class="q-model-dd-panel" data-model-dd-panel role="listbox" hidden>
              <div class="q-model-dd-search">
                <input type="text" data-model-dd-search placeholder="جستجوی مدل…" dir="ltr" autocomplete="off" />
              </div>
              <div class="q-model-dd-list" data-model-dd-list></div>
            </div>
          </div>
        </div>
      `;
      art.appendChild(foot);

      frag.appendChild(art);
    });
    list.appendChild(frag);

    /* ── Custom dropdown helpers ── */
    const displayModel = (m) => {
      if (!m) return '—';
      if (m === 'openrouter/free') return 'auto';
      return m;
    };

    const updateModelTag = (v) => {
      const art = list.querySelector('#a' + v);
      if (!art) return;
      const tag = art.querySelector('[data-model-tag]');
      if (!tag) return;
      const used = currentWbw && currentWbw.meta ? currentWbw.meta[String(v)] : null;
      const global = getOpenRouterModel();
      tag.textContent = displayModel(used || global);
    };

    const buildOptionsList = (models) => {
      const current = getOpenRouterModel() || 'openrouter/free';
      const opts = [];
      opts.push({ value: 'openrouter/free', label: 'auto (openrouter/free)', recommended: false });
      if (current !== 'openrouter/free' && !(models || []).some(m => m.id === current)) {
        opts.push({ value: current, label: current + ' (current)', recommended: false });
      }
      (models || []).forEach(m => {
        const recommended = RECOMMENDED_FREE_MODELS.includes(m.id);
        opts.push({ value: m.id, label: m.id, recommended });
      });
      return opts;
    };

    const updateDropdownButton = (dd, val) => {
      const btnVal = dd.querySelector('[data-model-dd-val]');
      if (!btnVal) return;
      const opts = dd._opts || [];
      const opt = opts.find(o => o.value === val);
      btnVal.textContent = opt ? opt.label : val;
    };

    const renderDropdownOptions = (dd, models) => {
      const listEl = dd.querySelector('[data-model-dd-list]');
      if (!listEl) return;
      const opts = buildOptionsList(models);
      dd._opts = opts;
      const selectedVal = dd.dataset.selectedValue || getOpenRouterModel() || 'openrouter/free';
      listEl.innerHTML = opts.map(o => `
        <button type="button" class="q-model-dd-opt${o.value === selectedVal ? ' is-selected' : ''}" data-model-dd-opt data-value="${escapeHtml(o.value)}" role="option">
          <span class="q-opt-star">${o.recommended ? '★' : '·'}</span>
          <span class="q-opt-label">${escapeHtml(o.label)}</span>
        </button>
      `).join('');
      updateDropdownButton(dd, selectedVal);
    };

    const syncDropdownValue = (dd, v) => {
      if (!dd) return;
      const used = currentWbw && currentWbw.meta ? currentWbw.meta[String(v)] : null;
      const global = getOpenRouterModel();
      const target = used || global || 'openrouter/free';
      dd.dataset.selectedValue = target;
      updateDropdownButton(dd, target);
      dd.querySelectorAll('.q-model-dd-opt').forEach(opt => {
        opt.classList.toggle('is-selected', opt.dataset.value === target);
      });
    };

    const filterDropdownOptions = (dd, query) => {
      const listEl = dd.querySelector('[data-model-dd-list]');
      if (!listEl) return;
      const q = String(query || '').trim().toLowerCase();
      const opts = dd._opts || [];
      const filtered = q ? opts.filter(o => o.label.toLowerCase().includes(q)) : opts;
      if (!filtered.length) {
        listEl.innerHTML = '<div class="q-model-dd-empty">مدلی یافت نشد</div>';
        return;
      }
      const selectedVal = dd.dataset.selectedValue || getOpenRouterModel() || 'openrouter/free';
      listEl.innerHTML = filtered.map(o => `
        <button type="button" class="q-model-dd-opt${o.value === selectedVal ? ' is-selected' : ''}" data-model-dd-opt data-value="${escapeHtml(o.value)}" role="option">
          <span class="q-opt-star">${o.recommended ? '★' : '·'}</span>
          <span class="q-opt-label">${escapeHtml(o.label)}</span>
        </button>
      `).join('');
    };

    const positionPanel = (dd) => {
      const panel = dd.querySelector('[data-model-dd-panel]');
      if (!panel || panel.hidden) return;
      panel.style.top = '';
      panel.style.bottom = '';
      panel.style.marginTop = '';
      panel.style.marginBottom = '';

      const btn = dd.querySelector('[data-model-dd-btn]');
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      const estimated = 220;

      if (spaceBelow < estimated && spaceAbove > spaceBelow) {
        panel.style.top = 'auto';
        panel.style.bottom = '100%';
        panel.style.marginTop = '0';
        panel.style.marginBottom = '2px';
      } else {
        panel.style.top = '100%';
        panel.style.bottom = 'auto';
        panel.style.marginTop = '2px';
        panel.style.marginBottom = '0';
      }
    };

    const setDropdownOpen = (dd, open) => {
      const btn = dd.querySelector('[data-model-dd-btn]');
      const panel = dd.querySelector('[data-model-dd-panel]');
      if (!btn || !panel) return;

      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      panel.hidden = !open;
      dd.classList.toggle('on', open);

      const ayah = dd.closest('.q-ayah');
      if (ayah) ayah.style.overflow = open ? 'visible' : '';

      if (open) {
        const search = panel.querySelector('[data-model-dd-search]');
        if (search) {
          search.value = '';
          filterDropdownOptions(dd, '');
        }
        requestAnimationFrame(() => positionPanel(dd));
      }
    };

    const closeAllDropdowns = (except) => {
      wrap.querySelectorAll('.q-model-dd.on').forEach(dd => {
        if (dd !== except) setDropdownOpen(dd, false);
      });
    };

    const handleOptionSelect = (dd, optEl) => {
      const newModel = optEl.dataset.value || 'openrouter/free';
      setOpenRouterModel(newModel);

      wrap.querySelectorAll('[data-model-dd]').forEach(other => {
        other.dataset.selectedValue = newModel;
        updateDropdownButton(other, newModel);
        other.querySelectorAll('.q-model-dd-opt').forEach(o => {
          o.classList.toggle('is-selected', o.dataset.value === newModel);
        });
      });

      setDropdownOpen(dd, false);

      ayahs.forEach(a => {
        if (!(currentWbw && currentWbw.meta && currentWbw.meta[String(a.v)])) {
          updateModelTag(a.v);
        }
      });

      window.dispatchEvent(new CustomEvent('quran:settings-changed'));
    };

    const applyDropdownOptions = (models) => {
      wrap.querySelectorAll('[data-model-dd]').forEach(dd => {
        renderDropdownOptions(dd, models);
        const ayahEl = dd.closest('.q-ayah');
        const v = ayahEl ? Number(ayahEl.dataset.ayah) : null;
        if (v) syncDropdownValue(dd, v);
      });
    };

    const updateAyahButtons = (v, hasWbw, busy = false) => {
      const art = list.querySelector('#a' + v);
      if (!art) return;
      const spark = art.querySelector(`[data-ayah-gen="${v}"]`);
      const trash = art.querySelector(`[data-ayah-clear="${v}"]`);
      if (spark) {
        spark.classList.toggle('is-on', !!hasWbw);
        spark.classList.toggle('is-busy', !!busy);
        spark.title = hasWbw ? 'تولید مجدد معانی با مدل دیگر' : 'تولید معانی این آیه';
      }
      if (trash) {
        trash.hidden = !hasWbw;
      }
    };

    const applyOneAyah = (a, glosses) => {
      const art = list.querySelector('#a' + a.v);
      if (!art) return;
      if (Array.isArray(glosses) && glosses.length === tokenizeArabic(a.ar).length) {
        applyWbwToAyah(art, a, glosses);
        updateAyahButtons(a.v, true);
      } else {
        applyPlainArabic(art, a);
        updateAyahButtons(a.v, false);
      }
      updateModelTag(a.v);
      const dd = art.querySelector('[data-model-dd]');
      if (dd) syncDropdownValue(dd, a.v);
    };

    const applyAllWbw = (wbwData) => {
      ayahs.forEach(a => {
        const g = wbwData && wbwData.ayahs ? wbwData.ayahs[String(a.v)] : null;
        applyOneAyah(a, g);
      });
    };

    applyAllWbw(currentWbw);
    ayahs.forEach(a => updateModelTag(a.v));
    applyDropdownOptions([]);

    (async () => {
      try {
        const models = await getFreeModelsForSelect(signal);
        if (signal && signal.aborted) return;
        freeModelsList = models || [];
        applyDropdownOptions(freeModelsList);
      } catch {}
    })();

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
    fixedStatus.style.cssText = 'position:fixed;top:56px;left:50%;transform:translateX(-50%);z-index:195;max-width:min(92vw,720px);display:none;align-items:flex-start;gap:10px;padding:10px 14px;border-radius:12px;font-size:.74rem;line-height:1.85;direction:rtl;text-align:center;box-shadow:0 10px 30px rgba(0,0,0,.55);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);';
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

    /* ── Stream Popup ── */
    const streamBackdrop = document.createElement('div');
    streamBackdrop.className = 'q-stream-backdrop';
    streamBackdrop.setAttribute('role', 'dialog');
    streamBackdrop.setAttribute('aria-modal', 'true');
    streamBackdrop.innerHTML = `
      <div class="q-stream-modal">
        <div class="q-stream-head">
          <div class="q-stream-title">استریم پاسخ مدل</div>
          <button type="button" class="q-modal-close" data-stream-close aria-label="بستن">×</button>
        </div>
        <div class="q-stream-meta" data-stream-meta></div>
        <div class="q-stream-status" data-stream-status>آماده…</div>
        <div class="q-stream-body">
          <div class="q-stream-section">
            <div class="q-stream-label">
              <span>استدلال (Reasoning)</span>
              <span class="q-stream-count" data-reasoning-count>0</span>
            </div>
            <pre class="q-stream-pre q-stream-reasoning" data-stream-reasoning></pre>
          </div>
          <div class="q-stream-section">
            <div class="q-stream-label">
              <span>پاسخ خام (Markup / Response)</span>
              <span class="q-stream-count" data-content-count>0</span>
            </div>
            <pre class="q-stream-pre" data-stream-content></pre>
          </div>
        </div>
      </div>`;
    document.body.appendChild(streamBackdrop);

    const sMeta = streamBackdrop.querySelector('[data-stream-meta]');
    const sStatus = streamBackdrop.querySelector('[data-stream-status]');
    const sReasoning = streamBackdrop.querySelector('[data-stream-reasoning]');
    const sContent = streamBackdrop.querySelector('[data-stream-content]');
    const sReasoningCount = streamBackdrop.querySelector('[data-reasoning-count]');
    const sContentCount = streamBackdrop.querySelector('[data-content-count]');

    let streamAutoCloseTimer = null;

    const closeStreamModal = () => {
      clearTimeout(streamAutoCloseTimer);
      streamBackdrop.classList.remove('on');
    };

    const setStreamStatus = (msg, kind = '') => {
      sStatus.textContent = msg;
      sStatus.classList.remove('err', 'ok');
      if (kind) sStatus.classList.add(kind);
    };

    let currentStreamModel = '';
    const openStreamModal = (ayahNum) => {
      clearTimeout(streamAutoCloseTimer);
      currentStreamModel = getOpenRouterModel();
      sMeta.textContent = `سوره ${meta.name_fa} (${meta.name_ar}) · آیه ${toArabicDigits(ayahNum)} · مدل: ${currentStreamModel}`;
      sReasoning.textContent = '';
      sContent.textContent = '';
      sReasoningCount.textContent = '0';
      sContentCount.textContent = '0';
      setStreamStatus('در حال اتصال به مدل…');
      streamBackdrop.classList.add('on');
    };

    const updateStreamModal = (payload) => {
      if (!payload) return;
      if (payload.model && payload.model !== currentStreamModel) {
        currentStreamModel = payload.model;
        sMeta.textContent = `سوره ${meta.name_fa} (${meta.name_ar}) · مدل: ${currentStreamModel}`;
      }
      if (typeof payload.reasoning === 'string' && payload.reasoning.length >= (sReasoning.textContent || '').length) {
        sReasoning.textContent = payload.reasoning;
        sReasoningCount.textContent = `${payload.reasoning.length}`;
        sReasoning.scrollTop = sReasoning.scrollHeight;
      }
      if (typeof payload.content === 'string' && payload.content.length >= (sContent.textContent || '').length) {
        sContent.textContent = payload.content;
        sContentCount.textContent = `${payload.content.length}`;
        sContent.scrollTop = sContent.scrollHeight;
      }
      if (payload.status) {
        setStreamStatus(payload.status, payload.error ? 'err' : '');
      } else if (payload.error) {
        setStreamStatus('خطا: ' + payload.error, 'err');
      } else {
        const rLen = payload.reasoning ? payload.reasoning.length : (sReasoning.textContent || '').length;
        const cLen = payload.content ? payload.content.length : (sContent.textContent || '').length;
        setStreamStatus(`در حال دریافت — استدلال: ${rLen} کاراکتر · پاسخ: ${cLen} کاراکتر`);
      }
    };

    streamBackdrop.addEventListener('click', (e) => {
      if (e.target === streamBackdrop || e.target.closest('[data-stream-close]')) {
        closeStreamModal();
      }
    });
    const onStreamEsc = (e) => {
      if (e.key === 'Escape' && streamBackdrop.classList.contains('on')) closeStreamModal();
    };
    document.addEventListener('keydown', onStreamEsc);

    const persistWbw = async () => {
      saveLocalWbw(num, currentWbw);
      let ghOk = false;
      try { ghOk = await saveWbwToGitHub(num, currentWbw); } catch {}
      return ghOk;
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
        showFixedStatus('برای تولید معانی، ابتدا از منوی «تنظیمات» بالا کلید OpenRouter را وارد کنید', true);
        return;
      }

      generating = true;
      genBtn.disabled = true;

      try {
        const out = await generateWbwVerseByVerse(data, {
          existingWbw: currentWbw,
          signal,
          onStartAyah: (v) => {
            openStreamModal(v);
          },
          onStream: (v, payload) => {
            updateStreamModal(payload);
          },
          onProgress: (done, tot) => {
            genBtn.textContent = `تولید تک‌آیه‌ای ${toArabicDigits(done)}/${toArabicDigits(tot)}…`;
            showFixedStatus(`در حال تولید تک‌آیه‌ای: ${toArabicDigits(done)} از ${toArabicDigits(tot)} آیه`, false);
          },
          onAyah: (v, glosses, partialWbw) => {
            const a = ayahs.find(x => x.v === v);
            currentWbw = partialWbw;
            if (a) {
              applyOneAyah(a, glosses);
              const art = list.querySelector('#a' + a.v);
              setInlineStatus(art, null);
            }
            saveLocalWbw(num, currentWbw);
            setStreamStatus(`آیه ${toArabicDigits(v)} ذخیره شد`, 'ok');
          }
        });
        currentWbw = out;
        await persistWbw();
        const done = countValidWbwAyahs(data, currentWbw);
        setStreamStatus(`تکمیل شد — ${toArabicDigits(done)} از ${toArabicDigits(total)} آیه دارای معانی`, 'ok');
        showFixedStatus(`ذخیره شد — ${toArabicDigits(done)} از ${toArabicDigits(total)} آیه دارای معانی`, false, 4000);
        streamAutoCloseTimer = setTimeout(closeStreamModal, 1200);
      } catch (e) {
        if (e && e.name === 'AbortError') return;
        if (e && e.partial) {
          currentWbw = e.partial;
          applyAllWbw(currentWbw);
          await persistWbw();
        }
        const msg = e && e.message ? e.message : String(e);
        console.error(e);
        setStreamStatus('خطا: ' + msg, 'err');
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

    let lastRead = getLocalLastRead();

    const refreshMarkButtons = () => {
      const marked = lastRead && Number(lastRead.surah) === num ? Number(lastRead.ayah) : null;
      list.querySelectorAll('[data-mark-ayah]').forEach(btn => {
        const v = Number(btn.dataset.markAyah);
        if (marked === v) {
          btn.classList.add('is-last');
          btn.title = 'آخرین آیه (کلیک برای لغو)';
        } else {
          btn.classList.remove('is-last');
          btn.title = 'نشان کردن به عنوان آخرین آیه';
        }
      });
    };
    refreshMarkButtons();

    const toggleMarkAyah = (v) => {
      if (lastRead && Number(lastRead.surah) === num && Number(lastRead.ayah) === v) {
        lastRead = { surah: num, ayah: 0, updatedAt: '' };
        saveLastRead(num, 0, false);
        try { localStorage.removeItem('last_read_110_v1'); } catch {}
        refreshMarkButtons();
        showFixedStatus('نشان آخرین آیه حذف شد', false, 2200);
        return;
      }

      lastRead = { surah: num, ayah: v, updatedAt: new Date().toISOString() };
      saveLastRead(num, v, true);
      refreshMarkButtons();
      history.replaceState(null, '', `#/quran/${num}/${v}`);
      const hasGh = !!getToken();
      showFixedStatus(
        `آخرین آیه ذخیره شد: سوره ${meta.name_fa}، آیه ${toArabicDigits(v)}` +
        (hasGh ? ' (همگام‌سازی با گیت‌هاب)' : ' — ذخیره محلی'),
        false,
        2800
      );
    };

    /* ── Delegated click on the ayah list ── */
    list.addEventListener('click', async (e) => {
      const ddBtn = e.target.closest('[data-model-dd-btn]');
      if (ddBtn) {
        e.stopPropagation();
        const dd = ddBtn.closest('[data-model-dd]');
        const isOpen = dd.classList.contains('on');
        closeAllDropdowns(dd);
        setDropdownOpen(dd, !isOpen);
        return;
      }

      const ddOpt = e.target.closest('[data-model-dd-opt]');
      if (ddOpt) {
        e.stopPropagation();
        const dd = ddOpt.closest('[data-model-dd]');
        handleOptionSelect(dd, ddOpt);
        return;
      }

      if (e.target.closest('[data-model-dd-panel]')) {
        return;
      }

      const faToggleBtn = e.target.closest('[data-fa-toggle]');
      if (faToggleBtn) {
        const art = faToggleBtn.closest('.verse');
        const faEl = art ? art.querySelector('.q-fluent') : null;
        if (faEl) {
          const willShow = faEl.hidden;
          faEl.hidden = !willShow;
          faToggleBtn.setAttribute('aria-expanded', willShow ? 'true' : 'false');
          faToggleBtn.textContent = willShow ? 'پنهان کردن ترجمه فارسی' : 'نمایش ترجمه فارسی';
        }
        return;
      }

      const markBtn = e.target.closest('[data-mark-ayah]');
      if (markBtn) {
        toggleMarkAyah(Number(markBtn.dataset.markAyah));
        return;
      }

      const clearBtn = e.target.closest('[data-ayah-clear]');
      if (clearBtn) {
        if (generating || currentAyahTask) return;
        const v = Number(clearBtn.dataset.ayahClear);
        const a = ayahs.find(x => x.v === v);
        if (!a) return;
        delete currentWbw.ayahs[String(v)];
        if (currentWbw.meta) delete currentWbw.meta[String(v)];
        applyOneAyah(a, null);
        await persistWbw();
        const done = countValidWbwAyahs(data, currentWbw);
        showFixedStatus(`معانی آیه ${toArabicDigits(v)} حذف شد — ${toArabicDigits(done)} از ${toArabicDigits(total)}`, false, 2400);
        updateGenBtn();
        return;
      }

      const ayahBtn = e.target.closest('[data-ayah-gen]');
      if (ayahBtn) {
        if (generating || currentAyahTask) return;
        const v = Number(ayahBtn.dataset.ayahGen);
        const a = ayahs.find(x => x.v === v);
        if (!a) return;
        const art = list.querySelector('#a' + v);

        const hasWbw = Array.isArray(currentWbw.ayahs[String(v)]) &&
          currentWbw.ayahs[String(v)].length === tokenizeArabic(a.ar).length;

        if (!getOpenRouterKey()) {
          showFixedStatus('برای تولید معانی، ابتدا از منوی «تنظیمات» بالا کلید OpenRouter را وارد کنید', true);
          return;
        }

        const prevModel = (hasWbw && currentWbw.meta && currentWbw.meta[String(v)]) ? currentWbw.meta[String(v)] : null;

        currentAyahTask = v;
        updateAyahButtons(v, hasWbw, true);
        setInlineStatus(art, hasWbw ? `در حال تولید مجدد معانی آیه ${toArabicDigits(v)}…` : `در حال تولید معانی آیه ${toArabicDigits(v)}…`, 'info');
        showFixedStatus(hasWbw ? `تولید مجدد آیه ${toArabicDigits(v)}…` : `در حال تولید معانی آیه ${toArabicDigits(v)}…`, false);
        openStreamModal(v);

        try {
          const res = await generateWbwForSingleAyah(a, currentWbw, {
            signal,
            excludeModel: prevModel,
            onStream: (payload) => updateStreamModal(payload)
          });
          currentWbw = {
            ...currentWbw,
            ayahs: { ...currentWbw.ayahs, ...res.wbw.ayahs },
            meta: { ...(currentWbw.meta || {}), ...(res.wbw.meta || {}) }
          };
          applyOneAyah(a, res.glosses);
          setInlineStatus(list.querySelector('#a' + v), '✓ معانی ذخیره شد', 'ok');
          setTimeout(() => {
            const cur = list.querySelector('#a' + v);
            if (cur) setInlineStatus(cur, null);
          }, 2000);
          await persistWbw();
          const done = countValidWbwAyahs(data, currentWbw);
          setStreamStatus(`آیه ${toArabicDigits(v)} ذخیره شد (${res.model || ''})`, 'ok');
          showFixedStatus(`معانی آیه ${toArabicDigits(v)} ذخیره شد — ${toArabicDigits(done)} از ${toArabicDigits(total)}`, false, 3000);
          streamAutoCloseTimer = setTimeout(closeStreamModal, 1200);
        } catch (err) {
          if (!(err && err.name === 'AbortError')) {
            const msg = err && err.message ? err.message : String(err);
            const curArt = list.querySelector('#a' + v);
            if (curArt) {
              setInlineStatus(curArt, 'خطا: ' + msg, 'error');
            }
            setStreamStatus('خطا: ' + msg, 'err');
            showFixedStatus(`خطا در آیه ${toArabicDigits(v)}: ${msg}`, true);
          }
        } finally {
          currentAyahTask = null;
          updateAyahButtons(v, !!(currentWbw.ayahs[String(v)]), false);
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

    /* ── Dropdown search input ── */
    list.addEventListener('input', (e) => {
      const search = e.target.closest('[data-model-dd-search]');
      if (!search) return;
      const dd = search.closest('[data-model-dd]');
      filterDropdownOptions(dd, search.value);
    });

    /* ── Close dropdowns on outside click / Esc ── */
    const onDocClick = (e) => {
      if (e.target.closest('[data-model-dd]')) return;
      closeAllDropdowns();
    };
    document.addEventListener('click', onDocClick);

    const onDocEsc = (e) => {
      if (e.key === 'Escape' && wrap.querySelector('.q-model-dd.on')) {
        e.preventDefault();
        closeAllDropdowns();
      }
    };
    document.addEventListener('keydown', onDocEsc);

    /* ── Reposition open dropdown on scroll/resize ── */
    let ddRepositionRaf = null;
    const onDdReposition = () => {
      if (ddRepositionRaf) return;
      ddRepositionRaf = requestAnimationFrame(() => {
        ddRepositionRaf = null;
        wrap.querySelectorAll('.q-model-dd.on').forEach(dd => positionPanel(dd));
      });
    };
    window.addEventListener('scroll', onDdReposition, { passive: true });

    const onDdResize = () => {
      wrap.querySelectorAll('.q-model-dd.on').forEach(dd => positionPanel(dd));
    };
    window.addEventListener('resize', onDdResize);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', onDdResize);
    }

    const onSettingsChanged = () => {
      updateGenBtn();
      applyDropdownOptions(freeModelsList);
      ayahs.forEach(a => {
        if (!(currentWbw && currentWbw.meta && currentWbw.meta[String(a.v)])) {
          updateModelTag(a.v);
        }
      });
    };
    window.addEventListener('quran:settings-changed', onSettingsChanged);

    let scale = initialScale;
    fsGroup.addEventListener('click', (e) => {
      const b = e.target.closest('[data-fs]');
      if (!b) return;
      const dir = Number(b.dataset.fs);
      scale = setFontScale(scale + dir * 0.08);
      wrap.style.setProperty('--q-scale', scale);
    });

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
      refreshMarkButtons();
      if (!jumped && !ayah && Number(lr.surah) === num && Number(lr.ayah) > 1) {
        jumpTo(Number(lr.ayah));
      }
    }).catch(() => {});

    let tick = false;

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
        }
      });
    };

    window.addEventListener('scroll', onScroll, { passive: true });

    const onPageHide = () => {
      flushLastReadWrite(true);
    };
    window.addEventListener('pagehide', onPageHide);

    return () => {
      cleanupReveal();
      cleanupHot();
      cleanupRail();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('scroll', onDdReposition);
      window.removeEventListener('resize', onDdResize);
      if (window.visualViewport) {
        window.visualViewport.removeEventListener('resize', onDdResize);
      }
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('quran:settings-changed', onSettingsChanged);
      document.removeEventListener('keydown', onStreamEsc);
      document.removeEventListener('click', onDocClick);
      document.removeEventListener('keydown', onDocEsc);
      clearTimeout(toastTimer);
      clearTimeout(fixedTimer);
      clearTimeout(streamAutoCloseTimer);
      if (ddRepositionRaf) cancelAnimationFrame(ddRepositionRaf);
      flushLastReadWrite(true);
      if (toast.parentNode) toast.parentNode.removeChild(toast);
      if (fixedStatus.parentNode) fixedStatus.parentNode.removeChild(fixedStatus);
      if (streamBackdrop.parentNode) streamBackdrop.parentNode.removeChild(streamBackdrop);
    };
  }
};