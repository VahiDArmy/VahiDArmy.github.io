'use strict';
const C = CFG, LS = localStorage, root = document.documentElement, $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fd = n => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);
// display-only clean-up of the verse translation (Arabic yeh/kaf -> Persian)
const fix = s => s.replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/ى/g, 'ی');
// letters-only form used to compare the AI's word parts with the real word
const norm = s => s.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '').replace(/[آأإٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ة/g, 'ه');
const THEMES = [['night', 'شب'], ['parchment', 'پوست'], ['emerald', 'زمرد'], ['neon', 'نئون'], ['ocean', 'اقیانوس'], ['rose', 'گل‌سرخ'], ['aurora', 'شفق'], ['sunset', 'غروب'], ['slate', 'سنگ'], ['paper', 'کاغذ']];
const app = $('#app'), pop = $('#pop');
let tm; const toast = m => { const t = $('#toast'); t.textContent = m; t.className = 'show'; clearTimeout(tm); tm = setTimeout(() => t.className = '', 3400) };

/* ================= Supabase (plain REST, no library) ================= */
let sess = JSON.parse(LS.qrn_sess || 'null');
const saveSess = s => { sess = s; s ? LS.qrn_sess = JSON.stringify(s) : LS.removeItem('qrn_sess') };
async function auth(p, b) {
  const r = await fetch(`${C.SB_URL}/auth/v1/${p}`, { method: 'POST', headers: { apikey: C.SB_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
  const j = await r.json(); if (!r.ok) throw Error(j.msg || j.error_description || j.message || r.status);
  j.exp = Date.now() / 1e3 + j.expires_in - 30; return j;
}
async function jwt() {
  if (!sess) return;
  if (Date.now() / 1e3 > sess.exp) { try { saveSess(await auth('token?grant_type=refresh_token', { refresh_token: sess.refresh_token })) } catch { saveSess(null); return } }
  return sess.access_token;
}
async function db(p, o = {}) {
  const t = await jwt(); if (!t) throw Error('login');
  const r = await fetch(`${C.SB_URL}/rest/v1/${p}`, { method: o.method || 'GET', headers: { apikey: C.SB_KEY, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json', ...(o.prefer ? { Prefer: o.prefer } : {}) }, body: o.body ? JSON.stringify(o.body) : undefined });
  const x = await r.text(); if (!r.ok) throw Error(x.slice(0, 160)); return x ? JSON.parse(x) : null;
}

/* ================= content ================= */
const SC = {};
const surah = n => SC[n] || (SC[n] = fetch(`content/${n}.json`).then(r => { if (!r.ok) throw Error(`content/${n}.json پیدا نشد`); return r.json() }).catch(e => { delete SC[n]; throw e }));
const LET = /[\u0621-\u064A\u0671-\u06D3]/, BAS = 'بسم الله الرحمن الرحيم';
// words = whitespace tokens that contain an Arabic letter; stop signs attach to the previous word;
// the basmala that the files glue to ayah 1 (all surahs except 1 and 9) is split off, so word indexes start at the real ayah.
function prep(s) {
  for (const a of s.ayahs) {
    const raw = a.ar.split(/\s+/).filter(Boolean); a.bas = false;
    if (a.v === 1 && s.number !== 1 && s.number !== 9 && norm(raw.slice(0, 4).join(' ')) === BAS) { a.bas = true; raw.splice(0, 4) }
    a.w = []; for (const t of raw) { if (LET.test(t)) a.w.push({ t, m: '' }); else if (a.w.length) a.w[a.w.length - 1].m += ' ' + t }
  }
  return s;
}
let CUR, SAVED = {}, MODELS = []; const key = (v, i) => v + ':' + i;
async function loadSaved(n) {
  SAVED = {};
  try { (await db(`qrn_c_words?surah=eq.${n}&select=ayah,widx,word,fa,parts,model_used,flagged,history,updated_at`)).forEach(r => SAVED[key(r.ayah, r.widx)] = r) } catch (e) { toast(e.message) }
}
const put = r => db('qrn_c_words?on_conflict=surah,ayah,widx', { method: 'POST', body: r, prefer: 'resolution=merge-duplicates,return=minimal' });

/* ================= AI: one request per word ================= */
const SYS = `You translate ONE word of the Quran into Persian, exactly as it must read when placed into a Persian translation of the ayah. The ayah is context only.
Split the word into its parts (conjunction و/ف, prepositions ب/ل/ك, definite article ال, future س, particles, the stem, attached pronouns and possessives). Translate every part; never drop, merge away or add any meaning. Give ONE meaning, the one this context requires, never a list of synonyms.
The final phrase must be the exact Persian equivalent of this word as a whole, e.g. وبِمَعْصِيَتِي → «و به خاطر معصیت من». Use modern Persian spelling, no diacritics, no explanation.
Reply with JSON only: {"parts":[{"ar":"...","fa":"..."}],"fa":"final phrase"}. The "ar" values must concatenate to the word. The definite article may have an empty "fa".`;
const hdr = () => ({ Authorization: 'Bearer ' + LS.qrn_or_key, 'Content-Type': 'application/json', 'HTTP-Referer': location.origin, 'X-Title': 'Quran' });
// reasoning: mandatory models are forced on; routers get no setting (the model they pick is unknown)
function rsn(m) {
  if (m.is_router || !m.supports_reasoning) return;
  if (m.reasoning_mandatory || m.reasoning_mode === 'on') return { enabled: true, exclude: true };
  if (m.reasoning_mode === 'off') return { enabled: false };
}
async function ask(m, ctx) {
  const body = { model: m.model_id, temperature: .1, max_tokens: m.supports_reasoning ? 3000 : 700, messages: [{ role: 'system', content: SYS }, { role: 'user', content: `Surah: ${ctx.sn}\nAyah: ${ctx.ayah}\nWord #${ctx.i + 1}: ${ctx.word}` }] };
  const rs = rsn(m); if (rs) body.reasoning = rs;
  if (!m.is_router && (m.supported_params || []).includes('response_format')) body.response_format = { type: 'json_object' };
  const r = await fetch(C.OR + '/chat/completions', { method: 'POST', headers: hdr(), body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) { const e = Error(j.error?.message || r.status); e.code = r.status; throw e }
  const mt = (j.choices?.[0]?.message?.content || '').match(/\{[\s\S]*\}/); if (!mt) throw Error('پاسخ خالی یا نامعتبر');
  const o = JSON.parse(mt[0]), parts = (o.parts || []).map(p => ({ ar: String(p.ar || ''), fa: String(p.fa || '').trim() })), fa = String(o.fa || '').trim();
  if (!parts.length || norm(parts.map(p => p.ar).join('')) !== norm(ctx.word)) throw Error('اجزای پاسخ با واژه نمی‌خواند');
  if (!fa) throw Error('عبارت نهایی خالی است');
  // every part needs a Persian piece (except the article) and the final phrase must contain them; otherwise flag for review
  const flagged = parts.some(p => (!p.fa && norm(p.ar) !== 'ال') || (p.fa && !fa.includes(p.fa)));
  return { fa, parts, flagged, model_req: m.model_id, model_used: j.model || m.model_id, reasoning: !!(rs && rs.enabled) };
}
const loadModels = async () => MODELS = await db('ai_models?deleted_at=is.null&order=created_at.asc');
const usable = () => MODELS.filter(m => m.is_active && m.available !== false).sort((a, b) => ((a.priority ?? 100) - (b.priority ?? 100)) || ((b.ok_count - b.fail_count) - (a.ok_count - a.fail_count)));
const bump = (m, ok, err) => db('ai_models?id=eq.' + m.id, { method: 'PATCH', body: ok ? { ok_count: m.ok_count, last_used_at: new Date().toISOString() } : { fail_count: m.fail_count, last_error: String(err).slice(0, 200), last_used_at: new Date().toISOString() } }).catch(() => { });
async function translate(ctx) {
  if (!LS.qrn_or_key) throw Error('کلید OpenRouter را در بخش ✦ وارد کنید');
  if (!MODELS.length) await loadModels();
  const list = usable().slice(0, 3); if (!list.length) throw Error('مدل فعالی نیست؛ در بخش ✦ مدل‌های رایگان را دریافت کنید');
  let last;
  for (const m of list) {
    try { const r = await ask(m, ctx); m.ok_count = (m.ok_count || 0) + 1; bump(m, 1); return r }
    catch (e) { last = e; m.fail_count = (m.fail_count || 0) + 1; bump(m, 0, e.message); if (e.code === 401 || (e.code === 429 && /per-day/i.test(e.message))) break }
  }
  throw Error(/data policy/i.test(last.message) ? 'در تنظیمات حریم خصوصی OpenRouter، مدل‌های رایگان را فعال کنید' : last.message);
}

/* ================= word popup ================= */
let POP = null, pid = 0, Y0 = 0;
function closePop() { pop.hidden = true; document.querySelectorAll('.w.on').forEach(x => x.classList.remove('on')); pid++ }
function place(el) {
  const r = el.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
  let x = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)), y = r.bottom + 10;
  if (y + h > innerHeight - 8) y = Math.max(8, r.top - h - 10);
  pop.style.left = x + 'px'; pop.style.top = y + 'px';
}
async function openPop(el) {
  closePop(); Y0 = scrollY; const my = ++pid; el.classList.add('on');
  const v = +el.dataset.v, i = +el.dataset.i, a = CUR.ayahs.find(x => x.v === v), word = a.w[i].t, k = key(v, i);
  const show = h => { if (my !== pid) return; pop.innerHTML = h; pop.hidden = false; place(el) };
  const view = r => show(`<div class="pf${r.flagged ? ' fl' : ''}" data-k="${k}">${esc(r.fa)}</div>${(r.parts || []).length > 1 ? `<div class="pp">${r.parts.map(p => `<span><b class="ar">${esc(p.ar)}</b>${esc(p.fa || '—')}</span>`).join('')}</div>` : ''}<div class="pm"><small>${r.flagged ? '⚠ ' : ''}${esc((r.model_used || '').split('/').pop().replace(':free', ''))}</small><button data-a="redo" title="ترجمه دوباره">↻</button></div>`);
  const run = async () => {
    show('<div class="ld"><i></i><i></i><i></i></div>');
    try {
      const r = await translate({ sn: CUR.name_en, ayah: a.w.map(x => x.t).join(' '), i, word }), old = SAVED[k];
      const row = { surah: CUR.number, ayah: v, widx: i, word, fa: r.fa, parts: r.parts, model_req: r.model_req, model_used: r.model_used, reasoning: r.reasoning, flagged: r.flagged, history: old ? [...(old.history || []), { fa: old.fa, m: old.model_used, at: old.updated_at }].slice(-10) : [], updated_at: new Date().toISOString() };
      SAVED[k] = row; view(row); put(row).catch(e => toast('ذخیره نشد: ' + e.message));
    } catch (e) { show(e.message === 'login' ? `<div class="pe" style="color:var(--ink)">برای ترجمه باید وارد شوید</div><div class="pm c"><button class="btn" data-a="login">ورود / ثبت‌نام</button></div>` : `<div class="pe">${esc(e.message)}</div><div class="pm"><span></span><button data-a="redo" title="تلاش دوباره">↻</button></div>`) }
  };
  POP = { run }; if (SAVED[k]) view(SAVED[k]); else run();
}
pop.addEventListener('click', e => {
  if (e.target.closest('[data-a=login]')) { closePop(); return acct() }
  if (e.target.closest('[data-a=redo]')) return POP && POP.run();
  const f = e.target.closest('.pf'); if (f && f.dataset.k && f.contentEditable !== 'true') { f.contentEditable = 'true'; f.focus() }
});
pop.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList.contains('pf')) { e.preventDefault(); e.target.blur() } });
pop.addEventListener('focusout', e => {   // tap the meaning to edit it by hand
  const f = e.target; if (!f.classList || !f.classList.contains('pf') || f.contentEditable !== 'true') return; f.contentEditable = 'false';
  const r = SAVED[f.dataset.k], t = f.textContent.trim(); if (!r || !t || t === r.fa) return;
  r.history = [...(r.history || []), { fa: r.fa, m: r.model_used, at: r.updated_at }].slice(-10);
  Object.assign(r, { fa: t, model_used: 'manual', flagged: false, updated_at: new Date().toISOString() }); put(r).catch(x => toast(x.message));
});
app.addEventListener('click', e => { const w = e.target.closest('.w'); if (w) openPop(w) });
document.addEventListener('pointerdown', e => { if (!pop.hidden && !e.target.closest('#pop,.w')) closePop() });
addEventListener('scroll', () => { if (!pop.hidden && Math.abs(scrollY - Y0) > 24) closePop() }, { passive: true });
addEventListener('keydown', e => { if (e.key === 'Escape') closePop() });

/* ================= views ================= */
function home() {
  const last = +LS.qrn_last || 0, sn = t => norm(t).replace(/ی/g, 'ي').replace(/ک/g, 'ك').toLowerCase();
  app.innerHTML = `<section class="hero"><div class="ros"><i></i></div><div class="ros r2"><i></i></div><h1>القرآن الكريم</h1><p>روی هر واژه بزنید تا معنی دقیقش را ببینید</p>${last ? `<a class="cta" href="#/s/${last}">ادامه از سوره ${fd(last)}</a>` : ''}</section><input class="srch" id="sq" type="search" placeholder="جستجوی سوره: نام یا شماره" autocomplete="off"><div class="grid">${Array.from({ length: 114 }, (_, i) => `<a class="tile" href="#/s/${i + 1}" data-n="${i + 1}" style="--i:${i}"><i class="st">${fd(i + 1)}</i><b class="ar">…</b><span></span><small></small></a>`).join('')}</div>`;
  const fill = async t => { try { const s = await surah(+t.dataset.n); t.children[1].textContent = s.name_ar; t.children[2].textContent = s.name_fa; t.children[3].innerHTML = `<em>${esc(s.revelation)}</em><em>${fd(s.ayah_count)} آیه</em>`; t.dataset.s = sn(s.name_ar + ' ' + s.name_fa + ' ' + s.name_en) + ' ' + t.dataset.n } catch { } };
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); fill(e.target) } }), { rootMargin: '300px' });
  const tiles = [...document.querySelectorAll('.tile')]; tiles.forEach(t => io.observe(t));
  let all; const sq = $('#sq');
  sq.oninput = async () => {
    if (!all) all = (async () => { for (let i = 0; i < 114; i += 6) await Promise.all(tiles.slice(i, i + 6).map(t => t.dataset.s ? 0 : fill(t))) })();
    await all; const q = sn(sq.value.trim()).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
    tiles.forEach(t => t.hidden = !!q && !(t.dataset.s || '').includes(q));
  };
}
const ayHTML = a => `<article class="ay"><span class="no st">${fd(a.v)}</span><div class="ar q">${a.w.map((w, i) => `<span class="w" data-v="${a.v}" data-i="${i}">${esc(w.t)}</span>${w.m ? `<span class="mk">${esc(w.m.trim())}</span>` : ''}`).join(' ')}</div><p class="fa">${esc(fix(a.fa || ''))}</p></article>`;
async function reader(n) {
  if (!(n >= 1 && n <= 114)) throw Error('سوره‌ای با این شماره نیست');
  app.innerHTML = '<div class="load"><div class="ld"><i></i><i></i><i></i></div></div>';
  const s = prep(await surah(n)); CUR = s; LS.qrn_last = n;
  if (sess) { await loadSaved(n); if (!MODELS.length) loadModels().catch(() => { }) } else SAVED = {};
  if (location.hash !== `#/s/${n}`) return;
  $('#tt').textContent = s.name_fa;
  app.innerHTML = `<div class="sh"><div class="ros"><i></i></div><h2 class="ar">${esc(s.name_ar)}</h2><div class="orn"></div><div class="meta"><span>${esc(s.name_fa)}</span><span>${esc(s.name_en)}</span><span>${fd(s.ayah_count)} آیه</span><span>${esc(s.revelation)}</span></div></div>${s.ayahs[0]?.bas ? '<div class="bas ar">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</div>' : ''}${s.ayahs.map(ayHTML).join('')}<nav class="pn">${n > 1 ? `<a href="#/s/${n - 1}">سوره قبل</a>` : '<span></span>'}${n < 114 ? `<a href="#/s/${n + 1}">سوره بعد</a>` : '<span></span>'}</nav>`;
}
const mrow = m => `<div class="mc${m.is_active ? '' : ' off'}${m.available === false ? ' gone' : ''}" data-id="${m.id}"><div class="mh"><b>${esc(m.name || m.model_id)}</b><code>${esc(m.model_id)}</code></div><div class="bd">${m.context_length ? `<i>${Math.round(m.context_length / 1000)}k</i>` : ''}${m.is_router ? '<i>router</i>' : ''}${m.reasoning_mandatory ? '<i class="hot">reasoning · اجباری</i>' : m.supports_reasoning ? '<i>reasoning</i>' : ''}${m.available === false ? '<i class="hot">ناموجود</i>' : ''}<i>✓${m.ok_count || 0} ✗${m.fail_count || 0}</i></div>${m.last_error ? `<p class="mute er">${esc(m.last_error)}</p>` : ''}<div class="row"><label><input type="checkbox" data-f="act" ${m.is_active ? 'checked' : ''}> فعال</label><select data-f="rm" title="reasoning" ${m.reasoning_mandatory || m.is_router || !m.supports_reasoning ? 'disabled' : ''}>${['auto', 'on', 'off'].map(o => `<option ${(m.reasoning_mandatory ? 'on' : m.reasoning_mode) === o ? 'selected' : ''}>${o}</option>`).join('')}</select><button class="btn g" data-f="del">حذف</button></div></div>`;
async function manager() {
  app.innerHTML = `<div class="mg"><h2 class="ar">مدیریت هوش مصنوعی</h2><div class="card"><p class="mute">کلید OpenRouter فقط در همین مرورگر می‌ماند</p><div class="row"><input id="ok" type="password" dir="ltr" placeholder="sk-or-v1-…" value="${esc(LS.qrn_or_key || '')}"><button class="btn" id="sk">ذخیره</button><button class="btn g" id="qt">سهمیه امروز</button></div><p id="qs" class="mute"></p></div><div class="row"><button class="btn" id="fm">دریافت مدل‌های رایگان</button></div><div id="ml"></div></div>`;
  const list = () => { $('#ml').innerHTML = !sess ? '<p class="mute">برای مدیریت مدل‌ها وارد شوید (☺).</p>' : MODELS.length ? MODELS.map(mrow).join('') : '<p class="mute">هنوز مدلی نیست؛ «دریافت مدل‌های رایگان» را بزنید.</p>' };
  if (sess) { try { await loadModels() } catch (e) { toast(e.message) } } list();
  $('#sk').onclick = () => { LS.qrn_or_key = $('#ok').value.trim(); toast('ذخیره شد') };
  $('#qt').onclick = async () => {
    try { const j = await (await fetch(C.OR + '/key', { headers: hdr() })).json(), q = (j.data || j).free_model_daily_requests; $('#qs').textContent = q ? `سهمیه رایگان امروز: ${fd(q.remaining)} از ${fd(q.limit)} (ریست ساعت ۰۰:۰۰ UTC)` : (j.error?.message || 'نامشخص') } catch (e) { toast(e.message) }
  };
  $('#fm').onclick = async () => {
    const b = $('#fm'); b.disabled = true;
    try {
      await loadModels();
      const j = await (await fetch(C.OR + '/models')).json();
      const free = (j.data || []).filter(m => +m.pricing?.prompt === 0 && +m.pricing?.completion === 0 && (m.architecture?.output_modalities || ['text']).includes('text'));
      const rows = free.map(m => ({ model_id: m.id, name: m.name, description: (m.description || '').slice(0, 300), context_length: m.context_length || null, max_output: m.top_provider?.max_completion_tokens || null, supported_params: m.supported_parameters || [], supports_reasoning: !!(m.reasoning || (m.supported_parameters || []).includes('reasoning')), reasoning_mandatory: !!m.reasoning?.mandatory, is_router: m.id.startsWith('openrouter/'), available: true, updated_at: new Date().toISOString() }));
      await db('ai_models?on_conflict=model_id', { method: 'POST', body: rows, prefer: 'resolution=merge-duplicates,return=minimal' });
      const ids = new Set(free.map(m => m.id));
      await Promise.all(MODELS.filter(m => m.available !== false && !ids.has(m.model_id)).map(m => db('ai_models?id=eq.' + m.id, { method: 'PATCH', body: { available: false } })));
      await loadModels(); list(); toast(`${fd(free.length)} مدل رایگان`);
    } catch (e) { toast(e.message === 'login' ? 'ابتدا وارد شوید' : e.message) }
    b.disabled = false;
  };
  $('#ml').onchange = async e => {
    const c = e.target.closest('.mc'); if (!c) return; const m = MODELS.find(x => x.id === c.dataset.id), f = e.target.dataset.f;
    try {
      if (f === 'act') { m.is_active = e.target.checked; await db('ai_models?id=eq.' + m.id, { method: 'PATCH', body: { is_active: m.is_active } }) }
      if (f === 'rm') { m.reasoning_mode = e.target.value; await db('ai_models?id=eq.' + m.id, { method: 'PATCH', body: { reasoning_mode: m.reasoning_mode } }) }
      list();
    } catch (x) { toast(x.message) }
  };
  $('#ml').onclick = async e => {
    const b = e.target.closest('[data-f=del]'); if (!b) return; const m = MODELS.find(x => x.id === b.closest('.mc').dataset.id);
    if (!confirm('این مدل حذف شود؟ با «دریافت مدل‌ها» هم برنمی‌گردد.')) return;
    try { await db('ai_models?id=eq.' + m.id, { method: 'PATCH', body: { deleted_at: new Date().toISOString() } }); MODELS = MODELS.filter(x => x !== m); list() } catch (x) { toast(x.message) }
  };
}

/* ================= account, theme, router ================= */
function acct() {
  const d = $('#dlg');
  const paint = up => {
    d.innerHTML = sess ? `<h3>حساب</h3><p class="mute" dir="ltr">${esc(sess.user?.email || '')}</p><button class="btn" id="so">خروج</button><button class="btn g" id="cl">بستن</button>`
      : `<div class="tabs"><button class="${up ? '' : 'on'}" data-u="0">ورود</button><button class="${up ? 'on' : ''}" data-u="1">ثبت‌نام</button></div><input id="em" type="email" dir="ltr" placeholder="ایمیل" autocomplete="username"><input id="pw" type="password" dir="ltr" placeholder="رمز عبور (حداقل ۶ نویسه)" autocomplete="${up ? 'new-password' : 'current-password'}"><button class="btn" id="go">${up ? 'ساخت حساب' : 'ورود'}</button><button class="btn g" id="cl">بستن</button>`;
    $('#cl', d).onclick = () => d.close();
    if (sess) { $('#so', d).onclick = () => { saveSess(null); SAVED = {}; MODELS = []; d.close(); route() }; return }
    d.querySelectorAll('.tabs button').forEach(b => b.onclick = () => paint(b.dataset.u === '1'));
    $('#go', d).onclick = async () => {
      try {
        const j = await auth(up ? 'signup' : 'token?grant_type=password', { email: $('#em', d).value.trim(), password: $('#pw', d).value });
        if (!j.access_token) return toast('ایمیل تأیید فرستاده شد؛ بعد از تأیید وارد شوید');
        saveSess(j); d.close();
        let own = false; try { own = await db('rpc/qrn_c_claim_owner', { method: 'POST', body: {} }) } catch { }
        toast(own ? 'وارد شدید' : 'وارد شدید، ولی این حساب مالک سایت نیست'); route();
      } catch (e) { toast(e.message) }
    };
  };
  paint(false); d.showModal();
}
const setTheme = k => { root.dataset.theme = k; LS.qrn_theme = k; document.querySelectorAll('.sw').forEach(s => s.classList.toggle('on', s.dataset.theme === k)) };
let fs = +LS.qrn_fs || 2; const setFs = d => { fs = Math.min(3.6, Math.max(1.2, fs + d)); root.style.setProperty('--fs', fs + 'rem'); LS.qrn_fs = fs };
const ic = d => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
$('#top').innerHTML = `<a class="brand" href="#/">قرآن</a><span id="tt"></span>`;
document.body.insertAdjacentHTML('beforeend', `<nav id="dock"><a id="bHm" href="#/" title="خانه">${ic('<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>')}</a><button id="bTr" class="rd" title="ترجمه آیه‌ها">${ic('<path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/>')}</button><button id="bMi" class="rd" title="کوچک‌تر"><span dir="ltr">A−</span></button><button id="bPl" class="rd" title="بزرگ‌تر"><span dir="ltr">A+</span></button><button id="bTh" title="پوسته">${ic('<circle cx="13.5" cy="6.5" r="1"/><circle cx="17.5" cy="10.5" r="1"/><circle cx="8.5" cy="7.5" r="1"/><circle cx="6.5" cy="12.5" r="1"/><path d="M12 2a10 10 0 0 0 0 20c1.1 0 2-.9 2-2 0-.5-.2-1-.5-1.3-.3-.3-.5-.8-.5-1.3 0-1.1.9-2 2-2h2.4A4.6 4.6 0 0 0 22 11c0-5-4.5-9-10-9z"/>')}</button><a id="bAi" href="#/ai" title="هوش مصنوعی">${ic('<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>')}</a><button id="bUs" title="حساب">${ic('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>')}</button></nav><div id="thm" hidden>${THEMES.map(([k, n]) => `<button class="sw" data-theme="${k}" title="${n}"></button>`).join('')}</div>`);
$('#bTr').onclick = () => { LS.qrn_tr = document.body.classList.toggle('tr') ? '1' : '0' };
$('#bMi').onclick = () => setFs(-.2); $('#bPl').onclick = () => setFs(.2);
$('#bTh').onclick = () => $('#thm').hidden = !$('#thm').hidden;
$('#thm').onclick = e => { const b = e.target.closest('.sw'); if (b) setTheme(b.dataset.theme) };
$('#bUs').onclick = acct;
document.addEventListener('click', e => { if (!e.target.closest('#thm,#bTh')) $('#thm').hidden = true });
async function route() {
  closePop(); const h = location.hash.slice(1) || '/'; document.body.dataset.v = h.startsWith('/s/') ? 'r' : 'o'; if (!h.startsWith('/s/')) $('#tt').textContent = '';
  try { if (h.startsWith('/s/')) await reader(+h.slice(3)); else if (h === '/ai') await manager(); else home() } catch (e) { app.innerHTML = `<p class="err">${esc(e.message)}</p>` }
  scrollTo(0, 0);
}
addEventListener('hashchange', route);
setTheme(LS.qrn_theme || 'night'); if (LS.qrn_fs) setFs(0); if (LS.qrn_tr === '1') document.body.classList.add('tr');
route();
