/* =========================================================================
   settings.js — reading preferences, OpenRouter key, AI model manager,
   Supabase connection and account
   ========================================================================= */

import { CONFIG } from '../config.js';
import { getSettings, patchSettings, DEFAULTS } from '../store.js';
import { esc, icon, toFa, toast, emptyState, skeleton } from '../ui.js';
import * as sb from '../supabase.js';
import * as ai from '../ai.js';
import { currentSession, openAuthSheet, onSession } from '../auth.js';

let models = [];
let modelsError = '';
let modelsBusy = false;
let modelQuery = '';

function modelRow(model, defaultId) {
  const active = model.is_active !== false;
  const isDefault = defaultId === model.id;
  return `<div class="model ${active ? '' : 'model--off'}" data-model-id="${esc(model.id)}">
    <div class="model__top">
      <span class="model__name">${esc(model.name || model.id)}</span>
      <span class="model__actions">
        ${isDefault
          ? `<span class="tag tag--ok">${icon('check')} پیش‌فرض</span>`
          : `<button class="iconbtn iconbtn--ghost" type="button" data-make-default
               aria-label="انتخاب به‌عنوان پیش‌فرض" title="پیش‌فرض">${icon('pin')}</button>`}
        <label class="switch" title="${active ? 'غیرفعال کردن' : 'فعال کردن'}">
          <input type="checkbox" data-toggle-active ${active ? 'checked' : ''}
                 aria-label="فعال یا غیرفعال" />
          <span class="switch__track"></span>
        </label>
        <button class="iconbtn iconbtn--ghost" type="button" data-model-delete
                aria-label="حذف مدل" title="حذف">${icon('trash')}</button>
      </span>
    </div>
    <div class="model__id">${esc(model.id)}</div>
    <div class="model__meta">
      <span class="tag tag--gold">رایگان</span>
      ${model.supports_reasoning ? '<span class="tag">استدلال</span>' : ''}
      ${model.reasoning_required ? '<span class="tag tag--bad">استدلال اجباری</span>' : ''}
      ${model.context_length ? `<span class="tag">${toFa(model.context_length)} توکن</span>` : ''}
    </div>
  </div>`;
}

export async function mountSettings(root, params, ctx) {
  document.title = 'تنظیمات · قرآن کریم';

  const offSession = onSession(() => {
    const holder = root.querySelector('#account-panel');
    if (holder) holder.innerHTML = accountInner();
  });

  function accountInner() {
    const session = currentSession();
    const { url, key } = sb.credentials();
    return `
      <div class="panel__head">
        <span class="panel__title">${icon('user')} حساب کاربری</span>
        <span class="spacer"></span>
        ${key
          ? '<span class="tag tag--ok">کلید تنظیم شده</span>'
          : '<span class="tag tag--bad">بدون کلید</span>'}
      </div>
      ${!key
        ? `<p class="panel__desc">برای ورود، ذخیره و مدیر مدل‌ها، کلید قابل‌انتشار Supabase را در بخش بالا ذخیره کنید.</p>`
        : session
          ? `<div class="row row--wrap">
              <span class="tag tag--ok">${icon('check')} وارد شده</span>
              <span class="mono" style="font-size:.78rem">${esc(session.user?.email || '')}</span>
              <span class="spacer"></span>
              <button class="btn btn--sm btn--danger" type="button" data-sign-out>${icon('logout')} خروج</button>
            </div>`
          : `<div class="row row--wrap">
              <span class="tag">بدون ورود هم می‌توانید بخوانید و واژه‌ها را ترجمه کنید</span>
              <span class="spacer"></span>
              <button class="btn btn--sm btn--gold" type="button" data-sign-in>${icon('mail')} ورود با ایمیل</button>
            </div>`}
      <p class="field__hint mt-2">
        نشانی پروژه: <span class="mono">${esc(url || '—')}</span>
      </p>`;
  }

  const settings = getSettings();

  root.innerHTML = `<div class="container container--narrow">
    <div class="section__head" style="margin-top:clamp(20px,4vw,40px)">
      <div>
        <div class="section__eyebrow">کنترل‌گاه</div>
        <h1 class="section__title">تنظیمات و مدیر هوش مصنوعی</h1>
      </div>
      <a class="section__link" href="?page=home" data-nav>${icon('home')} خانه</a>
    </div>

    <div class="settings-grid">
      <section class="panel">
        <div class="panel__head"><span class="panel__title">${icon('type')} نمایش و خواندن</span></div>

        <div class="field">
          <span class="field__label">پوسته</span>
          <div class="filters" style="margin:0">
            <button class="chip" type="button" data-theme-set="dark"
              aria-pressed="${settings.theme !== 'light'}">${icon('moon')} تاریک</button>
            <button class="chip" type="button" data-theme-set="light"
              aria-pressed="${settings.theme === 'light'}">${icon('sun')} روشن</button>
          </div>
        </div>

        <div class="field">
          <label class="field__label" for="set-font">قلم متن قرآن</label>
          <select class="select" id="set-font">
            <option value="amiri" ${settings.quranFont !== 'scheherazade' ? 'selected' : ''}>Amiri Quran</option>
            <option value="scheherazade" ${settings.quranFont === 'scheherazade' ? 'selected' : ''}>Scheherazade New</option>
          </select>
        </div>

        <div class="field">
          <label class="field__label" for="set-scale">
            اندازهٔ متن عربی <span class="muted" id="scale-label">${toFa(Math.round((settings.scale || 1) * 100))}٪</span>
          </label>
          <input id="set-scale" type="range" min="0.8" max="1.8" step="0.1"
                 value="${settings.scale || 1}" style="width:100%" />
        </div>

        <label class="switch">
          <input type="checkbox" id="set-translation" ${settings.showTranslation ? 'checked' : ''} />
          <span class="switch__track"></span>
          ترجمه به‌صورت پیش‌فرض نمایش داده شود
        </label>
        <p class="field__hint mt-1">پیش‌فرض پنهان است؛ این تنظیم فقط راحتی خواندن شما را ذخیره می‌کند.</p>
      </section>

      <section class="panel">
        <div class="panel__head"><span class="panel__title">${icon('key')} کلید OpenRouter</span></div>
        <p class="panel__desc">
          کلید فقط در همین مرورگر (localStorage) نگه داشته می‌شود و هرگز در مخزن commits نمی‌شود.
        </p>
        <div class="field">
          <label class="field__label" for="or-key">کلید API</label>
          <input class="input" id="or-key" type="password" dir="ltr" autocomplete="off"
                 spellcheck="false" placeholder="sk-or-v1-…" value="${esc(settings.orKey || '')}" />
        </div>
        <div class="row row--wrap">
          <button class="btn btn--gold btn--sm" type="button" data-save-key>${icon('check')} ذخیره</button>
          <button class="btn btn--sm btn--danger" type="button" data-clear-key>${icon('trash')} پاک کردن</button>
          <span class="spacer"></span>
          <a class="section__link" href="https://openrouter.ai/keys" target="_blank" rel="noreferrer noopener">
            ساخت کلید ${icon('chevronLeft')}
          </a>
        </div>
      </section>

      <section class="panel">
        <div class="panel__head"><span class="panel__title">${icon('sparkles')} ترجمهٔ واژه با هوش مصنوعی</span></div>
        <div class="field">
          <label class="field__label" for="set-model">مدل پیش‌فرض</label>
          <select class="select" id="set-model">
            <option value="">— انتخابی نشده —</option>
          </select>
          <p class="field__hint">فهرست از جدول <span class="mono">ai_models</span> در Supabase خوانده می‌شود.</p>
        </div>
        <label class="switch">
          <input type="checkbox" id="set-reasoning" ${settings.autoReasoning !== false ? 'checked' : ''} />
          <span class="switch__track"></span>
          استدلال خودکار برای مدل‌های دارای استدلال
        </label>
        <p class="field__hint mt-1">
          برای مدل‌هایی که استدلال در آن‌ها اجباری است، این گزینه نادیده گرفته می‌شود و همیشه روشن است.
        </p>
        <div class="row row--wrap mt-2">
          <button class="btn btn--sm btn--ghost" type="button" data-test>${icon('spark')} آزمودن مدل</button>
        </div>
        <div id="test-result" class="mt-2"></div>
      </section>

      <section class="panel" style="grid-column:1/-1" id="account-panel">
        ${accountInner()}
      </section>

      <section class="panel" style="grid-column:1/-1">
        <div class="panel__head">
          <span class="panel__title">${icon('sparkles')} مدیر مدل‌های آزاد OpenRouter</span>
          <span class="spacer"></span>
          <span class="tag" id="models-count"></span>
          <button class="btn btn--sm btn--gold" type="button" data-sync>
            ${icon('refresh')} دریافت مدل‌های رایگان
          </button>
        </div>
        <p class="panel__desc">
          فهرست مدل‌های رایگان از OpenRouter گرفته می‌شود (مدل‌هایی که هزینهٔ ورودی و خروجی‌شان صفر است)،
          در جدول <span class="mono">ai_models</span> ذخیره می‌شود و در صورت نیاز می‌توانید غیرفعال یا حذف کنید.
        </p>
        <div class="input-group">
          <div style="position:relative;flex:1">
            ${icon('search', 'search-inline')}
            <input class="input" id="models-search" type="search" autocomplete="off"
                   placeholder="جستجو در نام یا شناسهٔ مدل…"
                   aria-label="جستجوی مدل" style="padding-inline-start:40px" />
          </div>
        </div>
        <div class="modellist mt-2" id="models-list">${skeleton(3)}</div>
      </section>

      <section class="panel">
        <div class="panel__head"><span class="panel__title">${icon('globe')} اتصال Supabase</span></div>
        <div class="field">
          <label class="field__label" for="sb-url">نشانی پروژه</label>
          <input class="input" id="sb-url" type="url" dir="ltr" autocomplete="off"
                 value="${esc(settings.sbUrl || CONFIG.supabaseUrl)}" />
        </div>
        <div class="field">
          <label class="field__label" for="sb-key">کلید قابل‌انتشار (publishable key)</label>
          <input class="input" id="sb-key" type="password" dir="ltr" autocomplete="off"
                 spellcheck="false" placeholder="sb_publishable_…" value="${esc(settings.sbKey || CONFIG.supabaseKey || '')}" />
          <p class="field__hint">
            این کلید برای استفاده در مرورگر ساخته شده است؛ ولی بهتر است فقط در همین مرورگر بماند.
          </p>
        </div>
        <div class="row row--wrap">
          <button class="btn btn--sm btn--gold" type="button" data-save-sb>${icon('check')} ذخیره و اتصال</button>
          <button class="btn btn--sm btn--ghost" type="button" data-copy-sql>${icon('copy')} کپی SQL ساختار</button>
        </div>
      </section>

      <section class="panel">
        <div class="panel__head"><span class="panel__title">${icon('layers')} داده‌های محلی</span></div>
        <p class="panel__desc">
          وضعیت مطالعه، اندازهٔ متن و کلیدها در همین مرورگر نگه داشته می‌شوند.
        </p>
        <div class="row row--wrap">
          <button class="btn btn--sm btn--ghost" type="button" data-reset-prefs>بازنشانی ترجیح‌های نمایش</button>
          <button class="btn btn--sm btn--ghost" type="button" data-clear-read>پاک کردن وضعیت مطالعه</button>
        </div>
        <p class="field__hint mt-2">
          جدول‌ها: <span class="mono">${esc(CONFIG.tableModels)}</span> و
          <span class="mono">${esc(CONFIG.tableMeanings)}</span>
        </p>
      </section>
    </div>
  </div>`;

  const listEl = root.querySelector('#models-list');
  const countEl = root.querySelector('#models-count');
  const selectEl = root.querySelector('#set-model');
  const searchEl = root.querySelector('#models-search');
  const testResult = root.querySelector('#test-result');

  /* ---- models --------------------------------------------------------- */

  function fillSelect() {
    if (!selectEl) return;
    const current = getSettings().model || '';
    const active = models.filter((model) => model.is_active !== false);
    selectEl.innerHTML = ['<option value="">— انتخابی نشده —</option>']
      .concat(active.map((model) =>
        `<option value="${esc(model.id)}" ${current === model.id ? 'selected' : ''}>
          ${esc(model.name || model.id)}
        </option>`))
      .join('');
  }

  function drawModels() {
    if (!listEl) return;
    if (modelsBusy) {
      listEl.innerHTML = skeleton(3);
      return;
    }
    if (modelsError) {
      listEl.innerHTML = `<div class="form-note form-note--bad">${esc(modelsError)}</div>
        <div class="row mt-2"><button class="btn btn--sm btn--ghost" type="button" data-reload>
          ${icon('refresh')} تلاش دوباره</button></div>`;
      return;
    }
    if (!models.length) {
      listEl.innerHTML = emptyState({
        iconName: 'sparkles',
        title: 'فهرست مدل‌ها خالی است',
        text: 'روی «دریافت مدل‌های رایگان» بزنید تا مدل‌های آزاد OpenRouter در ai_models ثبت شوند.',
        action: ''
      });
      countEl.textContent = '۰ مدل';
      return;
    }

    const filtered = models.filter((model) => {
      if (!modelQuery) return true;
      const haystack = [model.id, model.name, model.description].join(' ').toLowerCase();
      return haystack.includes(modelQuery);
    });

    countEl.textContent = `${toFa(filtered.length)} از ${toFa(models.length)} مدل`;
    listEl.innerHTML = filtered.length
      ? filtered.map((model) => modelRow(model, getSettings().model)).join('')
      : emptyState({ iconName: 'search', title: 'مدلی پیدا نشد', text: 'جستجو را کوتاه‌تر کنید.' });
  }

  async function loadModels() {
    if (!sb.hasCredentials()) {
      modelsError = 'برای خواندن مدل‌ها، کلید Supabase را در بخش «اتصال» ذخیره کنید.';
      drawModels();
      return;
    }
    modelsBusy = true;
    modelsError = '';
    drawModels();
    try {
      models = await sb.fetchModels();
    } catch (error) {
      modelsError = error?.message || 'خواندن مدل‌ها ناموفق بود.';
      models = [];
    }
    modelsBusy = false;
    drawModels();
    fillSelect();

    const chosen = getSettings().model;
    if (chosen && !models.some((model) => model.id === chosen)) {
      patchSettings({ model: '' });
      fillSelect();
    }
  }

  listEl?.addEventListener('click', async (event) => {
    const row = event.target.closest('.model');
    if (!row) {
      if (event.target.closest('[data-reload]')) loadModels();
      return;
    }
    const id = row.dataset.modelId;

    const makeDefault = event.target.closest('[data-make-default]');
    if (makeDefault) {
      patchSettings({ model: id || '' });
      toast('به‌عنوان مدل پیش‌فرض انتخاب شد.', 'ok');
      drawModels();
      fillSelect();
      return;
    }

    const remove = event.target.closest('[data-model-delete]');
    if (remove) {
      if (!currentSession()) {
        openAuthSheet({ reason: 'برای حذف مدل از جدول وارد شوید.' });
        return;
      }
      if (remove.dataset.confirm !== '1') {
        remove.dataset.confirm = '1';
        remove.innerHTML = icon('check');
        toast('برای حذف مدل، دوباره بزنید.', 'warn', 2200);
        window.setTimeout(() => {
          if (!document.contains(remove)) return;
          remove.dataset.confirm = '';
          remove.innerHTML = icon('trash');
        }, 4200);
        return;
      }
      remove.disabled = true;
      try {
        await sb.deleteModel(id);
        if (getSettings().model === id) patchSettings({ model: '' });
        models = models.filter((model) => model.id !== id);
        drawModels();
        fillSelect();
        toast('مدل حذف شد.', 'ok');
      } catch (error) {
        remove.disabled = false;
        toast(error?.message || 'حذف ناموفق بود.', 'bad');
      }
    }
  });

  listEl?.addEventListener('change', async (event) => {
    const input = event.target.closest('[data-toggle-active]');
    if (!input) return;
    const row = input.closest('.model');
    const id = row?.dataset.modelId;
    if (!id) return;
    if (!currentSession()) {
      input.checked = !input.checked;
      openAuthSheet({ reason: 'برای تغییر مدل‌ها در Supabase وارد شوید.' });
      return;
    }
    try {
      const updated = await sb.updateModel(id, { is_active: input.checked });
      const model = models.find((item) => item.id === id);
      if (model) model.is_active = input.checked;
      if (updated) Object.assign(model || {}, updated);
      row.classList.toggle('model--off', !input.checked);
      drawModels();
      fillSelect();
      toast(input.checked ? 'مدل فعال شد.' : 'مدل غیرفعال شد.', 'ok');
    } catch (error) {
      input.checked = !input.checked;
      toast(error?.message || 'به‌روزرسانی ناموفق بود.', 'bad');
    }
  });

  searchEl?.addEventListener('input', () => {
    modelQuery = searchEl.value.trim().toLowerCase();
    drawModels();
  });

  /* ---- sync ----------------------------------------------------------- */

  root.querySelector('[data-sync]')?.addEventListener('click', async (event) => {
    const button = event.currentTarget;
    if (!sb.hasCredentials()) {
      toast('اول کلید Supabase را تنظیم کنید.', 'warn');
      return;
    }
    if (!currentSession()) {
      openAuthSheet({ reason: 'برای ثبت مدل‌ها در جدول ai_models وارد شوید.' });
      return;
    }
    const original = button.innerHTML;
    button.disabled = true;
    button.innerHTML = `<span class="loader"></span> در حال دریافت…`;
    try {
      const rows = await ai.fetchFreeModels();
      if (!rows.length) throw new Error('مدل رایگانی در OpenRouter پیدا نشد.');
      await sb.upsertModels(rows);
      toast(`${toFa(rows.length)} مدل رایگان ثبت شد.`, 'ok');
      await loadModels();
    } catch (error) {
      toast(error?.message || 'دریافت مدل‌ها ناموفق بود.', 'bad');
    } finally {
      button.disabled = false;
      button.innerHTML = original;
    }
  });

  /* ---- reading prefs -------------------------------------------------- */

  root.querySelectorAll('[data-theme-set]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const theme = chip.dataset.themeSet === 'light' ? 'light' : 'dark';
      patchSettings({ theme });
      root.querySelectorAll('[data-theme-set]').forEach((other) => {
        other.setAttribute('aria-pressed', String(other.dataset.themeSet === theme));
      });
    });
  });

  root.querySelector('#set-font')?.addEventListener('change', (event) => {
    patchSettings({ quranFont: event.target.value === 'scheherazade' ? 'scheherazade' : 'amiri' });
  });

  root.querySelector('#set-scale')?.addEventListener('input', (event) => {
    const value = Number(event.target.value) || 1;
    patchSettings({ scale: value });
    const label = root.querySelector('#scale-label');
    if (label) label.textContent = `${toFa(Math.round(value * 100))}٪`;
  });

  root.querySelector('#set-translation')?.addEventListener('change', (event) => {
    patchSettings({ showTranslation: event.target.checked });
  });

  root.querySelector('#set-reasoning')?.addEventListener('change', (event) => {
    patchSettings({ autoReasoning: event.target.checked });
  });

  selectEl?.addEventListener('change', () => {
    patchSettings({ model: selectEl.value });
    drawModels();
    toast(selectEl.value ? 'مدل پیش‌فرض تغییر کرد.' : 'مدل پیش‌فرض پاک شد.', 'ok');
  });

  /* ---- keys ----------------------------------------------------------- */

  root.querySelector('[data-save-key]')?.addEventListener('click', () => {
    const input = root.querySelector('#or-key');
    const value = String(input?.value || '').trim();
    patchSettings({ orKey: value });
    toast(value ? 'کلید OpenRouter ذخیره شد.' : 'کلید پاک شد.', 'ok');
  });

  root.querySelector('[data-clear-key]')?.addEventListener('click', () => {
    patchSettings({ orKey: '' });
    const input = root.querySelector('#or-key');
    if (input) input.value = '';
    toast('کلید OpenRouter پاک شد.', 'ok');
  });

  root.querySelector('[data-save-sb]')?.addEventListener('click', () => {
    const url = String(root.querySelector('#sb-url')?.value || '').trim();
    const key = String(root.querySelector('#sb-key')?.value || '').trim();
    patchSettings({ sbUrl: url, sbKey: key });
    toast(key ? 'تنظیمات Supabase ذخیره شد.' : 'کلید قابل‌انتشار لازم است.', key ? 'ok' : 'warn');
    const holder = root.querySelector('#account-panel');
    if (holder) holder.innerHTML = accountInner();
    loadModels();
  });

  root.querySelector('[data-copy-sql]')?.addEventListener('click', async () => {
    const sql = `-- جدول عمومی مدل‌ها
create table if not exists public.ai_models (
  id text primary key,
  name text not null,
  description text,
  context_length integer,
  max_output_tokens integer,
  pricing_prompt numeric,
  pricing_completion numeric,
  input_modalities text[] not null default '{text}',
  supported_parameters text[] not null default '{}',
  supports_reasoning boolean not null default false,
  reasoning_required boolean not null default false,
  is_free boolean not null default false,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  raw jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.ai_models enable row level security;
create policy "ai_models public read" on public.ai_models for select to anon, authenticated using (true);
create policy "ai_models signed-in write" on public.ai_models for all to authenticated using (true) with check (true);
grant select on public.ai_models to anon, authenticated;
grant insert, update, delete on public.ai_models to authenticated;

-- معانی ذخیره‌شدهٔ هر کاربر
create table if not exists public.qrn_fb_word_meanings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  surah smallint not null check (surah between 1 and 114),
  ayah smallint not null check (ayah > 0),
  word_index smallint not null check (word_index >= 0),
  arabic text not null,
  meaning text not null,
  model text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, surah, ayah, word_index)
);

alter table public.qrn_fb_word_meanings enable row level security;
create policy "own word meanings read" on public.qrn_fb_word_meanings for select to authenticated using (user_id = auth.uid());
create policy "own word meanings insert" on public.qrn_fb_word_meanings for insert to authenticated with check (user_id = auth.uid());
create policy "own word meanings update" on public.qrn_fb_word_meanings for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own word meanings delete" on public.qrn_fb_word_meanings for delete to authenticated using (user_id = auth.uid());
grant select, insert, update, delete on public.qrn_fb_word_meanings to authenticated;`;
    const { copyText } = await import('../ui.js');
    const ok = await copyText(sql);
    toast(ok ? 'SQL کپی شد؛ در SQL Editor اجرا کنید.' : 'کپی ناموفق بود؛ فایل supabase/schema.sql را ببینید.', ok ? 'ok' : 'bad');
  });

  /* ---- account -------------------------------------------------------- */

  root.querySelector('#account-panel')?.addEventListener('click', async (event) => {
    if (event.target.closest('[data-sign-in]')) {
      openAuthSheet({ reason: 'برای ذخیرهٔ معانی و مدیر مدل‌ها وارد شوید.' });
      return;
    }
    const signOut = event.target.closest('[data-sign-out]');
    if (signOut) {
      signOut.disabled = true;
      try {
        await sb.signOut();
        toast('از حساب خارج شدید.', 'ok');
        setTimeout(() => loadModels(), 200);
      } catch (error) {
        signOut.disabled = false;
        toast(error?.message || 'خروج ناموفق بود.', 'bad');
      }
    }
  });

  /* ---- test ----------------------------------------------------------- */

  root.querySelector('[data-test]')?.addEventListener('click', async (event) => {
    const button = event.currentTarget;
    if (!ai.getApiKey()) {
      toast('اول کلید OpenRouter را ذخیره کنید.', 'warn');
      return;
    }
    const id = getSettings().model;
    const modelRow = models.find((model) => model.id === id) || null;
    if (!modelRow) {
      toast('اول یک مدل را به‌عنوان پیش‌فرض انتخاب کنید.', 'warn');
      return;
    }
    const original = button.innerHTML;
    button.disabled = true;
    button.innerHTML = `<span class="loader"></span> در حال آزمودن…`;
    testResult.innerHTML = '';
    try {
      const result = await ai.testModel(modelRow);
      testResult.innerHTML = `<div class="form-note form-note--ok">
          پاسخ ${esc(result.model || id)}: ${esc(result.text || '—')}
        </div>`;
    } catch (error) {
      testResult.innerHTML = `<div class="form-note form-note--bad">${esc(error?.message || 'آزمون ناموفق بود.')}</div>`;
    } finally {
      button.disabled = false;
      button.innerHTML = original;
    }
  });

  /* ---- local data ----------------------------------------------------- */

  root.querySelector('[data-reset-prefs]')?.addEventListener('click', () => {
    patchSettings({
      theme: DEFAULTS.theme,
      quranFont: DEFAULTS.quranFont,
      scale: DEFAULTS.scale,
      showTranslation: DEFAULTS.showTranslation
    });
    toast('ترجیح‌های نمایش بازنشانی شد.', 'ok');
    mountSettings(root, params, ctx);
  });

  root.querySelector('[data-clear-read]')?.addEventListener('click', () => {
    const prefix = CONFIG.storagePrefix;
    try {
      localStorage.removeItem(`${prefix}read.v1`);
      toast('وضعیت مطالعه پاک شد.', 'ok');
    } catch {
      toast('پاک کردن ناموفق بود.', 'bad');
    }
  });

  fillSelect();
  drawModels();
  if (sb.hasCredentials()) loadModels();

  return () => {
    offSession?.();
  };
}
