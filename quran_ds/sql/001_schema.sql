
```sql
-- qrn_ds schema: Quran personal site
-- Run in Supabase SQL editor.

create extension if not exists pgcrypto;

-- Shared, saved word translations (common across all users)
create table if not exists public.qrn_ds_saved_words (
  id uuid primary key default gen_random_uuid(),
  surah int not null check (surah between 1 and 114),
  ayah int not null check (ayah >= 1),
  word_index int not null check (word_index >= 0),
  word_ar text not null,
  translation_fa text not null,
  model_requested text default 'openrouter/free',
  model_used text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (surah, ayah, word_index)
);

create index if not exists qrn_ds_saved_words_ref_idx
  on public.qrn_ds_saved_words (surah, ayah);

-- Every superseded translation is preserved
create table if not exists public.qrn_ds_saved_word_history (
  id uuid primary key default gen_random_uuid(),
  saved_word_id uuid not null references public.qrn_ds_saved_words(id) on delete cascade,
  translation_fa text not null,
  model_requested text,
  model_used text,
  replaced_by uuid references auth.users(id) on delete set null,
  replaced_at timestamptz not null default now()
);

create index if not exists qrn_ds_saved_word_history_word_idx
  on public.qrn_ds_saved_word_history (saved_word_id, replaced_at desc);

-- Per-user bookmarks
create table if not exists public.qrn_ds_bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  surah int not null check (surah between 1 and 114),
  ayah int not null check (ayah >= 1),
  note text,
  created_at timestamptz not null default now(),
  unique (user_id, surah, ayah)
);

create index if not exists qrn_ds_bookmarks_user_idx
  on public.qrn_ds_bookmarks (user_id, created_at desc);

-- Per-user notes
create table if not exists public.qrn_ds_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  surah int not null check (surah between 1 and 114),
  ayah int not null check (ayah >= 1),
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists qrn_ds_notes_user_idx
  on public.qrn_ds_notes (user_id, updated_at desc);

-- Per-user last reading position
create table if not exists public.qrn_ds_reading_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  surah int not null check (surah between 1 and 114),
  ayah int not null check (ayah >= 1),
  updated_at timestamptz not null default now()
);

-- AI call log
create table if not exists public.qrn_ds_ai_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  kind text not null,          -- 'word' | 'ask'
  context text,
  model_requested text,
  model_used text,
  status text,                 -- 'ok' | 'error'
  error text,
  latency_ms int,
  created_at timestamptz not null default now()
);

create index if not exists qrn_ds_ai_log_created_idx
  on public.qrn_ds_ai_log (created_at desc);

-- General AI models registry (NO prefix)
create table if not exists public.ai_models (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  label text not null,
  provider text,
  context_length int,
  is_free boolean not null default true,
  enabled boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- updated_at trigger
create or replace function public.qrn_ds_set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_qrn_ds_saved_words_updated on public.qrn_ds_saved_words;
create trigger trg_qrn_ds_saved_words_updated
  before update on public.qrn_ds_saved_words
  for each row execute function public.qrn_ds_set_updated_at();

drop trigger if exists trg_qrn_ds_notes_updated on public.qrn_ds_notes;
create trigger trg_qrn_ds_notes_updated
  before update on public.qrn_ds_notes
  for each row execute function public.qrn_ds_set_updated_at();

drop trigger if exists trg_ai_models_updated on public.ai_models;
create trigger trg_ai_models_updated
  before update on public.ai_models
  for each row execute function public.qrn_ds_set_updated_at();
