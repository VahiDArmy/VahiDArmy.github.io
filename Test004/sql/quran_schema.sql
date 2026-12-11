-- =========================================================================
-- quran_schema.sql — parallel Quran site additions.
-- =========================================================================

-- Extra field on word_translations -----------------------------------------
alter table public.word_translations
  add column if not exists status text not null default 'ai'
    check (status in ('ai', 'approved', 'edited'));

-- RLS ----------------------------------------------------------------------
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

alter table public.ai_models enable row level security;

drop policy if exists "ai_models_read" on public.ai_models;
create policy "ai_models_read"
  on public.ai_models
  for select to anon, authenticated using (active = true);

-- Optional: seed common free OpenRouter models -----------------------------
insert into public.ai_models (model_id, label, provider, context_length, active, is_default, sort) values
  ('meta-llama/llama-3.3-70b-instruct:free', 'Llama 3.3 70B', 'Meta',    131072, true, true,  10),
  ('google/gemini-2.0-flash-exp:free',       'Gemini 2.0 Flash', 'Google', 1000000, true, false, 20),
  ('qwen/qwen-2.5-72b-instruct:free',        'Qwen 2.5 72B',  'Alibaba',  32768, true, false, 30),
  ('mistralai/mistral-nemo:free',            'Mistral Nemo',  'Mistral',  131072, true, false, 40)
on conflict (model_id) do nothing;
