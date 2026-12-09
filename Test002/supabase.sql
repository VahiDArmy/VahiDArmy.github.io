-- ============================================================
-- OS Review Schema
-- ============================================================
create extension if not exists "pgcrypto";

create table if not exists public.os_review_items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  title       text not null check (length(trim(title)) > 0),
  platform    text not null check (length(trim(platform)) > 0),
  seller      text not null check (length(trim(seller)) > 0),
  rating      text not null check (rating in ('good','bad','awful')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.os_review_items enable row level security;

drop policy if exists "os_review_select_own" on public.os_review_items;
drop policy if exists "os_review_insert_own" on public.os_review_items;
drop policy if exists "os_review_update_own" on public.os_review_items;
drop policy if exists "os_review_delete_own" on public.os_review_items;

create policy "os_review_select_own" on public.os_review_items
  for select using (auth.uid() = user_id);

create policy "os_review_insert_own" on public.os_review_items
  for insert with check (auth.uid() = user_id);

create policy "os_review_update_own" on public.os_review_items
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "os_review_delete_own" on public.os_review_items
  for delete using (auth.uid() = user_id);

create index if not exists os_review_items_user_created_idx
  on public.os_review_items (user_id, created_at desc);

create index if not exists os_review_items_user_title_idx
  on public.os_review_items (user_id, title);

create index if not exists os_review_items_user_platform_idx
  on public.os_review_items (user_id, platform);

create index if not exists os_review_items_user_seller_idx
  on public.os_review_items (user_id, seller);

create or replace function public.os_review_set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists os_review_items_updated_at on public.os_review_items;
create trigger os_review_items_updated_at
  before update on public.os_review_items
  for each row execute function public.os_review_set_updated_at();
