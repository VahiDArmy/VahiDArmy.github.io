-- =========================================================================
-- schema.sql
-- Tables for the daily-verse reader. All tables are prefixed istghfar_ds_.
-- Run once in the Supabase SQL editor.
-- =========================================================================

-- ---------------------------------------------------------------------
-- 1. Verses
-- ---------------------------------------------------------------------

create table if not exists public.istghfar_ds_verses (
  id              text primary key,
  sort_index      integer not null default 0,
  surah           integer,
  ayah            integer,
  surah_name      text,
  arabic          text not null,
  translation     text,
  transliteration text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists istghfar_ds_verses_sort_idx
  on public.istghfar_ds_verses (sort_index);

-- ---------------------------------------------------------------------
-- 2. Words
-- ---------------------------------------------------------------------

create table if not exists public.istghfar_ds_words (
  id              bigserial primary key,
  verse_id        text not null references public.istghfar_ds_verses (id) on delete cascade,
  position        integer not null,
  arabic          text not null,
  translation     text,
  transliteration text,
  created_at      timestamptz not null default now()
);

create index if not exists istghfar_ds_words_verse_idx
  on public.istghfar_ds_words (verse_id, position);

-- ---------------------------------------------------------------------
-- 3. Daily overrides
-- ---------------------------------------------------------------------

create table if not exists public.istghfar_ds_daily (
  day             date primary key,
  verse_id        text not null references public.istghfar_ds_verses (id) on delete cascade,
  created_at      timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 4. Anonymous view counters
-- ---------------------------------------------------------------------

create table if not exists public.istghfar_ds_views (
  id              bigserial primary key,
  verse_id        text,
  day             date,
  created_at      timestamptz not null default now()
);

create index if not exists istghfar_ds_views_day_idx
  on public.istghfar_ds_views (day);

-- ---------------------------------------------------------------------
-- 5. Row level security
-- ---------------------------------------------------------------------

alter table public.istghfar_ds_verses enable row level security;
alter table public.istghfar_ds_words  enable row level security;
alter table public.istghfar_ds_daily  enable row level security;
alter table public.istghfar_ds_views  enable row level security;

-- Public read on content tables.

drop policy if exists "istghfar_ds_verses_read" on public.istghfar_ds_verses;
create policy "istghfar_ds_verses_read"
  on public.istghfar_ds_verses
  for select
  to anon, authenticated
  using (true);

drop policy if exists "istghfar_ds_words_read" on public.istghfar_ds_words;
create policy "istghfar_ds_words_read"
  on public.istghfar_ds_words
  for select
  to anon, authenticated
  using (true);

drop policy if exists "istghfar_ds_daily_read" on public.istghfar_ds_daily;
create policy "istghfar_ds_daily_read"
  on public.istghfar_ds_daily
  for select
  to anon, authenticated
  using (true);

-- Anonymous visitors may only append to the view log, never read it.

drop policy if exists "istghfar_ds_views_insert" on public.istghfar_ds_views;
create policy "istghfar_ds_views_insert"
  on public.istghfar_ds_views
  for insert
  to anon, authenticated
  with check (true);

-- ---------------------------------------------------------------------
-- 6. updated_at trigger
-- ---------------------------------------------------------------------

create or replace function public.istghfar_ds_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists istghfar_ds_verses_touch on public.istghfar_ds_verses;

create trigger istghfar_ds_verses_touch
  before update on public.istghfar_ds_verses
  for each row
  execute function public.istghfar_ds_touch_updated_at();

-- ---------------------------------------------------------------------
-- 7. Optional seed example (safe to delete)
-- ---------------------------------------------------------------------

insert into public.istghfar_ds_verses
  (id, sort_index, surah, ayah, surah_name, arabic, translation, transliteration)
values
  (
    'v-71-10',
    1,
    71,
    10,
    'Nuh',
    'فَقُلْتُ اسْتَغْفِرُوا رَبَّكُمْ إِنَّهُ كَانَ غَفَّارًا',
    'So I said: Seek forgiveness of your Lord. Indeed, He is ever a Perpetual Forgiver.',
    'Faqultu istaghfiroo rabbakum innahu kana ghaffaran'
  )
on conflict (id) do nothing;
