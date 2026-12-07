// =============================================================
// Direct AI — asks OpenRouter straight from this device with the
// person's own key. Nothing in this file touches the page (the
// interface is js/word-chat.js). Everything it remembers (key,
// settings, conversations) lives in localStorage on this device.
// =============================================================
const DirectAi = (function () {
  'use strict';

  const STORAGE_KEY = 'wt-direct-ai';
  const MAX_THREADS = 25;        // least recently used conversations go first
  const MAX_CHARS = 3000000;     // stay well inside the ~5 MB localStorage quota

  function baseUrl() {
    return (typeof CONFIG !== 'undefined' && CONFIG.OPENROUTER_BASE_URL) || 'https://openrouter.ai/api/v1';
  }

  // ---------------------------------------------------------------
  // 1) Stored state
  // ---------------------------------------------------------------
  function blank() {
    return { v: 2, key: '', chat: true, reasoning: true, locked: {}, noSystem: {}, threads: {} };
  }

  function load() {
    try {
      const o = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (o && (o.v === 1 || o.v === 2)) {
        const s = Object.assign(blank(), o, { v: 2 });
        if (o.v === 1) s.chat = true;     // version 1 started with chat switched off; chat is the normal mode now
        s.locked = o.locked || {};
        s.noSystem = o.noSystem || {};
        s.threads = o.threads || {};
        // an answer that was cut off by closing the page is simply a stopped one
        Object.values(s.threads).forEach((t) => (t.messages || []).forEach((m) => {
          if (m.status === 'streaming') m.status = 'stopped';
        }));
        return s;
      }
    } catch (e) { /* unreadable storage: start clean */ }
    return blank();
  }

  let state = load();

  function persist() {
    const oldestFirst = () => Object.keys(state.threads)
      .sort((a, b) => (state.threads[a].updated || 0) - (state.threads[b].updated || 0));
    while (Object.keys(state.threads).length > MAX_THREADS) delete state.threads[oldestFirst()[0]];
    for (;;) {
      try {
        const json = JSON.stringify(state);
        if (json.length > MAX_CHARS) throw new Error('over the size budget');
        localStorage.setItem(STORAGE_KEY, json);
        return true;
      } catch (e) {
        const order = oldestFirst();
        if (order.length <= 1) return false;   // never drop the conversation in use
        delete state.threads[order[0]];
      }
    }
  }

  const getKey = () => state.key;
  function setKey(k) { state.key = String(k || '').trim(); persist(); }
  const getChat = () => !!state.chat;
  function setChat(on) { state.chat = !!on; persist(); }
  const getReasoning = () => state.reasoning !== false;
  function setReasoning(on) { state.reasoning = !!on; persist(); }

  // ---------------------------------------------------------------
  // 2) Models and reasoning
  // ---------------------------------------------------------------
  const curated = (id) => ((typeof CONFIG !== 'undefined' && CONFIG.OPENROUTER_MODELS) || []).find((m) => m.id === id) || null;
  const isRouter = (id) => !!(curated(id) && curated(id).auto);

  // Models that always think. Anything else can be switched off; if a model
  // turns out to think anyway, that is noticed and remembered (see lockReasoning).
  const ALWAYS_REASONS = /(?:^|[\/_-])(?:r1|o1|o3|o4)(?:[-:_.]|$)|deepseek-r1|reasoner|qwq|-thinking|-reasoning/i;

  function reasoningLocked(id) {
    return !!(id && (state.locked[id] || ALWAYS_REASONS.test(id)));
  }

  function lockReasoning(id) {
    // "openrouter/free" is a router: which model answers changes, so it is never locked as a whole
    if (!id || isRouter(id) || state.locked[id]) return;
    state.locked[id] = true;
    persist();
  }

  // Short name of a model for the interface (the full id stays in the raw views).
  function modelLabel(id) {
    if (!id) return '';
    const m = curated(id);
    if (m && !m.auto) return m.name;
    return String(id).replace(/^[^/]+\//, '').replace(/:free$/, '');
  }

  // ---------------------------------------------------------------
  // 3) What the model is told
  // ---------------------------------------------------------------
  const RULES = `You help translate ONE token of Quranic Arabic into Persian (Farsi), and you talk with the person about it.

THE TRANSLATION
The translation you give is placed, exactly as you write it, into a running Persian translation of the verse, between the translations of the neighbouring tokens. So it must be the Persian equivalent of this token: nothing more and nothing less.
1. Translate everything the token contains. Arabic attaches small words directly to a token (conjunctions, prepositions, the definite article, emphatic or future particles) and attaches pronouns to its end. Every such part must appear in the Persian, in natural Persian word order. Leaving one out changes the meaning, so it is wrong.
2. Add nothing the token does not contain. Do not borrow words from neighbouring tokens. Do not explain, interpret, or give alternatives, synonyms, notes or parentheses inside the translation.
3. Choose the sense the token actually has in this verse. Use the verse only to decide between possible senses.
4. For verbs keep the person, number, gender, tense and mood of the token. For nouns keep number and state.
5. Write plain, current Persian that reads naturally when joined with its neighbours. Do not copy neighbouring words from the reference translation.

HOW TO ANSWER
6. When the message is "Translate the target token." (or the same request "again, taking our conversation so far into account"), reply with exactly one line and nothing else:
ترجمه: <Persian text>
The Persian text contains Persian words only: no Latin letters, no digits, no quotation marks, brackets or colons, no final punctuation. For the "again" form, use everything that has been said in this conversation.
7. Every other message is an ordinary conversation about the token, the verse or the translation. Answer it naturally, in the language the person writes in, as briefly or as fully as the question needs. Only when your answer gives or changes the translation of the token, finish it with the same "ترجمه:" line.
8. Earlier assistant messages in this conversation are your own earlier replies, even if a different model wrote some of them. Stay consistent with them unless you are asked to change something.`;

  function systemPrompt({ surah, ayah, words, index, reference }) {
    return RULES + `\n\nVerse ${surah}:${ayah}, tokens in order:\n` +
      words.map((w, i) => `${i + 1}. ${w}`).join('\n') +
      `\n\nTarget token: #${index + 1}  ${words[index]}\n` +
      (reference ? `\nReference Persian translation of the whole verse (only to help choose the sense; do not copy its wording unless it is exactly this token's meaning):\n${String(reference).slice(0, 1500)}\n` : '');
  }

  const TRANSLATE_REQUEST = 'Translate the target token.';
  const RETRANSLATE_REQUEST = 'Translate the target token again, taking our conversation so far into account.';

  // ---------------------------------------------------------------
  // 4) Conversations (one per word)
  // ---------------------------------------------------------------
  const threadId = (surah, ayah, index) => `${surah}:${ayah}:${index}`;
  const getMessages = (id) => (state.threads[id] && state.threads[id].messages) || [];

  function addMessage(id, msg) {
    const t = state.threads[id] || (state.threads[id] = { updated: Date.now(), messages: [] });
    t.messages.push(msg);
    return msg;
  }

  function saveThread(id) {
    if (state.threads[id]) state.threads[id].updated = Date.now();
    return persist();
  }

  const getThreadModel = (id) => (state.threads[id] && state.threads[id].model) || null;

  function setThreadModel(id, model) {
    const t = state.threads[id] || (state.threads[id] = { updated: Date.now(), messages: [] });
    t.model = model;
    persist();
  }

  function clearThread(id) {
    delete state.threads[id];
    persist();
  }

  function newMessage(role, extra) {
    return Object.assign({
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      role,
      content: '',
      ts: Date.now(),
    }, extra || {});
  }

  // Some models write their thinking inline between <think> tags.
  function splitThink(content) {
    const text = String(content || '');
    const open = /^\s*<think>/i.exec(text);
    if (!open) return { thinking: '', answer: text };
    const rest = text.slice(open[0].length);
    const end = rest.search(/<\/think>/i);
    if (end === -1) return { thinking: rest, answer: '' };
    return { thinking: rest.slice(0, end), answer: rest.slice(end + '</think>'.length).replace(/^\s+/, '') };
  }

  // The conversation as the model receives it. Earlier answers are sent as the
  // model's own replies whichever model wrote them, so switching models in the
  // middle of a chat just continues it.
  function buildMessages(prompt, history, userContent, chatMode) {
    const turns = [];
    if (chatMode) {
      for (const m of history || []) {
        if (m.role === 'user' && m.content) turns.push({ role: 'user', content: m.content });
        else if (m.role === 'assistant' && m.status !== 'error') {
          const answer = splitThink(m.content).answer.trim();
          if (answer) turns.push({ role: 'assistant', content: answer });
        }
      }
    }
    turns.push({ role: 'user', content: userContent });
    // some providers insist on strictly alternating roles
    const merged = [];
    for (const t of turns) {
      const last = merged[merged.length - 1];
      if (last && last.role === t.role) last.content += '\n\n' + t.content;
      else merged.push({ role: t.role, content: t.content });
    }
    return [{ role: 'system', content: prompt }, ...merged];
  }

  function mergeSystemIntoUser(messages) {
    if (!messages.length || messages[0].role !== 'system') return messages;
    const [sys, ...rest] = messages;
    const first = rest.findIndex((m) => m.role === 'user');
    if (first === -1) return rest;
    return rest.map((m, i) => (i === first ? { role: 'user', content: sys.content + '\n\n' + m.content } : m));
  }

  function buildRequest(modelId, messages, reasoningOn) {
    return {
      method: 'POST',
      url: baseUrl() + '/chat/completions',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + state.key },
      body: { model: modelId, messages, stream: true, temperature: 0.2, reasoning: { enabled: !!reasoningOn } },
    };
  }

  // ---------------------------------------------------------------
  // 5) Reading the stream
  // ---------------------------------------------------------------
  function createSseParser(onData) {
    let buf = '';
    function line(l) {
      if (!l || l.charAt(0) === ':') return;            // blank line or keep-alive comment
      if (l.slice(0, 5) !== 'data:') return;
      const payload = l.slice(5).trim();
      if (!payload || payload === '[DONE]') return;
      onData(payload);
    }
    return {
      push(text) {
        buf += text;
        const parts = buf.split(/\r?\n/);
        buf = parts.pop();
        parts.forEach(line);
      },
      flush() {
        if (buf.trim()) line(buf);
        buf = '';
      },
    };
  }

  // Gathers the chunks into one answer and keeps everything it was given.
  function createAccumulator() {
    const meta = {};
    const message = { role: 'assistant', content: '', reasoning: '' };
    let finish = null;
    let nativeFinish = null;
    let error = null;
    let events = 0;
    const unparsed = [];

    function push(c) {
      events++;
      for (const k of ['id', 'object', 'created', 'model', 'provider', 'system_fingerprint', 'service_tier']) {
        if (c[k] != null) meta[k] = c[k];
      }
      if (c.usage) meta.usage = c.usage;
      if (c.error) error = c.error;
      const choice = c.choices && c.choices[0];
      if (!choice) return;
      const part = choice.delta || choice.message || {};
      for (const k of Object.keys(part)) {
        const v = part[k];
        if (v == null) continue;
        if (k === 'role') message.role = v;
        else if ((k === 'content' || k === 'reasoning') && typeof v === 'string') message[k] += v;
        else if (Array.isArray(v) && Array.isArray(message[k])) message[k] = message[k].concat(v);
        else if (typeof v === 'string' && typeof message[k] === 'string') message[k] += v;
        else message[k] = v;
      }
      if (choice.finish_reason) finish = choice.finish_reason;
      if (choice.native_finish_reason) nativeFinish = choice.native_finish_reason;
    }

    function reasoning() {
      if (message.reasoning) return message.reasoning;
      if (Array.isArray(message.reasoning_details)) {
        const t = message.reasoning_details.map((d) => (d && (d.text || d.summary)) || '').join('');
        if (t) return t;
      }
      return splitThink(message.content).thinking;
    }

    return {
      push,
      unparsedChunk(payload) { unparsed.push(payload); },
      stopped: false,
      snapshot() {
        return {
          model: meta.model || null,
          provider: meta.provider || null,
          content: message.content,
          reasoning: reasoning(),
          finish,
          error,
        };
      },
      // what is worth keeping with the message
      result() {
        const extra = Object.assign({}, message);
        delete extra.content; delete extra.reasoning; delete extra.role;
        return {
          model: meta.model || null,
          provider: meta.provider || null,
          content: message.content,
          reasoning: message.reasoning,
          finish,
          nativeFinish,
          error,
          rawMeta: meta,
          rawExtra: extra,
          events,
          unparsed,
        };
      },
    };
  }

  // ---------------------------------------------------------------
  // 6) Errors the person can act on (short sentence + exact reason)
  // ---------------------------------------------------------------
  function aiError(message, detail, status) {
    const e = new Error(message);
    e.isWordError = true;               // the popup already knows how to show these
    e.detail = detail || '';
    e.status = status || null;
    return e;
  }

  function httpError(status, text) {
    let j = null;
    try { j = JSON.parse(text); } catch (e) { /* plain text body */ }
    const said = j && j.error && (typeof j.error === 'string' ? j.error : j.error.message);
    const meta = j && j.error && j.error.metadata ? ' ' + JSON.stringify(j.error.metadata).slice(0, 300) : '';
    const detail = `HTTP ${status}${said ? ' — ' + said : (text ? ' — ' + String(text).slice(0, 300) : '')}${meta}`;
    let summary;
    if (status === 401) summary = 'کلید API نامعتبر است';
    else if (status === 402) summary = 'اعتبار حساب کافی نیست';
    else if (status === 403) summary = 'دسترسی رد شد';
    else if (status === 404) summary = 'مدل پیدا نشد';
    else if (status === 408) summary = 'مهلت پاسخ تمام شد';
    else if (status === 429) summary = 'تعداد درخواست‌ها زیاد است؛ کمی بعد دوباره تلاش کنید';
    else if (status >= 500) summary = 'سرویس هوش مصنوعی خطا برگرداند';
    else summary = 'درخواست پذیرفته نشد';
    const e = aiError(summary, detail, status);
    e.bodyText = String(text || '');
    return e;
  }

  async function networkError(url, original) {
    const reason = String((original && original.message) || original);
    const detail = `${reason} — POST ${url}`;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return aiError('دستگاه به اینترنت وصل نیست', detail);
    let reachable = true;
    try { await fetch(baseUrl() + '/models', { mode: 'no-cors' }); } catch (e) { reachable = false; }
    if (!reachable) return aiError('به سرور OpenRouter نمی‌رسد؛ اینترنت یا فیلترشکن را بررسی کنید', detail);
    return aiError('مرورگر درخواست را به OpenRouter نفرستاد', detail);
  }

  const mentionsMandatoryReasoning = (e) => e.status === 400 && /reasoning/i.test(e.bodyText || '') &&
    /(cannot|can't|can not|not\s+(?:be\s+)?(?:disabled|turned off|supported)|mandatory|required|must|always)/i.test(e.bodyText || '');
  const mentionsSystemRole = (e) => e.status === 400 && /(system|developer)\s*(?:instruction|prompt|role|message)/i.test(e.bodyText || '');

  // ---------------------------------------------------------------
  // 7) One request
  // ---------------------------------------------------------------
  async function execute(request, { signal, onUpdate }) {
    const acc = createAccumulator();
    let res;
    try {
      res = await fetch(request.url, {
        method: request.method,
        headers: request.headers,
        body: JSON.stringify(request.body),
        signal,
      });
    } catch (e) {
      if (e && e.name === 'AbortError') throw e;
      throw await networkError(request.url, e);
    }
    if (!res.ok) throw httpError(res.status, await res.text().catch(() => ''));
    acc.status = res.status;

    const parser = createSseParser((payload) => {
      let chunk;
      try { chunk = JSON.parse(payload); } catch (e) { acc.unparsedChunk(payload); return; }
      acc.push(chunk);
      if (onUpdate) onUpdate(acc.snapshot());
    });

    if (!res.body || !res.body.getReader) {           // no streaming support: read it all
      parser.push(await res.text());
      parser.flush();
      return acc;
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        parser.push(decoder.decode(value, { stream: true }));
      }
      parser.push(decoder.decode());
      parser.flush();
    } catch (e) {
      if (!e || e.name !== 'AbortError') throw await networkError(request.url, e);
      acc.stopped = true;                              // the person pressed stop: keep what arrived
    }
    return acc;
  }

  // Runs a request and quietly handles the two known provider quirks:
  //  • a model that cannot switch reasoning off  → remembered, retried with it on
  //  • a model that rejects the system role      → remembered, system text moved into the first message
  async function ask({ modelId, messages, reasoning, signal, onUpdate, onRequest }) {
    let reasoningOn = !!reasoning;
    let mergeSystem = !!state.noSystem[modelId];
    for (let attempt = 0; attempt < 3; attempt++) {
      const request = buildRequest(modelId, mergeSystem ? mergeSystemIntoUser(messages) : messages, reasoningOn);
      if (onRequest) onRequest(request);
      try {
        const acc = await execute(request, { signal, onUpdate });
        const out = acc.result();
        // asked to think less but it thought anyway → this model cannot be switched off
        if (!reasoningOn && (out.reasoning || splitThink(out.content).thinking)) {
          lockReasoning(modelId);       // the one that was picked…
          lockReasoning(out.model);     // …and the one that really answered (differs for routers)
        }
        return { request, acc, status: acc.status };
      } catch (err) {
        if (err && err.name === 'AbortError') throw err;
        if (!reasoningOn && mentionsMandatoryReasoning(err)) { lockReasoning(modelId); reasoningOn = true; continue; }
        if (!mergeSystem && mentionsSystemRole(err)) { state.noSystem[modelId] = true; persist(); mergeSystem = true; continue; }
        err.request = request;
        throw err;
      }
    }
    throw aiError('درخواست چند بار ناموفق ماند', 'automatic retries were used up');
  }

  // ---------------------------------------------------------------
  // 8) Reading an answer, and showing requests/responses as they are
  // ---------------------------------------------------------------
  // The text that looks like "the translation" in an answer, or null.
  // opts.bare: also accept a plain one-line answer (right for the translate requests,
  // wrong for ordinary chat, where a short reply is just a reply)
  function extractCandidate(text, opts) {
    const bare = !opts || opts.bare !== false;
    const answer = splitThink(text || '').answer.trim();
    if (!answer) return null;
    const json = answer.match(/\{[^{}]*"translation"\s*:\s*"((?:[^"\\]|\\.)*)"[^{}]*\}/);
    if (json) { try { return JSON.parse('"' + json[1] + '"'); } catch (e) { /* fall through */ } }
    const lines = answer.split(/\r?\n/);
    for (let i = lines.length - 1; i >= 0; i--) {
      const m = lines[i].match(/^[\s>*_`#•-]*ترجمه[\s*_`]*[:：][\s*_`]*(.+?)[\s*_`]*$/);
      if (m) return m[1];
    }
    if (bare && lines.length === 1 && answer.length <= 80) return answer;
    return null;
  }

  // Long text inside an extra field is the same text again: only its size is shown.
  function slim(v) {
    if (typeof v === 'string') return v.length > 60 ? `→ ${v.length} characters` : v;
    if (Array.isArray(v)) return v.map(slim);
    if (v && typeof v === 'object') {
      const o = {};
      Object.keys(v).forEach((k) => { o[k] = slim(v[k]); });
      return o;
    }
    return v;
  }

  // What the provider said about the answer, once and flat. The answer text and the
  // reasoning are already in the message, so they are only pointed at; the stream
  // itself (one JSON per piece) is not shown.
  function rawResponse(msg) {
    if (msg.http && msg.http.status >= 400) {
      let body = msg.http.body;
      try { body = JSON.parse(body); } catch (e) { /* not JSON: keep the text as it came */ }
      return { http_status: msg.http.status, body };
    }
    const meta = msg.rawMeta || {};
    const out = {};
    ['id', 'model', 'provider', 'created', 'service_tier', 'system_fingerprint'].forEach((k) => { if (meta[k] != null) out[k] = meta[k]; });
    out.finish_reason = msg.finish || null;
    if (msg.nativeFinish) out.native_finish_reason = msg.nativeFinish;
    if (meta.usage) out.usage = meta.usage;
    Object.keys(meta).forEach((k) => { if (!(k in out) && k !== 'object') out[k] = meta[k]; });   // anything else it sent
    const extra = msg.rawExtra || {};
    Object.keys(extra).forEach((k) => { out[k] = slim(extra[k]); });
    out.content = `→ the answer shown in the message (${String(msg.content || '').length} characters)`;
    const thinking = msg.reasoning || splitThink(msg.content).thinking;
    if (thinking) out.reasoning = `→ the reasoning shown in the message (${thinking.length} characters)`;
    if (msg.error) out.error = msg.error;
    if (msg.unparsed && msg.unparsed.length) out.unparsed_chunks = msg.unparsed;
    return out;
  }

  // One line per field, nested values on a single line: short, nothing repeated.
  function compactJson(obj) {
    return '{\n' + Object.keys(obj).map((k) => `  ${JSON.stringify(k)}: ${JSON.stringify(obj[k])}`).join(',\n') + '\n}';
  }

  // Line breaks inside strings are shown as real line breaks so long prompts can be read.
  function readableJson(obj) {
    return JSON.stringify(obj, null, 2).replace(/\\n/g, '\n');
  }

  // The request exactly as it was sent: address, headers (key included) and body.
  function describeRequest(req) {
    if (!req) return '';
    const headers = Object.keys(req.headers).map((k) => `${k}: ${req.headers[k]}`).join('\n');
    return `${req.method} ${req.url}\n${headers}\n\n${readableJson(req.body)}`;
  }

  return {
    // settings
    getKey, setKey, getChat, setChat, getReasoning, setReasoning,
    reasoningLocked, modelLabel, isRouter,
    // conversations
    threadId, getMessages, addMessage, saveThread, clearThread, newMessage, getThreadModel, setThreadModel,
    // requests
    systemPrompt, TRANSLATE_REQUEST, RETRANSLATE_REQUEST, buildMessages, buildRequest, ask,
    // reading results
    splitThink, extractCandidate, rawResponse, compactJson, describeRequest, readableJson,
    // exposed for tests
    _createSseParser: createSseParser, _createAccumulator: createAccumulator, _reload() { state = load(); },
  };
})();
