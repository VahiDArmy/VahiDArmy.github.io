-- =========================================================================
-- quran_schema.sql — parallel Quran site additions.
-- Adds `status` to word_translations and opens it for anonymous read/write.
-- Assumes ai_models already exists and is populated — do not modify it here.
-- =========================================================================

-- 1. Extra field on word_translations -------------------------------------
alter table public.word_translations
  add column if not exists status text not null default 'ai'
    check (status in ('ai', 'approved', 'edited'));

-- 2. RLS on word_translations ---------------------------------------------
alter table public.word_translations enable row level security;

drop policy if exists "word_translations_read"   on public.word_translations;
drop policy if exists "word_translations_insert" on public.word_translations;
drop policy if exists "word_translations_update" on public.word_translations;

create policy "word_translations_read"
  on public.word_translations
  for select to anon, authenticated using (true);

create policy "word_translations_insert"
  on public.word_translations
  for insert to anon, authenticated with check (true);

create policy "word_translations_update"
  on public.word_translations
  for update to anon, authenticated using (true) with check (true);

-- 3. (OPTIONAL) ai_models read policy -------------------------------------
-- Skip if you already have RLS enabled on ai_models with a read policy.
-- Only needed so anonymous visitors can fetch the model list.
--
-- alter table public.ai_models enable row level security;
-- drop policy if exists "ai_models_read" on public.ai_models;
-- create policy "ai_models_read"
--   on public.ai_models
--   for select to anon, authenticated using (true);
