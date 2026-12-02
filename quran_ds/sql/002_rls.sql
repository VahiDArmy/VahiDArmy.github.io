
```sql
-- Row Level Security

alter table public.qrn_ds_saved_words            enable row level security;
alter table public.qrn_ds_saved_word_history     enable row level security;
alter table public.qrn_ds_bookmarks              enable row level security;
alter table public.qrn_ds_notes                  enable row level security;
alter table public.qrn_ds_reading_state          enable row level security;
alter table public.qrn_ds_ai_log                 enable row level security;
alter table public.ai_models                     enable row level security;

-- qrn_ds_saved_words: shared reads, authenticated writes
drop policy if exists qrn_ds_saved_words_select on public.qrn_ds_saved_words;
create policy qrn_ds_saved_words_select on public.qrn_ds_saved_words
  for select using (true);

drop policy if exists qrn_ds_saved_words_insert on public.qrn_ds_saved_words;
create policy qrn_ds_saved_words_insert on public.qrn_ds_saved_words
  for insert with check (auth.uid() is not null);

drop policy if exists qrn_ds_saved_words_update on public.qrn_ds_saved_words;
create policy qrn_ds_saved_words_update on public.qrn_ds_saved_words
  for update using (auth.uid() is not null) with check (auth.uid() is not null);

drop policy if exists qrn_ds_saved_words_delete on public.qrn_ds_saved_words;
create policy qrn_ds_saved_words_delete on public.qrn_ds_saved_words
  for delete using (auth.uid() is not null);

-- history
drop policy if exists qrn_ds_saved_word_history_select on public.qrn_ds_saved_word_history;
create policy qrn_ds_saved_word_history_select on public.qrn_ds_saved_word_history
  for select using (true);

drop policy if exists qrn_ds_saved_word_history_insert on public.qrn_ds_saved_word_history;
create policy qrn_ds_saved_word_history_insert on public.qrn_ds_saved_word_history
  for insert with check (auth.uid() is not null);

-- bookmarks
drop policy if exists qrn_ds_bookmarks_all on public.qrn_ds_bookmarks;
create policy qrn_ds_bookmarks_all on public.qrn_ds_bookmarks
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- notes
drop policy if exists qrn_ds_notes_all on public.qrn_ds_notes;
create policy qrn_ds_notes_all on public.qrn_ds_notes
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- reading state
drop policy if exists qrn_ds_reading_state_all on public.qrn_ds_reading_state;
create policy qrn_ds_reading_state_all on public.qrn_ds_reading_state
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ai log
drop policy if exists qrn_ds_ai_log_select on public.qrn_ds_ai_log;
create policy qrn_ds_ai_log_select on public.qrn_ds_ai_log
  for select using (auth.uid() is not null);

drop policy if exists qrn_ds_ai_log_insert on public.qrn_ds_ai_log;
create policy qrn_ds_ai_log_insert on public.qrn_ds_ai_log
  for insert with check (auth.uid() is not null);

-- ai_models: public read, authenticated write
drop policy if exists ai_models_select on public.ai_models;
create policy ai_models_select on public.ai_models
  for select using (true);

drop policy if exists ai_models_insert on public.ai_models;
create policy ai_models_insert on public.ai_models
  for insert with check (auth.uid() is not null);

drop policy if exists ai_models_update on public.ai_models;
create policy ai_models_update on public.ai_models
  for update using (auth.uid() is not null) with check (auth.uid() is not null);

drop policy if exists ai_models_delete on public.ai_models;
create policy ai_models_delete on public.ai_models
  for delete using (auth.uid() is not null);
