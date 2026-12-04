-- ============ SETUP (once) ============
-- 1. Supabase > SQL Editor: run this whole file (safe to re-run).
-- 2. Authentication > Users > Add user (your email + password, tick "Auto Confirm User"),
--    then Authentication > turn off new sign-ups.
-- 3. Run this one line with your email (it makes you the only account allowed to write):
--      insert into qrn_c_owner select id from auth.users where email = 'YOU@EXAMPLE.COM' on conflict do nothing;
-- 4. Push this folder to GitHub (put 1.json ... 114.json in /content) and enable Pages.
-- 5. Open the site, sign in (face icon), open the star icon, paste your OpenRouter key,
--    press "دریافت مدل‌های رایگان".

-- ---- owner lock ----
create table if not exists qrn_c_owner (user_id uuid primary key references auth.users(id) on delete cascade);
alter table qrn_c_owner enable row level security;
create or replace function qrn_c_is_owner() returns boolean
language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.qrn_c_owner where user_id = auth.uid()) $$;

-- ---- saved word translations (key = surah, ayah, word index inside the ayah) ----
create table if not exists qrn_c_words (
  surah int not null, ayah int not null, widx int not null,
  word text not null, fa text not null, parts jsonb,
  model_req text, model_used text,
  reasoning boolean default false, flagged boolean default false,
  history jsonb default '[]'::jsonb, updated_at timestamptz default now(),
  primary key (surah, ayah, widx)
);
alter table qrn_c_words enable row level security;
drop policy if exists qrn_c_words_owner on qrn_c_words;
create policy qrn_c_words_owner on qrn_c_words for all to authenticated
  using (qrn_c_is_owner()) with check (qrn_c_is_owner());

-- ---- ai_models: general table, no prefix (also safe if it already exists) ----
create table if not exists ai_models (id uuid primary key default gen_random_uuid());
alter table ai_models
  add column if not exists provider text default 'openrouter',
  add column if not exists model_id text,
  add column if not exists name text,
  add column if not exists description text,
  add column if not exists context_length int,
  add column if not exists max_output int,
  add column if not exists supported_params jsonb default '[]'::jsonb,
  add column if not exists supports_reasoning boolean default false,
  add column if not exists reasoning_mandatory boolean default false,
  add column if not exists reasoning_mode text default 'auto',   -- off | auto | on
  add column if not exists is_router boolean default false,
  add column if not exists is_active boolean default true,
  add column if not exists available boolean default true,       -- false = vanished from OpenRouter's free list
  add column if not exists deleted_at timestamptz,               -- soft delete: a later fetch will not bring it back
  add column if not exists priority int default 100,
  add column if not exists ok_count int default 0,
  add column if not exists fail_count int default 0,
  add column if not exists last_error text,
  add column if not exists last_used_at timestamptz,
  add column if not exists created_at timestamptz default now(),
  add column if not exists updated_at timestamptz default now();
create unique index if not exists ai_models_model_id_key on ai_models (model_id);
alter table ai_models enable row level security;
drop policy if exists ai_models_read on ai_models;
drop policy if exists ai_models_write on ai_models;
create policy ai_models_read on ai_models for select to authenticated using (true);
create policy ai_models_write on ai_models for all to authenticated
  using (qrn_c_is_owner()) with check (qrn_c_is_owner());

notify pgrst, 'reload schema';
