-- ============================================================================
-- قرآن کریم — Supabase schema
-- Run once in: Supabase Dashboard → SQL Editor → New query → Run
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1) General AI model registry. No prefix: this table is app-wide and shared.
-- ---------------------------------------------------------------------------
create table if not exists public.ai_models (
  id                   text primary key,          -- e.g. 'vendor/model:free'
  name                 text not null,
  description          text,
  context_length       integer,
  max_output_tokens    integer,
  pricing_prompt       numeric,
  pricing_completion   numeric,
  input_modalities     text[] not null default '{text}',
  supported_parameters text[] not null default '{}',
  supports_reasoning   boolean not null default false,
  reasoning_required   boolean not null default false,
  is_free              boolean not null default false,
  is_active            boolean not null default true,
  sort_order           integer not null default 0,
  raw                  jsonb,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

alter table public.ai_models enable row level security;

drop policy if exists "ai_models public read" on public.ai_models;
create policy "ai_models public read"
  on public.ai_models for select
  to anon, authenticated
  using (true);

drop policy if exists "ai_models signed-in write" on public.ai_models;
create policy "ai_models signed-in write"
  on public.ai_models for all
  to authenticated
  using (true) with check (true);

grant select on public.ai_models to anon, authenticated;
grant insert, update, delete on public.ai_models to authenticated;

-- ---------------------------------------------------------------------------
-- 2) Saved word meanings. Prefixed qrn_fb_ and private to each account.
-- ---------------------------------------------------------------------------
create table if not exists public.qrn_fb_word_meanings (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid()
             references auth.users (id) on delete cascade,
  surah      smallint not null check (surah between 1 and 114),
  ayah       smallint not null check (ayah > 0),
  word_index smallint not null check (word_index >= 0),
  arabic     text not null,
  meaning    text not null,
  model      text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, surah, ayah, word_index)
);

create index if not exists qrn_fb_word_meanings_user_idx
  on public.qrn_fb_word_meanings (user_id, surah, ayah);

alter table public.qrn_fb_word_meanings enable row level security;

drop policy if exists "own word meanings read" on public.qrn_fb_word_meanings;
create policy "own word meanings read"
  on public.qrn_fb_word_meanings for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "own word meanings insert" on public.qrn_fb_word_meanings;
create policy "own word meanings insert"
  on public.qrn_fb_word_meanings for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "own word meanings update" on public.qrn_fb_word_meanings;
create policy "own word meanings update"
  on public.qrn_fb_word_meanings for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "own word meanings delete" on public.qrn_fb_word_meanings;
create policy "own word meanings delete"
  on public.qrn_fb_word_meanings for delete
  to authenticated
  using (user_id = auth.uid());

grant select, insert, update, delete on public.qrn_fb_word_meanings to authenticated;
