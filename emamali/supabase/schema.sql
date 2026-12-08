-- IFB · read-only verses for the public daily-verse app
-- Run in Supabase → SQL Editor.

create table if not exists public.ifb_verses (
  id         integer primary key,
  arabic     text not null,
  persian    text not null,
  updated_at timestamptz not null default now()
);

alter table public.ifb_verses enable row level security;

drop policy if exists "ifb_verses_public_read" on public.ifb_verses;
create policy "ifb_verses_public_read"
  on public.ifb_verses
  for select
  to anon, authenticated
  using (true);

grant select on table public.ifb_verses to anon, authenticated;
