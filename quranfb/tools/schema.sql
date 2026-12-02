-- ============================================================
--  قرآن کریم — اسکیمای Supabase
--  یک بار در: Supabase Dashboard → SQL Editor → New query → Run
-- ============================================================
--
--  طراحی:
--   * qrn_fb_word_history : فقط افزودن (append-only). معنای جاری هر واژه
--     «جدیدترین ردیف» برای (surah, ayah, word) است. همین کار امکان «ترجمهٔ
--     دوباره» و نگه‌داشتن تاریخچه را بدون نیاز به UPDATE/DELETE می‌دهد.
--   * qrn_fb_words : نمای آمادهٔ معنای جاری.
--   * ai_models : فهرست مشترک مدل‌های رایگان OpenRouter (بدون پیشوند).
--
--  دسترسی عمومی فقط «خواندن + افزودن» است؛ ویرایش و حذف برای anon بسته است.
-- ============================================================

-- ------------------------------------------------------------
-- ۱) تاریخچهٔ معنای واژه‌ها (منبع حقیقت)
-- ------------------------------------------------------------
create table if not exists public.qrn_fb_word_history (
  id          bigint generated always as identity primary key,
  surah       smallint not null check (surah between 1 and 114),
  ayah        smallint not null check (ayah between 1 and 300),
  word        smallint not null check (word between 0 and 600),
  meaning     text     not null check (char_length(btrim(meaning)) between 1 and 120),
  source      text     not null default 'ai' check (source in ('ai', 'manual')),
  model       text,
  created_at  timestamptz not null default now()
);

create index if not exists qrn_fb_word_history_lookup_idx
  on public.qrn_fb_word_history (surah, ayah, word, created_at desc, id desc);

create index if not exists qrn_fb_word_history_surah_idx
  on public.qrn_fb_word_history (surah, created_at);

comment on table public.qrn_fb_word_history is
  'معنای واژه‌به‌واژه؛ فقط افزودن. معنای جاری = جدیدترین ردیف هر (surah, ayah, word).';

-- ------------------------------------------------------------
-- ۲) نمای «معنای جاری»
-- ------------------------------------------------------------
create or replace view public.qrn_fb_words
with (security_invoker = on) as
select distinct on (surah, ayah, word)
  surah,
  ayah,
  word,
  meaning,
  source,
  model,
  created_at
from public.qrn_fb_word_history
order by surah, ayah, word, created_at desc, id desc;

-- ------------------------------------------------------------
-- ۳) فهرست مشترک مدل‌های رایگان (بدون پیشوند)
-- ------------------------------------------------------------
create table if not exists public.ai_models (
  id                  text primary key,
  name                text not null,
  context_length      integer,
  modality            text,
  prompt_price        text,
  completion_price    text,
  is_free             boolean not null default true,
  supports_reasoning  boolean not null default false,
  reasoning_mandatory boolean not null default false,
  enabled             boolean not null default true,
  status              text not null default 'active' check (status in ('active', 'missing', 'blocked')),
  sort_order          integer,
  last_seen_at        timestamptz not null default now(),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

comment on table public.ai_models is
  'کاتالوگ مشترک مدل‌های رایگان OpenRouter؛ تنظیمات هر دستگاه در مرورگر ذخیره می‌شود.';

-- ------------------------------------------------------------
-- ۴) دسترسی‌ها
-- ------------------------------------------------------------
grant usage on schema public to anon, authenticated;

grant select, insert on public.qrn_fb_word_history to anon, authenticated;
grant select on public.qrn_fb_words to anon, authenticated;
grant select, insert on public.ai_models to anon, authenticated;

grant usage, select on all sequences in schema public to anon, authenticated;

-- ------------------------------------------------------------
-- ۵) RLS: خواندن برای همه، افزودن برای همه، بدون ویرایش/حذف
-- ------------------------------------------------------------
alter table public.qrn_fb_word_history enable row level security;

drop policy if exists qrn_fb_word_history_read on public.qrn_fb_word_history;
create policy qrn_fb_word_history_read
  on public.qrn_fb_word_history
  for select
  to anon, authenticated
  using (true);

drop policy if exists qrn_fb_word_history_insert on public.qrn_fb_word_history;
create policy qrn_fb_word_history_insert
  on public.qrn_fb_word_history
  for insert
  to anon, authenticated
  with check (true);

-- هیچ سیاست update/delete وجود ندارد ⇒ این کارها رد می‌شوند.

alter table public.ai_models enable row level security;

drop policy if exists ai_models_read on public.ai_models;
create policy ai_models_read
  on public.ai_models
  for select
  to anon, authenticated
  using (true);

drop policy if exists ai_models_insert on public.ai_models;
create policy ai_models_insert
  on public.ai_models
  for insert
  to anon, authenticated
  with check (true);

-- ------------------------------------------------------------
-- ۶) بررسی سلامت
-- ------------------------------------------------------------
select
  'ok' as status,
  (select count(*) from public.qrn_fb_word_history) as word_rows,
  (select count(*) from public.ai_models) as model_rows;
