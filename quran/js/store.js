// =============================================================
// لایهٔ ذخیره‌سازی تفسیرها، نظرات، نسل‌های AI و فیدبک
// =============================================================
const Store = (function () {
  async function getLatestTafsir() {
    const { data, error } = await sb.from('tafsirs').select('*').order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (error) throw error;
    return data;
  }

  async function getTafsirsForAyah(surah, ayah) {
    const { data, error } = await sb.from('tafsirs').select('*').eq('surah', surah).eq('ayah', ayah).order('created_at', { ascending: false });
    if (error) throw error;
    return data;
  }

  async function addTafsir({ surah, ayah, content, tags }) {
    const round = await getCurrentRound();
    const { data, error } = await sb.from('tafsirs').insert({ surah, ayah, round_number: round, content, tags: tags || [] }).select().single();
    if (error) throw error;
    return data;
  }

  async function updateTafsir(id, content, tags) {
    const { data, error } = await sb.from('tafsirs').update({ content, tags: tags || [] }).eq('id', id).select().single();
    if (error) throw error;
    return data;
  }

  async function deleteTafsir(id) {
    const { error } = await sb.from('tafsirs').delete().eq('id', id);
    if (error) throw error;
  }

  async function getComments(tafsirId) {
    const { data, error } = await sb.from('comments').select('*').eq('tafsir_id', tafsirId).order('created_at', { ascending: true });
    if (error) throw error;
    return data;
  }

  async function addComment({ tafsirId, guestName, content }) {
    const { data, error } = await sb.from('comments').insert({ tafsir_id: tafsirId, guest_name: guestName, content }).select().single();
    if (error) throw error;
    return data;
  }

  async function deleteComment(id) {
    const { error } = await sb.from('comments').delete().eq('id', id);
    if (error) throw error;
  }

  async function getAllTags() {
    const { data, error } = await sb.from('tafsirs').select('tags');
    if (error) throw error;
    const freq = new Map();
    for (const row of data) {
      for (const tag of row.tags || []) {
        freq.set(tag, (freq.get(tag) || 0) + 1);
      }
    }
    return Array.from(freq.entries()).map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count);
  }

  async function getTafsirsByTag(tag) {
    const { data, error } = await sb.from('tafsirs').select('*').contains('tags', [tag]).order('created_at', { ascending: false });
    if (error) throw error;
    return data;
  }

  async function syncAyahLinks(tafsirId, fromSurah, fromAyah, links) {
    const { error: delErr } = await sb.from('ayah_links').delete().eq('tafsir_id', tafsirId);
    if (delErr) throw delErr;
    if (!links.length) return;
    const rows = links.map((l) => ({
      tafsir_id: tafsirId, from_surah: fromSurah, from_ayah: fromAyah, to_surah: l.surah, to_ayah: l.ayah, excerpt: l.excerpt,
    }));
    const { error } = await sb.from('ayah_links').insert(rows);
    if (error) throw error;
  }

  async function getAllLinks() {
    const { data, error } = await sb.from('ayah_links').select('*');
    if (error) throw error;
    return data;
  }

  async function isMarked(surah, ayah) {
    const { data: { session } } = await sb.auth.getSession();
    if (!session?.user?.id) return false;
    const { data, error } = await sb.from('marked_ayahs').select('surah').eq('surah', surah).eq('ayah', ayah).eq('user_id', session.user.id).maybeSingle();
    if (error) throw error;
    return !!data;
  }

  async function toggleMark(surah, ayah, mark) {
    const { data: { session } } = await sb.auth.getSession();
    if (!session?.user?.id) throw new Error('برای نشانک‌گذاری باید وارد شوید');
    
    if (mark) {
      const { error } = await sb.from('marked_ayahs').upsert({ surah, ayah, user_id: session.user.id }, { onConflict: 'surah,ayah,user_id', ignoreDuplicates: true });
      if (error) throw error;
    } else {
      const { error } = await sb.from('marked_ayahs').delete().eq('surah', surah).eq('ayah', ayah).eq('user_id', session.user.id);
      if (error) throw error;
    }
  }

  async function searchTafsirs(query) {
    const safeQuery = query.replace(/[%_]/g, '\\$&'); 
    const { data, error } = await sb.from('tafsirs').select('*').ilike('content', `%${safeQuery}%`).order('created_at', { ascending: false }).limit(100);
    if (error) throw error;
    return data;
  }

  async function getCurrentRound() {
    const { data, error } = await sb.from('site_meta').select('current_round').eq('id', 1).single();
    if (error) throw error;
    return data.current_round;
  }

  async function getSiteMeta() {
    const { data, error } = await sb.from('site_meta').select('current_round, bookmark_surah, bookmark_ayah').eq('id', 1).single();
    if (error) throw error;
    return data;
  }

  // ★ رفع باگ B1: این متد در browse.js صدا زده می‌شد ولی وجود نداشت
  async function updateBookmark(surah, ayah) {
    const { error } = await sb.from('site_meta').update({ bookmark_surah: surah, bookmark_ayah: ayah }).eq('id', 1);
    if (error) throw error;
  }

  async function getProgress() {
    const meta = await getSiteMeta();
    const readIndex = await QuranData.cumulativeIndex(meta.bookmark_surah, meta.bookmark_ayah);
    const { count, error } = await sb.from('tafsirs').select('*', { count: 'exact', head: true }).eq('round_number', meta.current_round);
    if (error) throw error;
    return {
      round: meta.current_round,
      bookmarkSurah: meta.bookmark_surah,
      bookmarkAyah: meta.bookmark_ayah,
      readIndex,
      tafsirCount: count || 0,
      total: QuranData.TOTAL_AYAHS,
      percent: (readIndex / QuranData.TOTAL_AYAHS) * 100,
    };
  }

  async function advanceBookmarkIfAhead(surah, ayah) {
    const meta = await getSiteMeta();
    const newIndex = await QuranData.cumulativeIndex(surah, ayah);
    const currentIndex = await QuranData.cumulativeIndex(meta.bookmark_surah, meta.bookmark_ayah);
    if (newIndex <= currentIndex) return false;
    const { error } = await sb.from('site_meta').update({ bookmark_surah: surah, bookmark_ayah: ayah }).eq('id', 1);
    if (error) throw error;
    return true;
  }

  async function endRound() {
    const round = await getCurrentRound();
    const { error } = await sb.from('site_meta').update({ current_round: round + 1, bookmark_surah: 1, bookmark_ayah: 1 }).eq('id', 1);
    if (error) throw error;
    return round + 1;
  }

  async function getAiReview(tafsirId) {
    const { data, error } = await sb.from('ai_reviews').select('*').eq('tafsir_id', tafsirId).maybeSingle();
    if (error) throw error;
    return data;
  }

  async function saveAiReview(tafsirId, content) {
    const { data: { session } } = await sb.auth.getSession();
    if (!session?.user?.id) throw new Error('برای ثبت بررسی هوشمند باید وارد حساب شوید');

    const existing = await getAiReview(tafsirId);
    if (existing) {
      const { data, error } = await sb.from('ai_reviews').update({ content, updated_at: new Date().toISOString() }).eq('id', existing.id).select().single();
      if (error) throw error;
      return data;
    }

    const { data, error } = await sb.from('ai_reviews').insert({ tafsir_id: tafsirId, content, user_id: session.user.id }).select().single();
    if (error) throw error;
    return data;
  }

  async function deleteAiReview(tafsirId) {
    const { error } = await sb.from('ai_reviews').delete().eq('tafsir_id', tafsirId);
    if (error) throw error;
  }

  async function callAiReview({ surah, ayah, ayahText, userOpinion }) {
    const { data: { session } } = await sb.auth.getSession();
    if (!session?.access_token) throw new Error('برای بررسی هوشمند باید وارد حساب شوید');

    const fn = localStorage.getItem('ai_fn') || CONFIG.AI_FUNCTION_DEFAULT || 'ai-review';
    const res = await fetch(`${CONFIG.SUPABASE_URL}/functions/v1/${fn}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session.access_token}` },
      body: JSON.stringify({ surah, ayah, ayahText, userOpinion }),
    });

    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'خطا در دریافت پاسخ هوشمند');
    return { content: json.content, model: json.model || null };
  }

  async function saveAskAi({ surah, ayah, model, question, answerRaw }) {
    const { data, error } = await sb.from('ask_ai').insert({ surah, ayah, model, question, answer_raw: answerRaw }).select().single();
    if (error) throw error;
    return data;
  }

  async function getAskAiHistory(surah, ayah, limit = 20) {
    const { data, error } = await sb.from('ask_ai').select('*').eq('surah', surah).eq('ayah', ayah).order('created_at', { ascending: false }).limit(limit);
    if (error) throw error;
    return data || [];
  }

  async function deleteAskAi(id) {
    const { data: gens, error: gErr } = await sb.from('ai_generations').select('id').eq('source', 'ask_ai').eq('ref_id', id);
    if (gErr) throw gErr;
    const ids = (gens || []).map((g) => g.id);
    if (ids.length) {
      await sb.from('ai_feedback').delete().in('generation_id', ids);
      await sb.from('ai_generations').delete().in('id', ids);
    }
    const { error } = await sb.from('ask_ai').delete().eq('id', id);
    if (error) throw error;
  }

  async function updateAskAiRaw(id, answerRaw) {
    const { error } = await sb.from('ask_ai').update({ answer_raw: answerRaw }).eq('id', id);
    if (error) throw error;
  }

  async function createGeneration({ source, refId, model }) {
    const { data, error } = await sb.from('ai_generations').insert({ source, ref_id: refId, model }).select().single();
    if (error) throw error;
    return data;
  }

  async function getLatestGeneration(source, refId) {
    const { data, error } = await sb.from('ai_generations').select('id, model, created_at').eq('source', source).eq('ref_id', refId).order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (error) throw error;
    return data;
  }

  // ★ رفع باگ E5: واکشی تمام نسل‌ها با یک درخواست (N+1 Query Optimization)
  async function getLatestGenerations(refIds) {
    if (!refIds.length) return [];
    const { data, error } = await sb.from('ai_generations')
      .select('id, ref_id, model, created_at')
      .eq('source', 'ask_ai')
      .in('ref_id', refIds)
      .order('created_at', { ascending: false });
    if (error) throw error;
    
    const map = new Map();
    for (const row of data || []) {
      if (!map.has(row.ref_id)) map.set(row.ref_id, row);
    }
    return Array.from(map.values());
  }

  async function getGenerationFeedback(generationId) {
    const { data, error } = await sb.from('ai_feedback').select('vote').eq('generation_id', generationId);
    if (error) throw error;
    const votes = data || [];
    const up = votes.filter((v) => v.vote === 1).length;
    const down = votes.filter((v) => v.vote === -1).length;
    return { up, down, score: up - down, total: up + down };
  }

  async function getMyFeedback(generationId) {
    const { data: { session } } = await sb.auth.getSession();
    if (!session?.user?.id) return 0;
    const { data, error } = await sb.from('ai_feedback').select('vote').eq('generation_id', generationId).eq('user_id', session.user.id).maybeSingle();
    if (error) throw error;
    return data ? data.vote : 0;
  }

  async function setFeedback(generationId, vote) {
    const { data: { session } } = await sb.auth.getSession();
    if (!session?.user?.id) throw new Error('برای ثبت رأی باید وارد حساب شوید');
    const userId = session.user.id;

    if (vote === 0) {
      const { error } = await sb.from('ai_feedback').delete().eq('generation_id', generationId).eq('user_id', userId);
      if (error) throw error;
      return;
    }

    const { error } = await sb.from('ai_feedback').upsert({ generation_id: generationId, user_id: userId, vote, updated_at: new Date().toISOString() }, { onConflict: 'user_id,generation_id' });
    if (error) throw error;
  }

  async function getModelScores() {
    const { data, error } = await sb.from('model_scores').select('*');
    if (error) throw error;
    const map = new Map();
    for (const row of data || []) map.set(row.model, row);
    return map;
  }

  async function getMizanProgress(contentKey) {
    const { data: { session } } = await sb.auth.getSession();
    if (session?.user?.id) {
      const { data, error } = await sb.from('mizan_progress').select('page_index').eq('user_id', session.user.id).eq('content_key', contentKey).maybeSingle();
      if (error) throw error;
      return data ? data.page_index : null;
    }
    try {
      const v = localStorage.getItem('mizan-page-' + contentKey);
      if (v == null) return null;
      const n = Number(v);
      return Number.isFinite(n) && n >= 0 ? n : null;
    } catch (e) { return null; }
  }

  async function saveMizanProgress(contentKey, pageIndex) {
    const { data: { session } } = await sb.auth.getSession();
    if (session?.user?.id) {
      const { error } = await sb.from('mizan_progress').upsert({ user_id: session.user.id, content_key: contentKey, page_index: pageIndex, updated_at: new Date().toISOString() }, { onConflict: 'user_id,content_key' });
      if (error) throw error;
      return true;
    }
    try { localStorage.setItem('mizan-page-' + contentKey, String(pageIndex)); } catch (e) {}
    return false;
  }

  async function getMizanNotes(contentId) {
    const { data: { session } } = await sb.auth.getSession();
    if (!session?.user?.id) return [];
    const { data, error } = await sb.from('mizan_notes').select('*').eq('content_id', contentId).order('created_at', { ascending: true });
    if (error) throw error;
    return data || [];
  }

  async function addMizanNote({ contentId, anchorBefore, anchorSelected, anchorAfter, noteText }) {
    const { data: { session } } = await sb.auth.getSession();
    if (!session?.user?.id) throw new Error('برای ثبت یادداشت باید وارد حساب شوید');
    const { data, error } = await sb.from('mizan_notes').insert({ content_id: contentId, anchor_before: anchorBefore, anchor_selected: anchorSelected, anchor_after: anchorAfter, note_text: noteText }).select().single();
    if (error) throw error;
    return data;
  }

  async function updateMizanNote(id, noteText) {
    const { data, error } = await sb.from('mizan_notes').update({ note_text: noteText, updated_at: new Date().toISOString() }).eq('id', id).select().single();
    if (error) throw error;
    return data;
  }

  async function deleteMizanNote(id) {
    const { error } = await sb.from('mizan_notes').delete().eq('id', id);
    if (error) throw error;
  }

  async function getMizanTags(contentId) {
    const { data, error } = await sb.from('mizan_tags').select('*').eq('content_id', contentId);
    if (error) throw error;
    return data || [];
  }

  async function replaceMizanTags(contentId, tags, model) {
    const { error: delErr } = await sb.from('mizan_tags').delete().eq('content_id', contentId);
    if (delErr) throw delErr;
    if (!tags.length) return;
    const rows = tags.map((t) => ({ content_id: contentId, ayah: t.ayah, start_excerpt: t.startExcerpt, end_excerpt: t.endExcerpt, model: model || null }));
    const { error } = await sb.from('mizan_tags').insert(rows);
    if (error) throw error;
  }

  async function callMizanTagger({ surahName, ayahs, content, model }) {
    const { data: { session } } = await sb.auth.getSession();
    if (!session?.access_token) {
      const err = new Error('برای تگ‌گذاری باید وارد حساب شوید');
      err.raw = err.message;
      err.status = null;
      throw err;
    }
    let res;
    try {
      res = await fetch(`${CONFIG.SUPABASE_URL}/functions/v1/mizan-tagger`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session.access_token}` },
        body: JSON.stringify({ surah_name: surahName, ayahs, content, model }),
      });
    } catch (e) {
      const err = new Error(String(e && e.message || e));
      err.raw = 'network error — درخواست به سرور نرسید\n\n' + String(e);
      err.status = null;
      throw err;
    }
    const rawText = await res.text();
    let parsed = null;
    try { parsed = JSON.parse(rawText); } catch (e) {}
    if (!res.ok) {
      const err = new Error((parsed && parsed.error) || ('HTTP ' + res.status));
      err.status = res.status;
      err.raw = rawText;
      throw err;
    }
    if (!parsed || !parsed.content) {
      const err = new Error('پاسخ خالی از مدل');
      err.status = res.status;
      err.raw = rawText;
      throw err;
    }
    return { content: parsed.content, model: parsed.model || null, raw: rawText, status: res.status };
  }

  // ---------- ترجمهٔ کلمه‌به‌کلمه ----------
  // An error with two parts: `message` is a short Persian sentence for the
  // person, `detail` is the exact technical reason (status code, server text…).
  function wordError(message, detail, status) {
    const err = new Error(message);
    err.isWordError = true;
    err.detail = detail || '';
    err.status = status || null;
    return err;
  }

  // Only translations the person confirmed are stored. Key: surah + ayah + word position.
  async function getWordTranslations(surah, ayah) {
    const { data, error } = await sb.from('word_translations').select('word_index, word_ar, translation').eq('surah', surah).eq('ayah', ayah);
    if (error) throw error;
    return data || [];
  }

  async function saveWordTranslation({ surah, ayah, wordIndex, word, translation, model }) {
    const { data: { session } } = await sb.auth.getSession();
    if (!session?.user?.id) throw wordError('برای ثبت ترجمه باید وارد حساب شوید');
    const { data, error } = await sb.from('word_translations').upsert({
      surah, ayah, word_index: wordIndex, word_ar: word, translation, model: model || null,
      user_id: session.user.id, updated_at: new Date().toISOString(),
    }, { onConflict: 'surah,ayah,word_index' }).select('word_index, word_ar, translation').single();
    if (error) throw error;
    return data;
  }

  async function deleteWordTranslation(surah, ayah, wordIndex) {
    const { error } = await sb.from('word_translations').delete().eq('surah', surah).eq('ayah', ayah).eq('word_index', wordIndex);
    if (error) throw error;
  }

  // The browser reports every network-level failure as the same "Failed to
  // fetch". This works out which one it really is.
  async function explainNetworkFailure(url, original) {
    const reason = String((original && original.message) || original);
    const detail = `${reason} — POST ${url}`;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return wordError('دستگاه به اینترنت وصل نیست', detail);
    }
    // Does the project answer at all? (no-cors: any HTTP answer counts, only a
    // real network failure rejects.)
    let hostReachable = true;
    try { await fetch(`${CONFIG.SUPABASE_URL}/auth/v1/health`, { mode: 'no-cors' }); } catch (e) { hostReachable = false; }
    if (!hostReachable) {
      return wordError('به سرور Supabase نمی‌رسد؛ اینترنت یا فیلترشکن را بررسی کنید', detail);
    }
    return wordError('تابع «word-translate» روی Supabase پاسخ نمی‌دهد؛ یا ساخته نشده یا هنگام اجرا خطا می‌دهد', detail);
  }

  function summaryForStatus(status) {
    if (status === 401 || status === 403) return 'نشست شما معتبر نیست؛ دوباره وارد شوید';
    if (status === 404) return 'تابع «word-translate» روی Supabase پیدا نشد';
    if (status === 429) return 'تعداد درخواست‌ها زیاد است؛ کمی بعد دوباره تلاش کنید';
    if (status >= 500) return 'سرور خطا برگرداند';
    return 'پاسخ نامعتبر از سرور';
  }

  // Asks the model for a PROPOSAL. Nothing is saved until the person confirms it.
  async function proposeWordTranslation({ surah, ayah, words, index, ayahTranslation, model, signal }) {
    const { data: { session } } = await sb.auth.getSession();
    if (!session?.access_token) throw wordError('برای ترجمه با هوش مصنوعی باید وارد حساب شوید');

    const url = `${CONFIG.SUPABASE_URL}/functions/v1/word-translate`;
    let res;
    let text;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session.access_token}`, 'apikey': CONFIG.SUPABASE_ANON_KEY },
        body: JSON.stringify({ surah, ayah, words, index, ayahTranslation, model }),
        signal,
      });
      text = await res.text();
    } catch (e) {
      if (e && e.name === 'AbortError') throw e;
      throw await explainNetworkFailure(url, e);
    }

    let json = null;
    try { json = JSON.parse(text); } catch (e) {}

    if (!res.ok) {
      // our function answers { error, detail }; Supabase's own gateway answers { message } or { msg }
      const said = json && (json.detail || json.message || json.msg || json.error_description);
      const summary = (json && typeof json.error === 'string' && json.error) || summaryForStatus(res.status);
      throw wordError(summary, `HTTP ${res.status}${said ? ' — ' + said : (!json && text ? ' — ' + text.slice(0, 200) : '')}`, res.status);
    }
    if (!json || typeof json.translation !== 'string') {
      throw wordError('پاسخ نامعتبر از سرور', `HTTP ${res.status} — ${String(text).slice(0, 200) || 'empty body'}`, res.status);
    }
    return { translation: json.translation, model: json.model || null };
  }

  return {
    getWordTranslations, saveWordTranslation, deleteWordTranslation, proposeWordTranslation,
    getLatestTafsir, getTafsirsForAyah, addTafsir, updateTafsir, deleteTafsir,
    getComments, addComment, deleteComment, getAllTags, getTafsirsByTag,
    isMarked, toggleMark, syncAyahLinks, getAllLinks, searchTafsirs,
    getCurrentRound, getSiteMeta, updateBookmark, getProgress, advanceBookmarkIfAhead, endRound,
    getAiReview, saveAiReview, deleteAiReview, callAiReview,
    saveAskAi, getAskAiHistory, deleteAskAi, updateAskAiRaw,
    createGeneration, getLatestGeneration, getLatestGenerations, getGenerationFeedback, getMyFeedback, setFeedback, getModelScores,
    getMizanProgress, saveMizanProgress, getMizanNotes, addMizanNote, updateMizanNote, deleteMizanNote,
    getMizanTags, replaceMizanTags, callMizanTagger,
  };
})();