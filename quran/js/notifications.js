// =============================================================
// نوتیفیکیشن‌های کامنت‌های جدید (با Supabase Realtime)
// =============================================================
(function () {
  let subscription = null;
  let isListening = false;

  async function startListening() {
    if (isListening) return;
    isListening = true; // claim it before awaiting so concurrent calls cannot double-subscribe
    const session = await Auth.getSession();
    if (!session) { isListening = false; return; } // فقط کاربر لاگین‌شده

    subscription = sb
      .channel('comments-notifications')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'comments',
        },
        async (payload) => {
          const newComment = payload.new;
          // دریافت اطلاعات تفسیر
          const { data: tafsir, error } = await sb
            .from('tafsirs')
            .select('surah, ayah')
            .eq('id', newComment.tafsir_id)
            .single();
          if (error || !tafsir) return;

          // دریافت نام سوره
          const index = await QuranData.getIndex();
          const surahMeta = index.find((s) => s.number === tafsir.surah);
          const surahName = surahMeta ? surahMeta.name_fa : tafsir.surah;

          const message = `💬 نظر جدید از "${newComment.guest_name}" روی تفسیر سورهٔ ${surahName} آیهٔ ${UI.toPersianDigits(tafsir.ayah)}`;
          const link = `#/browse/${tafsir.surah}/${tafsir.ayah}`;

          UI.toast(message, link);
        }
      )
      .subscribe();
  }

  function stopListening() {
    if (subscription) {
      subscription.unsubscribe();
      subscription = null;
    }
    isListening = false;
  }

  // Start when the person is (or becomes) signed in, stop when they sign out.
  // Previously this only ran once at page load, so signing in afterwards never
  // enabled notifications.
  startListening();
  sb.auth.onAuthStateChange((_event, session) => {
    if (session) startListening(); else stopListening();
  });
  window.addEventListener('beforeunload', stopListening);
})();