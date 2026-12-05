-- =============================================================
-- Word-by-word translations (confirmed by the person, one row per word)
-- Run once in the Supabase SQL editor.
-- =============================================================
create table if not exists public.word_translations (
  id          uuid primary key default gen_random_uuid(),
  surah       smallint not null check (surah between 1 and 114),
  ayah        smallint not null check (ayah >= 1),
  word_index  smallint not null check (word_index >= 0),   -- position of the word in the ayah
  word_ar     text     not null,                           -- the word as it was when translated
  translation text     not null check (char_length(translation) between 1 and 60),
  model       text,                                        -- AI model that proposed it (null = typed by hand)
  user_id     uuid default auth.uid() references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (surah, ayah, word_index)
);

alter table public.word_translations enable row level security;

-- Everyone can read (the browse page is public); only signed-in users can change.
drop policy if exists "word_translations read"   on public.word_translations;
drop policy if exists "word_translations insert" on public.word_translations;
drop policy if exists "word_translations update" on public.word_translations;
drop policy if exists "word_translations delete" on public.word_translations;

create policy "word_translations read"   on public.word_translations for select using (true);
create policy "word_translations insert" on public.word_translations for insert to authenticated with check (true);
create policy "word_translations update" on public.word_translations for update to authenticated using (true) with check (true);
create policy "word_translations delete" on public.word_translations for delete to authenticated using (true);
