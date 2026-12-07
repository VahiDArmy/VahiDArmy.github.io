// =============================================================
// The "direct AI" panel of a word: opened from a small, quiet
// button in the word popup. The request goes from this device to
// OpenRouter with the person's own key (see js/direct-ai.js);
// the key, settings and conversations stay in localStorage.
// Only the confirmed translation of the word is saved the usual
// way (Store.saveWordTranslation).
// =============================================================
const WordChat = (function () {
  'use strict';

  const icon = (name, size) => UI.icon(name, size);
  const esc = (s) => UI.escapeHtml(s);

  let root = null;       // the overlay (built once)
  let q = {};            // elements of the overlay
  let S = null;          // the open session
  let stick = true;      // follow the stream to the end?
  let lastTop = 0;       // where the view was when we last looked at a scroll
  let expectedTop = -1;  // where our own last scroll left it
  let touchY = 0;
  const pending = new Set();
  let raf = 0;

  // ---------------------------------------------------------------
  // 1) Building the panel
  // ---------------------------------------------------------------
  function build() {
    if (root) return;
    root = document.createElement('div');
    root.className = 'wtx';
    root.hidden = true;
    root.dir = 'rtl';
    root.innerHTML = `
      <div class="wtx__scrim" data-act="close"></div>
      <section class="wtx__sheet" role="dialog" aria-modal="true" aria-label="هوش مصنوعی" tabindex="-1">
        <header class="wtx__head">
          <span class="wtx__word" data-q="word"></span>
          <span class="wtx__tools">
            <button type="button" class="wtx-ib" data-act="settings" aria-label="تنظیمات" aria-expanded="false">${icon('sliders', 18)}</button>
            <button type="button" class="wtx-ib" data-act="clear" aria-label="پاک کردن گفتگو">${icon('trash', 18)}</button>
            <button type="button" class="wtx-ib" data-act="close" aria-label="بستن">${icon('close', 18)}</button>
          </span>
        </header>

        <div class="wtx__settings" data-q="settings" hidden>
          <label class="wtx-field">
            <span class="wtx-field__label">کلید API</span>
            <span class="wtx-field__box">
              <input type="password" class="wtx-key" data-q="key" dir="ltr" placeholder="sk-or-v1-…" autocomplete="off" autocapitalize="off" spellcheck="false">
              <button type="button" class="wtx-ib wtx-ib--sm" data-act="reveal" aria-label="نمایش کلید">${icon('eye', 16)}</button>
              <button type="button" class="wtx-ib wtx-ib--sm" data-act="forget" aria-label="حذف کلید">${icon('trash', 16)}</button>
            </span>
          </label>
        </div>

        <div class="wtx__chatwrap">
          <div class="wtx__chat" data-q="chat" tabindex="-1">
            <div class="wtx__empty" data-q="empty">
              <button type="button" class="wtx-big" data-act="translate" aria-label="ترجمه">${icon('sparkle', 28)}</button>
            </div>
            <div class="wtx__list" data-q="list"></div>
          </div>
          <button type="button" class="wtx__jump" data-act="jump" data-q="jump" aria-label="آخرین پیام" hidden>${icon('arrowDown', 16)}</button>
        </div>

        <footer class="wtx__foot">
          <div class="wtx__bar">
            <select class="wtx-select" data-q="model" aria-label="مدل"></select>
            <button type="button" class="wtx-pill" data-act="reasoning" data-q="reasoning"></button>
            <button type="button" class="wtx-pill" data-act="chatmode" data-q="chatmode"></button>
            <button type="button" class="wtx-ib wtx-ib--accent" data-act="translate" data-q="translate" aria-label="ترجمه">${icon('sparkle', 18)}</button>
          </div>
          <div class="wtx__compose" data-q="compose" hidden>
            <textarea class="wtx-input" data-q="input" rows="1" dir="auto" placeholder="پیام…" enterkeyhint="send"></textarea>
            <button type="button" class="wtx-send" data-act="send" data-q="send" aria-label="ارسال">${icon('send', 18)}</button>
          </div>
          <div class="wtx__confirm">
            <input type="text" class="wt-input wtx-final" data-q="final" maxlength="60" dir="rtl" placeholder="ترجمهٔ کلمه" autocomplete="off" spellcheck="false" aria-label="ترجمهٔ کلمه">
            <button type="button" class="wt-btn wt-btn--primary" data-act="confirm">${icon('check')}<span>تأیید</span></button>
          </div>
          <div class="wt-error" data-q="error" role="alert" hidden></div>
        </footer>
      </section>

      <div class="wtx-raw" data-q="raw" hidden>
        <div class="wtx-raw__scrim" data-act="rawclose"></div>
        <div class="wtx-raw__card" role="dialog" aria-modal="true">
          <header class="wtx-raw__head">
            <strong data-q="rawtitle"></strong>
            <span class="wtx__tools">
              <button type="button" class="wtx-ib" data-act="rawcopy" aria-label="کپی">${icon('copy', 18)}</button>
              <button type="button" class="wtx-ib" data-act="rawclose" aria-label="بستن">${icon('close', 18)}</button>
            </span>
          </header>
          <pre class="wtx-raw__pre" data-q="rawtext" dir="ltr"></pre>
        </div>
      </div>`;
    document.body.appendChild(root);
    root.querySelectorAll('[data-q]').forEach((el) => { q[el.getAttribute('data-q')] = el; });

    root.addEventListener('click', onClick);
    q.key.addEventListener('input', () => { DirectAi.setKey(q.key.value); showError(); });
    q.key.addEventListener('change', () => { if (q.key.value.trim() && S && S.keyPrompted) toggleSettings(false); });
    q.model.addEventListener('change', () => {
      if (!S) return;
      S.model = q.model.value;                     // this chat only; the site-wide choice is left alone
      DirectAi.setThreadModel(S.tid, S.model);
      syncBar();
    });
    q.input.addEventListener('input', growInput);
    q.input.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
      if (window.matchMedia && matchMedia('(pointer: coarse)').matches) return;   // on phones Enter is a new line
      e.preventDefault();
      sendTyped();
    });
    q.final.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); confirmFinal(); } });
    q.chat.addEventListener('scroll', onScroll, { passive: true });
    // Reading back (wheel up, finger dragging down) takes over at once, before the next
    // streamed piece could pull the view away from under the reader. Nothing is
    // remembered between touches, so nothing can get stuck.
    q.chat.addEventListener('wheel', (e) => { if (e.deltaY < 0) takeOver(); }, { passive: true });
    q.chat.addEventListener('touchstart', (e) => { touchY = e.touches[0].clientY; }, { passive: true });
    q.chat.addEventListener('touchmove', (e) => {
      if (e.touches[0].clientY - touchY > 6) takeOver();      // total movement since the finger went down
    }, { passive: true });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !S) return;
      if (!q.raw.hidden) closeRaw(); else close();
    });
  }

  // ---------------------------------------------------------------
  // 2) Opening and closing
  // ---------------------------------------------------------------
  // opts: { ctx, index, word, saved }  (ctx comes from WordTranslate)
  function open(opts) {
    build();
    const { ctx, index, word } = opts;
    S = {
      ctx, index, word,
      tid: DirectAi.threadId(ctx.surah, ctx.ayah, index),
      busy: false, abort: null, picked: null, keyPrompted: false,
      els: new Map(),
    };
    S.prompt = DirectAi.systemPrompt({ surah: ctx.surah, ayah: ctx.ayah, words: ctx.words, index, reference: ctx.translation });
    // a chat keeps its own model; a new one starts with the site-wide choice
    S.model = DirectAi.getThreadModel(S.tid) || CONFIG.getSelectedModelId();

    q.word.textContent = word;
    q.key.value = DirectAi.getKey();
    q.key.type = 'password';
    q.final.value = (opts.saved && opts.saved.translation) || '';
    q.input.value = '';
    showError();
    fillModels();
    syncBar();
    renderAll();

    root.hidden = false;
    document.documentElement.classList.add('wtx-lock');
    void root.offsetWidth;                 // let the browser see the closed state first
    root.classList.add('is-open');
    fitViewport();
    if (window.visualViewport) {
      visualViewport.addEventListener('resize', fitViewport);
      visualViewport.addEventListener('scroll', fitViewport);
    }

    if (!DirectAi.getKey()) { S.keyPrompted = true; toggleSettings(true); setTimeout(() => q.key.focus(), 60); }
    else { toggleSettings(false); root.querySelector('.wtx__sheet').focus({ preventScroll: true }); }
    stick = true;
    requestAnimationFrame(() => toBottom());
  }

  function close() {
    if (!S) return;
    if (S.abort) { try { S.abort.abort(); } catch (e) {} }
    closeRaw();
    root.classList.remove('is-open');
    const done = () => { if (!S) { root.hidden = true; } };
    document.documentElement.classList.remove('wtx-lock');
    if (window.visualViewport) {
      visualViewport.removeEventListener('resize', fitViewport);
      visualViewport.removeEventListener('scroll', fitViewport);
    }
    S = null;
    setTimeout(done, 260);
  }

  // The on-screen keyboard shrinks the visible area, not the page: follow it.
  function fitViewport() {
    const vv = window.visualViewport;
    if (!vv || !root) return;
    root.style.setProperty('--wtx-kb', Math.max(0, window.innerHeight - vv.height - vv.offsetTop) + 'px');
    root.style.setProperty('--wtx-vh', vv.height + 'px');
  }

  // ---------------------------------------------------------------
  // 3) Clicks
  // ---------------------------------------------------------------
  function onClick(e) {
    const modelBtn = e.target.closest('[data-model-of]');
    if (modelBtn) { showRawResponse(modelBtn.getAttribute('data-model-of')); return; }
    const reqBtn = e.target.closest('[data-request-of]');
    if (reqBtn) { showRawRequest(reqBtn.getAttribute('data-request-of')); return; }
    const pickBtn = e.target.closest('[data-pick-of]');
    if (pickBtn) { pick(pickBtn.getAttribute('data-pick-of')); return; }
    const btn = e.target.closest('[data-act]');
    if (!btn || !S) return;
    const act = btn.getAttribute('data-act');
    if (act === 'close') close();
    else if (act === 'settings') toggleSettings();
    else if (act === 'reveal') {
      const show = q.key.type === 'password';
      q.key.type = show ? 'text' : 'password';
      btn.innerHTML = icon(show ? 'eyeOff' : 'eye', 16);
    }
    else if (act === 'forget') { q.key.value = ''; DirectAi.setKey(''); q.key.focus(); }
    else if (act === 'clear') clearThread();
    else if (act === 'translate') { if (S.busy) stop(); else translate(); }
    else if (act === 'send') { if (S.busy) stop(); else sendTyped(); }
    else if (act === 'reasoning') {
      if (DirectAi.reasoningLocked(S.model)) return;
      DirectAi.setReasoning(!DirectAi.getReasoning()); syncBar();
    }
    else if (act === 'chatmode') { DirectAi.setChat(!DirectAi.getChat()); syncBar(); }
    else if (act === 'jump') { stick = true; toBottom(); q.jump.hidden = true; }
    else if (act === 'confirm') confirmFinal();
    else if (act === 'rawclose') closeRaw();
    else if (act === 'rawcopy') copyRaw(btn);
  }

  function toggleSettings(force) {
    const show = force === undefined ? q.settings.hidden : !!force;
    q.settings.hidden = !show;
    root.querySelector('[data-act="settings"]').setAttribute('aria-expanded', String(show));
  }

  // ---------------------------------------------------------------
  // 4) Toolbar: model, reasoning, chat
  // ---------------------------------------------------------------
  // Models of this chat that are not in the site's list stay selectable too: after the first
  // answer the chat runs on the model the router really picked, and the person can come back to it.
  function fillModels() {
    const list = CONFIG.OPENROUTER_MODELS || [];
    const known = new Set(list.map((m) => m.id));
    const used = [S.model].concat(messages().map((m) => m.model).filter(Boolean));
    const extra = Array.from(new Set(used)).filter((id) => !known.has(id))
      .map((id) => `<option value="${esc(id)}">${esc(DirectAi.modelLabel(id))}</option>`).join('');
    q.model.innerHTML = extra + list.map((m) => `<option value="${esc(m.id)}">${esc(m.name)}</option>`).join('');
    q.model.value = S.model;
  }

  // The same sparkle asks for the first translation, and later — with the chat on —
  // asks again for the exact meaning, taking the conversation into account.
  function asksAgain() {
    return DirectAi.getChat() && messages().some((m) => m.role === 'assistant' && m.status !== 'error');
  }

  function syncBar() {
    if (!S) return;
    q.model.value = S.model;
    const locked = DirectAi.reasoningLocked(S.model);
    const on = locked || DirectAi.getReasoning();
    q.reasoning.innerHTML = `${icon(locked ? 'lock' : 'bulb', 15)}<span>استدلال</span>`;
    q.reasoning.setAttribute('aria-pressed', String(on));
    q.reasoning.setAttribute('aria-disabled', String(locked));
    q.reasoning.classList.toggle('is-locked', locked);
    q.reasoning.title = locked ? 'برای این مدل همیشه روشن است' : '';
    const chat = DirectAi.getChat();
    q.chatmode.innerHTML = `${icon('chat', 15)}<span>چت</span>`;
    q.chatmode.setAttribute('aria-pressed', String(chat));
    q.compose.hidden = !chat;
    const busy = !!S.busy;
    const label = busy ? 'توقف' : (asksAgain() ? 'ترجمهٔ دقیق دوباره با توجه به گفتگو' : 'ترجمه');
    q.translate.innerHTML = icon(busy ? 'stop' : 'sparkle', 18);
    q.translate.setAttribute('aria-label', label);
    q.translate.title = label;
    q.send.innerHTML = icon(busy ? 'stop' : 'send', 18);
    q.send.setAttribute('aria-label', busy ? 'توقف' : 'ارسال');
    q.send.classList.toggle('is-stop', busy);
  }

  function growInput() {
    q.input.style.height = 'auto';
    q.input.style.height = Math.min(q.input.scrollHeight, 112) + 'px';
  }

  // ---------------------------------------------------------------
  // 5) Sending
  // ---------------------------------------------------------------
  function sendTyped() {
    const text = q.input.value.trim();
    if (!text) return;
    q.input.value = '';
    growInput();
    send(text, text, 'chat');
  }

  // The sparkle: the first translation or — once there is a conversation — a new, exact one
  function translate() {
    if (asksAgain()) send(DirectAi.RETRANSLATE_REQUEST, 'ترجمهٔ دقیق دوباره', 'retranslate');
    else send(DirectAi.TRANSLATE_REQUEST, 'ترجمه', 'translate');
  }

  function stop() { if (S && S.abort) S.abort.abort(); }

  function showError(summary, detail) {
    if (!summary) { q.error.hidden = true; q.error.innerHTML = ''; return; }
    q.error.innerHTML = `<span>${esc(summary)}</span>${detail ? `<code dir="auto">${esc(detail)}</code>` : ''}`;
    q.error.hidden = false;
  }

  async function send(content, label, kind) {
    if (!S || S.busy) return;
    if (!DirectAi.getKey()) {
      toggleSettings(true);
      q.key.focus();
      showError('کلید API وارد نشده است');
      return;
    }
    showError();

    const session = S;
    const modelId = session.model;
    const chatMode = DirectAi.getChat();
    const history = DirectAi.getMessages(session.tid).slice();
    const firstAnswer = !history.some((m) => m.role === 'assistant' && m.status !== 'error');
    const userMsg = DirectAi.newMessage('user', { content, label, kind });
    const aiMsg = DirectAi.newMessage('assistant', { status: 'streaming', requestedModel: modelId, model: null, reasoning: '', kind });
    DirectAi.addMessage(session.tid, userMsg);
    DirectAi.addMessage(session.tid, aiMsg);
    DirectAi.saveThread(session.tid);
    appendMessage(userMsg);
    appendMessage(aiMsg);
    stick = true;
    toBottom();

    session.busy = true;
    session.abort = new AbortController();
    syncBar();

    const reasoning = DirectAi.reasoningLocked(modelId) ? true : DirectAi.getReasoning();
    try {
      const { request, acc, status } = await DirectAi.ask({
        modelId,
        messages: DirectAi.buildMessages(session.prompt, history, content, chatMode),
        reasoning,
        signal: session.abort.signal,
        onRequest: (req) => { aiMsg.request = req; },
        onUpdate: (snap) => {
          aiMsg.content = snap.content;
          aiMsg.reasoning = snap.reasoning;
          if (snap.model) aiMsg.model = snap.model;
          schedule(aiMsg);
        },
      });
      const out = acc.result();
      Object.assign(aiMsg, {
        content: out.content, reasoning: out.reasoning || aiMsg.reasoning, model: out.model || aiMsg.model,
        provider: out.provider, finish: out.finish, nativeFinish: out.nativeFinish,
        rawMeta: out.rawMeta, rawExtra: out.rawExtra, events: out.events, unparsed: out.unparsed,
        http: { status }, request,
      });
      if (out.error) {
        aiMsg.status = 'error';
        aiMsg.error = { message: 'پاسخ در میانه قطع شد', detail: JSON.stringify(out.error) };
        aiMsg.errorRaw = out.error;
      } else if (acc.stopped) {
        aiMsg.status = 'stopped';
      } else if (!DirectAi.splitThink(out.content).answer.trim()) {
        aiMsg.status = 'error';
        aiMsg.error = { message: 'مدل پاسخی نداد', detail: `finish_reason: ${out.finish || 'unknown'}${out.reasoning ? ' — only reasoning text arrived' : ''}` };
      } else {
        aiMsg.status = 'done';
      }
    } catch (err) {
      if (err && err.name === 'AbortError') {
        aiMsg.status = 'stopped';
      } else {
        aiMsg.status = 'error';
        aiMsg.error = { message: (err && err.message) || 'درخواست انجام نشد', detail: (err && err.detail) || String(err) };
        aiMsg.http = { status: (err && err.status) || 0, body: (err && err.bodyText) || '' };
        if (err && err.request) aiMsg.request = err.request;
      }
    }
    session.busy = false;
    session.abort = null;
    // the first answer settles which model this chat goes on with: the one the router really
    // picked (unless the person chose another one in the meantime)
    if (firstAnswer && aiMsg.status !== 'error' && DirectAi.isRouter(modelId) && session.model === modelId && aiMsg.model && aiMsg.model !== modelId) {
      session.model = aiMsg.model;
      DirectAi.setThreadModel(session.tid, aiMsg.model);
    }
    DirectAi.saveThread(session.tid);
    if (S !== session) return;                       // the panel was closed meanwhile
    fillModels();
    syncBar();
    paint(aiMsg);
    follow();
    // the answer's translation goes straight into the box to be confirmed
    const cand = aiMsg.status === 'done' ? candidateOf(aiMsg) : null;
    if (cand) setFinal(cand, aiMsg, true);
  }

  // ---------------------------------------------------------------
  // 6) Messages on screen
  // ---------------------------------------------------------------
  function messages() { return S ? DirectAi.getMessages(S.tid) : []; }

  function renderAll() {
    q.list.innerHTML = '';
    S.els.clear();
    const list = messages();
    q.empty.hidden = list.length > 0;
    list.forEach((m) => q.list.appendChild(createEl(m)));
    list.forEach(paint);
    syncBar();
  }

  function appendMessage(m) {
    q.empty.hidden = true;
    q.list.appendChild(createEl(m));
    paint(m);
  }

  function createEl(m) {
    const el = document.createElement('article');
    el.dataset.id = m.id;
    if (m.role === 'user') {
      el.className = 'wtx-msg wtx-msg--user';
      el.innerHTML = '<div class="wtx-bubble" dir="auto"></div>';
      S.els.set(m.id, { el, bubble: el.firstChild });
    } else {
      el.className = 'wtx-msg wtx-msg--ai';
      el.innerHTML = `
        <header class="wtx-msg__head">
          <button type="button" class="wtx-model" data-model-of="${m.id}"><i class="wtx-model__dot"></i><span class="wtx-model__name"></span></button>
          <button type="button" class="wtx-req" data-request-of="${m.id}" aria-label="درخواست کامل"></button>
        </header>
        <details class="wtx-think" hidden>
          <summary>${icon('bulb', 14)}<span>استدلال</span><i class="wtx-think__live"></i>${icon('chevron', 14)}</summary>
          <div class="wtx-think__body" dir="auto"></div>
        </details>
        <div class="wtx-msg__text" dir="auto"></div>
        <div class="wt-error" role="alert" hidden></div>
        <div class="wtx-msg__foot" hidden></div>`;
      S.els.set(m.id, {
        el,
        model: el.querySelector('.wtx-model'),
        name: el.querySelector('.wtx-model__name'),
        req: el.querySelector('.wtx-req'),
        think: el.querySelector('.wtx-think'),
        thinkBody: el.querySelector('.wtx-think__body'),
        text: el.querySelector('.wtx-msg__text'),
        error: el.querySelector('.wt-error'),
        foot: el.querySelector('.wtx-msg__foot'),
      });
    }
    return el;
  }

  function renderBody(text) {
    if (!text) return '';
    return (typeof AiFormat !== 'undefined' && AiFormat.renderMarkdown)
      ? AiFormat.renderMarkdown(text)
      : esc(text).replace(/\n/g, '<br>');
  }

  // The name of the AI that really answered. "openrouter/free" is only a router,
  // so until the answer says who it is, no name is shown.
  function nameOf(m) {
    if (m.model) return { label: DirectAi.modelLabel(m.model), title: m.model, known: true };
    if (DirectAi.isRouter(m.requestedModel)) return { label: m.status === 'streaming' ? '…' : 'مدل نامشخص', title: '', known: false };
    return { label: DirectAi.modelLabel(m.requestedModel), title: m.requestedModel, known: true };
  }

  function paint(m) {
    const r = S && S.els.get(m.id);
    if (!r) return;
    if (m.role === 'user') { r.bubble.textContent = m.label || m.content; return; }

    const streaming = m.status === 'streaming';
    r.el.classList.toggle('is-streaming', streaming);
    r.el.classList.toggle('is-failed', m.status === 'error');
    const who = nameOf(m);
    r.name.textContent = who.label;
    r.model.title = who.title;
    r.model.classList.toggle('is-unknown', !who.known);
    r.req.hidden = !m.request;

    const parts = DirectAi.splitThink(m.content);
    const thinking = m.reasoning || parts.thinking;
    r.think.hidden = !thinking;
    r.think.classList.toggle('is-live', streaming && !!thinking && !parts.answer);
    if (thinking && r.thinkBody.textContent !== thinking) r.thinkBody.textContent = thinking;

    const hasAnswer = !!parts.answer;
    if (hasAnswer) r.text.innerHTML = renderBody(parts.answer);
    else r.text.innerHTML = streaming ? '<span class="wtx-dots" aria-label="در حال دریافت"><i></i><i></i><i></i></span>' : '';

    if (m.error) {
      r.error.innerHTML = `<span>${esc(m.error.message)}</span>${m.error.detail ? `<code dir="auto">${esc(m.error.detail)}</code>` : ''}`;
      r.error.hidden = false;
    } else {
      r.error.hidden = true;
    }

    // the translation found in this answer, ready to be taken
    const cand = !streaming ? candidateOf(m) : null;
    if (cand) {
      r.foot.innerHTML = `<button type="button" class="wtx-pick" data-pick-of="${m.id}">${icon('enter', 14)}<span>${esc(cand)}</span></button>`;
      r.foot.hidden = false;
    } else {
      r.foot.hidden = true;
      r.foot.innerHTML = '';
    }
  }

  function candidateOf(m) {
    if (m.role !== 'assistant' || m.status === 'error' || m.status === 'streaming') return null;
    const raw = DirectAi.extractCandidate(m.content, { bare: m.kind !== 'chat' });
    if (!raw) return null;
    return WordTranslate.checkTranslation(raw).value || null;
  }

  function schedule(m) {
    pending.add(m);
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const batch = Array.from(pending);
      pending.clear();
      batch.forEach(paint);
      follow();
    });
  }

  // ---------------------------------------------------------------
  // 7) Following the stream (auto-scroll)
  // ---------------------------------------------------------------
  // The view stays on the newest text while the reader leaves it alone. Scrolling back
  // takes over; getting back to the end hands it over again. Everything — the reasoning
  // too — lives in this one scroll view, so "the end" is always the newest piece.
  const gap = () => q.chat.scrollHeight - q.chat.scrollTop - q.chat.clientHeight;

  function toBottom() {
    q.chat.scrollTop = q.chat.scrollHeight;
    expectedTop = lastTop = q.chat.scrollTop;
  }

  function takeOver() {
    if (q.chat.scrollTop <= 0) return;              // nothing above: not a way of reading back
    stick = false;
    q.jump.hidden = gap() <= 1;
  }

  function follow() {
    if (!S) return;
    if (stick) toBottom();
    q.jump.hidden = stick || gap() <= 1;
  }

  function onScroll() {
    const top = q.chat.scrollTop;
    const g = gap();
    if (g <= 1) {                                   // at the very end (also after the content got shorter)
      stick = true;
      lastTop = top;
    } else if (Math.abs(top - expectedTop) > 1) {   // a scroll that was not ours
      const movedUp = top < lastTop - 1;
      const movedDown = top > lastTop + 1;
      lastTop = top;
      if (movedUp) stick = false;                   // reading back
      else if (movedDown && g <= 24) stick = true;  // reading forward, close to the end again
    }
    q.jump.hidden = stick || g <= 1;
  }

  // ---------------------------------------------------------------
  // 8) The translation to confirm
  // ---------------------------------------------------------------
  function setFinal(value, msg, flash) {
    q.final.value = value;
    S.picked = { value, model: msg ? (msg.model || msg.requestedModel || null) : null };
    showError();
    if (flash) {
      q.final.classList.remove('is-fresh');
      void q.final.offsetWidth;
      q.final.classList.add('is-fresh');
    }
  }

  function pick(id) {
    const m = messages().find((x) => x.id === id);
    const cand = m && candidateOf(m);
    if (cand) setFinal(cand, m, true);
  }

  async function confirmFinal() {
    if (!S) return;
    const checked = WordTranslate.checkTranslation(q.final.value);
    if (!checked.value) { showError(checked.reason); return; }
    const session = S;
    // the AI is named only when the saved text is the one it gave
    const model = session.picked && session.picked.value === checked.value ? session.picked.model : null;
    try {
      const row = await Store.saveWordTranslation({
        surah: session.ctx.surah, ayah: session.ctx.ayah, wordIndex: session.index,
        word: session.word, translation: checked.value, model,
      });
      session.ctx.saved.set(session.index, row);
      UI.toast('ثبت شد ✓');
      close();
    } catch (e) {
      if (e && e.isWordError) showError(e.message, e.detail);
      else {
        const parts = [e && e.code, e && e.message, e && e.details, e && e.hint].filter(Boolean);
        showError('ذخیرهٔ ترجمه انجام نشد', parts.join(' — ') || String(e));
      }
    }
  }

  function clearThread() {
    if (!S) return;
    if (!messages().length) return;
    if (!window.confirm('گفتگوی این کلمه پاک شود؟')) return;
    stop();
    DirectAi.clearThread(S.tid);
    renderAll();
    showError();
  }

  // ---------------------------------------------------------------
  // 9) The raw views
  // ---------------------------------------------------------------
  function openRaw(title, text) {
    q.rawtitle.textContent = title;
    q.rawtext.textContent = text;
    q.raw.hidden = false;
    q.raw.scrollTop = 0;
    q.rawtext.scrollTop = 0;
  }

  function closeRaw() { if (q.raw) q.raw.hidden = true; }

  function showRawResponse(id) {
    const m = messages().find((x) => x.id === id);
    if (!m) return;
    const raw = DirectAi.rawResponse(m);
    const status = m.http && m.http.status ? `HTTP ${m.http.status}\n\n` : '';
    openRaw('پاسخ خام', status + DirectAi.compactJson(raw));
  }

  function showRawRequest(id) {
    const m = messages().find((x) => x.id === id);
    if (!m || !m.request) return;
    openRaw('درخواست کامل', DirectAi.describeRequest(m.request));
  }

  async function copyRaw(btn) {
    try { await navigator.clipboard.writeText(q.rawtext.textContent); UI.toast('کپی شد'); }
    catch (e) {
      const sel = window.getSelection(); const range = document.createRange();
      range.selectNodeContents(q.rawtext); sel.removeAllRanges(); sel.addRange(range);
    }
  }

  return { open, close, isOpen: () => !!S };
})();
