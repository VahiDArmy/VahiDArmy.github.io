-- Enable RLS on existing tables if not already enabled
alter table public.word_translations enable row level security;
alter table public.ai_models enable row level security;

-- word_translations policies
drop policy if exists "Allow public read access" on public.word_translations;
create policy "Allow public read access" on public.word_translations for select using (true);

drop policy if exists "Allow authenticated insert" on public.word_translations;
create policy "Allow authenticated insert" on public.word_translations for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Allow authenticated update" on public.word_translations;
create policy "Allow authenticated update" on public.word_translations for update to authenticated using (auth.uid() = user_id);

-- ai_models policies
drop policy if exists "Allow public read access" on public.ai_models;
create policy "Allow public read access" on public.ai_models for select using (true);

-- New table: quran_ds_reading_position
create table if not exists public.quran_ds_reading_position (
  user_id uuid not null primary key references auth.users(id) on delete cascade,
  surah smallint not null check (surah >= 1 and surah <= 114),
  ayah smallint not null check (ayah >= 1),
  updated_at timestamp with time zone not null default now()
);

alter table public.quran_ds_reading_position enable row level security;

drop policy if exists "Users can view own position" on public.quran_ds_reading_position;
create policy "Users can view own position" on public.quran_ds_reading_position for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Users can insert own position" on public.quran_ds_reading_position;
create policy "Users can insert own position" on public.quran_ds_reading_position for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Users can update own position" on public.quran_ds_reading_position;
create policy "Users can update own position" on public.quran_ds_reading_position for update to authenticated using (auth.uid() = user_id);

-- New table: quran_ds_user_preferences
create table if not exists public.quran_ds_user_preferences (
  user_id uuid not null primary key references auth.users(id) on delete cascade,
  selected_model text references public.ai_models(model_id) on delete set null,
  updated_at timestamp with time zone not null default now()
);

alter table public.quran_ds_user_preferences enable row level security;

drop policy if exists "Users can view own preferences" on public.quran_ds_user_preferences;
create policy "Users can view own preferences" on public.quran_ds_user_preferences for select to authenticated using (auth.uid() = user_id);

drop policy if exists "Users can insert own preferences" on public.quran_ds_user_preferences;
create policy "Users can insert own preferences" on public.quran_ds_user_preferences for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "Users can update own preferences" on public.quran_ds_user_preferences;
create policy "Users can update own preferences" on public.quran_ds_user_preferences for update to authenticated using (auth.uid() = user_id);
