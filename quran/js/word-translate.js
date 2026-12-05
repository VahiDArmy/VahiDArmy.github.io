// =============================================================
// ترجمهٔ کلمه‌به‌کلمه — با کلیک روی هر کلمهٔ آیه، یک پنجرهٔ کوچک باز می‌شود.
//
//  • اگر برای آن کلمه ترجمهٔ تأییدشده‌ای ذخیره باشد، همان نمایش داده می‌شود.
//  • اگر نباشد، دکمهٔ «ترجمه با هوش مصنوعی» دیده می‌شود. پاسخ مدل فقط یک
//    پیشنهاد است؛ تا کاربر «تأیید» نزند چیزی ذخیره نمی‌شود.
//  • ترجمه باید دقیقاً معادل همان کلمه (با همهٔ اجزای چسبیده‌اش) باشد، نه
//    بیشتر و نه کمتر، تا بتوان آن را در یک ترجمهٔ پیوسته به‌کار برد.
// =============================================================
const WordTranslate = (function () {
  // ---------------------------------------------------------------
  // 1) شکستن متن به کلمه
  // ---------------------------------------------------------------
  // یک «کلمه» تکه‌ای است که دست‌کم یک حرف عربی داشته باشد. علامت‌های وقف،
  // نشانهٔ پایان آیه و مانند آن‌ها که حرف ندارند کلمه شمرده نمی‌شوند؛ پس
  // شمارهٔ کلمه‌ها همیشه با شمارش ذخیره‌شده در پایگاه داده یکی می‌ماند.
  const LETTER_RE = /[\u0621-\u063A\u0641-\u064A\u0671-\u06D3\u06FA-\u06FF]/;

  function tokenize(text) {
    const parts = [];
    const words = [];
    String(text == null ? '' : text).split(/(\s+)/).forEach((tok) => {
      if (!tok) return;
      if (!/^\s+$/.test(tok) && LETTER_RE.test(tok)) {
        parts.push({ text: tok, index: words.length });
        words.push(tok);
      } else {
        parts.push({ text: tok, index: -1 });
      }
    });
    return { parts, words };
  }

  function markup(text) {
    return tokenize(text).parts.map((p) => {
      const t = UI.escapeHtml(p.text);
      return p.index < 0 ? t : `<span class="qw" data-i="${p.index}" role="button" tabindex="0">${t}</span>`;
    }).join('');
  }

  // ---------------------------------------------------------------
  // 2) پاک‌سازی و اعتبارسنجی ترجمه
  // ---------------------------------------------------------------
  // خروجی null یعنی متن به‌عنوان ترجمهٔ یک کلمه پذیرفتنی نیست.
  const MAX_LEN = 60;

  function cleanTranslation(raw) {
    if (raw == null) return null;
    let t = String(raw)
      .replace(/[\u200B\u200E\u200F\uFEFF]/g, '')     // نیم‌فاصلهٔ \u200C عمداً می‌ماند
      .replace(/ي/g, 'ی').replace(/ك/g, 'ک')
      .replace(/\s+/g, ' ')
      .trim();
    t = t.replace(/^[«»"'“”‘’`\s]+|[«»"'“”‘’`\s]+$/g, '')
         .replace(/[.،,؛;:!؟?…\s]+$/g, '')
         .trim();
    if (!t || t.length > MAX_LEN) return null;
    if (/[A-Za-z0-9<>{}\[\]()*_#|\\\/=]/.test(t)) return null;
    if (/[\u0600-\u0605\u064B-\u065F\u0670\u06D6-\u06ED]/.test(t)) return null; // متن عربی/اعراب‌دار ترجمه نیست
    return t;
  }

  // ---------------------------------------------------------------
  // 3) وضعیت
  // ---------------------------------------------------------------
  let pop = null;            // عنصر پنجره (یکی برای کل صفحه)
  let active = null;         // { el, span, ctx, index, word, state }
  let reqToken = 0;          // برای نادیده‌گرفتن پاسخ‌های کهنه
  let aborter = null;
  let loggedIn = false;
  let rafPending = false;

  // Re-check the session whenever a popup opens, so the buttons always match
  // whether the person is signed in right now.
  function syncAuth() {
    sb.auth.getSession().then(({ data }) => {
      const now = !!(data && data.session);
      if (now !== loggedIn) { loggedIn = now; if (active) render(); }
    }).catch(() => {});
  }
  sb.auth.onAuthStateChange((_e, session) => { loggedIn = !!session; if (active) render(); });
  syncAuth();

  // ---------------------------------------------------------------
  // 4) اتصال به یک قاب آیه
  // ---------------------------------------------------------------
  // ctx: { surah, ayah, words, translation }
  function bind(el, ctx) {
    if (!el || !ctx || !ctx.words || !ctx.words.length) return;
    ctx.saved = new Map();
    el._wt = ctx;
    el.classList.add('qw-host');

    el.addEventListener('click', (e) => {
      const span = e.target.closest && e.target.closest('.qw');
      if (!span || !el.contains(span)) return;
      const sel = window.getSelection && window.getSelection();
      if (sel && !sel.isCollapsed && el.contains(sel.anchorNode)) return; // کاربر دارد متن انتخاب می‌کند
      open(el, span);
    });
    el.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const span = e.target.closest && e.target.closest('.qw');
      if (!span) return;
      e.preventDefault();
      open(el, span);
    });

    loadSaved(el, ctx);
  }

  async function loadSaved(el, ctx) {
    try {
      const rows = await Store.getWordTranslations(ctx.surah, ctx.ayah);
      rows.forEach((r) => ctx.saved.set(r.word_index, r));
    } catch (e) {
      return; // بدون ترجمهٔ ذخیره‌شده ادامه می‌دهیم؛ نشانگرها فقط نمایش نمی‌یابند
    }
    if (!el.isConnected) return;
    el.querySelectorAll('.qw').forEach((s) => paintSpan(ctx, s));
    if (active && active.el === el) render();
  }

  function savedFor(ctx, index) {
    const r = ctx.saved.get(index);
    // اگر متن آیه عوض شده باشد، ترجمهٔ قدیمی دیگر به این کلمه تعلق ندارد
    return r && r.word_ar === ctx.words[index] ? r : null;
  }

  function paintSpan(ctx, span) {
    const i = Number(span.dataset.i);
    span.classList.toggle('has-tr', !!savedFor(ctx, i));
  }

  // ---------------------------------------------------------------
  // 5) پنجره
  // ---------------------------------------------------------------
  function ensurePop() {
    if (pop) return pop;
    pop = document.createElement('div');
    pop.className = 'wt-pop';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', 'ترجمهٔ کلمه');
    pop.setAttribute('aria-live', 'polite');
    pop.dir = 'rtl';
    pop.hidden = true;
    document.body.appendChild(pop);

    document.addEventListener('pointerdown', (e) => {
      if (!active || pop.hidden) return;
      if (pop.contains(e.target) || (e.target.closest && e.target.closest('.qw'))) return;
      // وقتی کاربر در حال بررسی/ویرایش یک پیشنهاد است، کلیک بیرون آن را دور نریزد
      if (active.state === 'edit') return;
      close();
    }, true);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && active) close(); });
    window.addEventListener('scroll', schedulePlace, { passive: true });
    window.addEventListener('resize', schedulePlace, { passive: true });
    return pop;
  }

  function open(el, span) {
    const ctx = el._wt;
    const index = Number(span.dataset.i);
    if (active && active.span === span && !pop.hidden) return;
    cancelRequest();
    if (active && active.span) active.span.classList.remove('is-active');

    active = { el, span, ctx, index, word: ctx.words[index], state: 'view', draft: '', proposed: false, model: null, error: '' };
    span.classList.add('is-active');
    ensurePop();
    pop.hidden = false;
    render();
    // replay the entrance animation for this word
    pop.classList.remove('is-entering');
    void pop.offsetWidth;
    pop.classList.add('is-entering');
    syncAuth();
  }

  function close() {
    cancelRequest();
    if (active && active.span) active.span.classList.remove('is-active');
    active = null;
    if (pop) { pop.hidden = true; pop.innerHTML = ''; }
  }

  function cancelRequest() {
    reqToken++;
    if (aborter) { try { aborter.abort(); } catch (e) {} aborter = null; }
  }

  function esc(s) { return UI.escapeHtml(s); }

  // Small line icons (same stroke style as the rest of the site)
  const ICONS = {
    sparkle: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.7 1.8 1.8.7-1.8.7L19 20l-.7-1.8-1.8-.7 1.8-.7z"/>',
    pencil:  '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/>',
    trash:   '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/>',
    check:   '<path d="M20 6L9 17l-5-5"/>',
    retry:   '<path d="M21 12a9 9 0 11-3-6.7"/><path d="M21 4v5h-5"/>',
    close:   '<path d="M18 6L6 18M6 6l12 12"/>',
  };
  const icon = (name) => `<svg class="wt-ico" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
  const button = (act, label, ico, cls) => `<button type="button" class="wt-btn${cls ? ' ' + cls : ''}" data-act="${act}">${ico ? icon(ico) : ''}<span>${label}</span></button>`;
  const iconButton = (act, label, ico, cls) => `<button type="button" class="wt-icon-btn${cls ? ' ' + cls : ''}" data-act="${act}" aria-label="${label}" title="${label}">${icon(ico)}</button>`;

  function render() {
    if (!active || !pop) return;
    const a = active;
    const saved = savedFor(a.ctx, a.index);
    const word = `<span class="wt-word">${esc(a.word)}</span>`;
    const error = a.error ? `<div class="wt-error" role="alert">${esc(a.error)}</div>` : '';
    let html = '';

    if (a.state === 'loading') {
      html = `<div class="wt-row">${word}
                <span class="wt-loading"><span class="wt-dots" aria-hidden="true"><i></i><i></i><i></i></span>در حال ترجمه…</span>
                <span class="wt-tools">${iconButton('close', 'لغو', 'close')}</span>
              </div>`;
    } else if (a.state === 'edit') {
      html = `<div class="wt-row">${word}${a.proposed ? `<span class="wt-chip">${icon('sparkle')}پیشنهاد · هنوز ذخیره نشده</span>` : ''}</div>
              <input type="text" class="wt-input" value="${esc(a.draft)}" maxlength="${MAX_LEN}" autocomplete="off" spellcheck="false" aria-label="ترجمهٔ کلمه">
              ${error}
              <div class="wt-actions">
                ${button('confirm', 'تأیید', 'check', 'wt-btn--primary')}
                ${a.proposed ? button('ai', 'تلاش دوباره', 'retry') : button('ai', 'ترجمه با هوش مصنوعی', 'sparkle')}
                ${button('cancel', 'انصراف')}
              </div>`;
    } else if (saved) {
      html = `<div class="wt-row">${word}
                <span class="wt-result">${esc(saved.translation)}</span>
                ${loggedIn ? `<span class="wt-tools">${iconButton('edit', 'ویرایش', 'pencil')}${iconButton('delete', 'حذف', 'trash', 'wt-icon-btn--danger')}</span>` : ''}
              </div>`;
    } else if (loggedIn) {
      html = `${error}
              <div class="wt-row">${word}
                ${button('ai', 'ترجمه با هوش مصنوعی', 'sparkle', 'wt-btn--primary')}
                ${iconButton('manual', 'نوشتن دستی', 'pencil')}
              </div>`;
    } else {
      html = `<div class="wt-row">${word}<span class="wt-muted">ترجمه‌ای ثبت نشده است.</span></div>`;
    }

    pop.dataset.state = a.state;
    pop.innerHTML = `<div class="wt-pop__main">${html}</div>`;
    wire();
    place();
    if (a.state === 'edit') {
      const input = pop.querySelector('.wt-input');
      if (input && document.activeElement !== input) { input.focus(); input.setSelectionRange(input.value.length, input.value.length); }
    }
  }

  function wire() {
    pop.querySelectorAll('[data-act]').forEach((b) => {
      b.addEventListener('click', () => act(b.getAttribute('data-act')));
    });
    const input = pop.querySelector('.wt-input');
    if (input) {
      input.addEventListener('input', () => { active.draft = input.value; if (active.error) { active.error = ''; const e = pop.querySelector('.wt-error'); if (e) { e.remove(); place(); } } });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); act('confirm'); }
      });
    }
  }

  async function act(name) {
    if (!active) return;
    const a = active;
    if (name === 'close' || name === 'cancel') { close(); return; }

    if (name === 'manual') { a.state = 'edit'; a.draft = ''; a.proposed = false; a.error = ''; render(); return; }

    if (name === 'edit') {
      const saved = savedFor(a.ctx, a.index);
      a.state = 'edit'; a.draft = saved ? saved.translation : ''; a.proposed = false; a.error = ''; render(); return;
    }

    if (name === 'delete') {
      try {
        await Store.deleteWordTranslation(a.ctx.surah, a.ctx.ayah, a.index);
        a.ctx.saved.delete(a.index);
        paintSpan(a.ctx, a.span);
        a.state = 'view'; a.error = '';
        if (active === a) render();
      } catch (e) { UI.toast('حذف ترجمه ناموفق بود'); }
      return;
    }

    if (name === 'ai') {
      const keepDraft = a.state === 'edit' ? a.draft : '';
      a.state = 'loading'; a.error = ''; render();
      const token = ++reqToken;
      aborter = new AbortController();
      try {
        const r = await Store.proposeWordTranslation({
          surah: a.ctx.surah, ayah: a.ctx.ayah, words: a.ctx.words, index: a.index,
          ayahTranslation: a.ctx.translation || '', model: CONFIG.getSelectedModelId(), signal: aborter.signal,
        });
        if (token !== reqToken || active !== a) return;
        const clean = cleanTranslation(r.translation);
        if (!clean) throw new Error('پاسخ مناسبی دریافت نشد؛ دوباره تلاش کنید');
        a.state = 'edit'; a.draft = clean; a.proposed = true; a.model = r.model; a.error = '';
      } catch (e) {
        if (token !== reqToken || active !== a || (e && e.name === 'AbortError')) return;
        a.state = keepDraft ? 'edit' : 'view';
        a.draft = keepDraft;
        a.error = (e && e.message) || 'ترجمه انجام نشد';
      } finally {
        if (aborter && token === reqToken) aborter = null;
      }
      if (active === a) render();
      return;
    }

    if (name === 'confirm') {
      const clean = cleanTranslation(a.draft);
      if (!clean) { a.error = 'فقط ترجمهٔ فارسی همین کلمه را بنویسید (بدون توضیح یا علامت اضافه).'; render(); return; }
      try {
        const row = await Store.saveWordTranslation({
          surah: a.ctx.surah, ayah: a.ctx.ayah, wordIndex: a.index, word: a.word,
          translation: clean, model: a.proposed ? a.model : null,
        });
        a.ctx.saved.set(a.index, row);
        paintSpan(a.ctx, a.span);
        a.state = 'view'; a.proposed = false; a.error = '';
        if (active === a) render();
      } catch (e) {
        a.error = (e && e.message) || 'ذخیره انجام نشد';
        if (active === a) render();
      }
    }
  }

  // ---------------------------------------------------------------
  // 6) جای‌گذاری کنار کلمه (بدون پوشاندن کلمه و سطر خودش)
  // ---------------------------------------------------------------
  function schedulePlace() {
    if (!active || rafPending) return;
    rafPending = true;
    requestAnimationFrame(() => { rafPending = false; place(); });
  }

  // The lowest y the popup may reach: above the floating tab bar on phones.
  function bottomLimit() {
    const vh = window.innerHeight;
    const bar = document.querySelector('.mobile-tabbar');
    if (bar && bar.getClientRects().length) {
      const top = bar.getBoundingClientRect().top;
      if (top > 0 && top < vh) return top - 8;
    }
    return vh - 8;
  }

  function place() {
    if (!active || !pop) return;
    const rect = active.span.getBoundingClientRect();
    const vw = window.innerWidth;
    const limit = bottomLimit();
    const offscreen = rect.bottom < 0 || rect.top > limit;
    pop.style.visibility = offscreen ? 'hidden' : 'visible';

    const pw = pop.offsetWidth; const ph = pop.offsetHeight;
    let x = rect.left + rect.width / 2 - pw / 2;
    x = Math.max(8, Math.min(x, vw - pw - 8));

    // Prefer below the word; go above it only when below does not fit.
    let y = rect.bottom + 6;
    let above = false;
    if (y + ph > limit) {
      if (rect.top - ph - 6 >= 8) { y = rect.top - ph - 6; above = true; }
      else y = Math.max(8, limit - ph);   // neither side fits: stay inside the screen
    }
    pop.style.left = x + 'px';
    pop.style.top = y + 'px';
    pop.classList.toggle('is-above', above);
    const arrow = Math.max(14, Math.min(rect.left + rect.width / 2 - x, pw - 14));
    pop.style.setProperty('--wt-arrow-x', arrow + 'px');
  }

  return { tokenize, markup, bind, close, cleanTranslation };
})();
