-- Tighten delete on shared saved words: only the creator may delete a row.
drop policy if exists qrn_ds_saved_words_delete on public.qrn_ds_saved_words;
create policy qrn_ds_saved_words_delete on public.qrn_ds_saved_words
  for delete using (auth.uid() is not null and created_by = auth.uid());

-- Add helpful index for the history lookup.
create index if not exists qrn_ds_saved_word_history_word_idx
  on public.qrn_ds_saved_word_history (saved_word_id, replaced_at desc);
