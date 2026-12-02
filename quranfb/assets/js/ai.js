/**
 * ai.js — context-exact Persian meanings for single Qur'anic words.
 *
 * Design contract (this is the point of the whole app):
 *   A meaning must be the *complete and exact* meaning of that word in that
 *   very ayah — nothing more, nothing less. Fused particles must appear:
 *   «وبِمَعْصِيَتِي» → «و به خاطر معصیت من» (dropping «و» breaks the ayah).
 *
 * Nothing produced here is saved automatically. `translateAyah` returns
 * proposals; the caller pushes them into `pendingQueue` and the user confirms
 * them in the review sheet before anything is written to Supabase.
 */
import { splitAyahWords, getSurah } from './content.js';
import { wordCache, pendingQueue } from './cache.js';
import { chatWithFallback, describeAttempts } from './openrouter.js';
import { sleep } from './utils.js';

/* ------------------------------------------------------------------ */
/* Prompt                                                              */
/* ------------------------------------------------------------------ */

export const SYSTEM_PROMPT = `تو مترجم تخصصی قرآن به فارسی هستی. تنها وظیفه‌ات این است: برای هر واژهٔ عربی که به تو داده می‌شود، «دقیق‌ترین و کامل‌ترین معنای همان واژه در همان جایگاه از همان آیه» را به فارسی بده؛ طوری که اگر آن معنا در ترجمهٔ آیه گذاشته شود، هیچ بخشی از معنا کم یا زیاد نشود.

قواعد قطعی:
۱) معنا فقط مخصوص همین آیه است. معنای لغت‌نامه‌ای عام، معانی دیگر، یا معنایی که در این آیه مصداق ندارد ممنوع است.
۲) حروف و پیشوندهای چسبیده به واژه (و، ف، ب، ل، ک، ال، س، یا) باید جداگانه و صریح در معنا بیایند. نمونهٔ حتمی: «وبِمَعْصِيَتِي» ← «و به خاطر معصیت من». اگر «و» یا هر پیشوند دیگری را حذف کنی، ترجمهٔ آیه خراب می‌شود.
۳) اگر واژه حرف است، فقط معادل دقیق همان حرف را بده: بِ ← «به»، مِن ← «از»، عَلَی ← «بر»، إِنَّ ← «بی‌گمان»، لَا ← «نه»، لَنْ ← «هرگز»، مَا ← بر اساس جایگاه («آنچه» یا «نیست»).
۴) اگر واژه فعل است، همان زمان و همان صیغه را در فارسی بیاور و ضمیر فاعل یا مفعولِ نهفته در واژه را آشکار کن.
۵) معرفه و نکره، مفرد و جمع را نشان بده: «عَذَابًا» ← «عذابی»، «ٱلْعَذَابُ» ← «عذاب»، «ٱلْكِتَٰبُ» ← «آن کتاب».
۶) اگر واژه اسم عَلَم است، همان نام آشنای فارسی را بیاور: «مُوسَىٰ» ← «موسی»، «إِبْرَٰهِيمَ» ← «ابراهیم».
۷) هیچ توضیح، تفسیر، پرانتز، گیومه، شماره یا چند معنای جایگزین نده. فقط یک عبارت فارسی کوتاه (یک تا شش واژه).
۸) از «یعنی»، «به معنی»، «ترجمه»، «/» و «،» استفاده نکن.
۹) معنای واژه‌های دیگر آیه را تکرار نکن؛ فقط معنای همین شماره را بده.
۱۰) خروجی تو فقط و فقط یک شیء JSON است، بدون هیچ متن اضافه:
{"words":[{"i":0,"m":"معنای فارسی"}]}`;

function faDigitsForPrompt(items) {
  return items.join('، ');
}

export function buildMessages({ surahName, surahNumber, ayahNumber, ar, fa, words, saved, targets }) {
  const wordLines = words.map((word) => `${word.i}: ${word.core}`).join('\n');
  const savedLines = Array.from(saved.entries())
    .filter(([index]) => !targets.includes(index))
    .sort((a, b) => a[0] - b[0])
    .map(([index, rec]) => `${index}: «${rec.meaning}»`)
    .join('\n');

  const user = [
    `سورهٔ «${surahName}» (شمارهٔ ${surahNumber}) — آیهٔ ${ayahNumber}`,
    '',
    `متن کامل عربی آیه: ${ar}`,
    `ترجمهٔ فارسی مرجع همین آیه: ${fa || '—'}`,
    '',
    'واژه‌های آیه (شماره: واژه):',
    wordLines,
    savedLines ? '\nمعناهای تأییدشدهٔ قبلی همین آیه (برای هماهنگی سبک؛ تکرار نکن):\n' + savedLines : '',
    '',
    `فقط برای این شماره‌ها معنا بده: ${faDigitsForPrompt(targets)}`,
    'خروجی فقط JSON با کلید words.',
  ].filter(Boolean).join('\n');

  return [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: user },
  ];
}

function buildRepairMessages(base, invalid) {
  const problems = invalid.map((item) => `- شمارهٔ ${item.i} («${item.raw}») → ${item.reason}`).join('\n');
  return [
    ...base,
    {
      role: 'user',
      content: [
        'برخی از معناها قواعد را نقض کردند. فقط برای همان شماره‌ها معنای اصلاح‌شده بده.',
        problems,
        'یادآوری: یک عبارت فارسی کوتاه، بدون توضیح، بدون پرانتز، بدون «،» و «/»، با آوردن پیشوندهای چسبیده مثل «و».',
        'خروجی فقط JSON: {"words":[{"i":0,"m":"..."}]}',
      ].join('\n'),
    },
  ];
}

/* ------------------------------------------------------------------ */
/* Validation                                                          */
/* ------------------------------------------------------------------ */

const FORBIDDEN_PHRASES = /(یعنی|یعنى|به\s*معنی|به\s*معنای|بهمعنی|معنایش|ترجمه|تفسیر)/;
const FORBIDDEN_CHARS = /[()[\]{}«»"'“”„‹›]/;
const ALTERNATIVES = /[،,؛;\/|]/;
const DIGITS = /[0-9\u0660-\u0669\u06F0-\u06F9]/;
const EDGE_PUNCT = /^[\s.,:;!?؟ـ\-–—"'«»]+|[\s.,:;!?؟ـ\-–—"'«»]+$/g;
const HAS_LETTER = /[A-Za-z\u0600-\u06FF]/;

export function normalisePersian(text) {
  return String(text || '')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\u0640/g, '')
    .replace(/\s+/g, ' ')
    .replace(EDGE_PUNCT, '')
    .trim();
}

/**
 * @returns {{ok: true, value: string} | {ok: false, reason: string}}
 */
export function validateMeaning(raw, { source = '' } = {}) {
  const value = normalisePersian(raw);
  if (!value) return { ok: false, reason: 'معنا خالی است' };
  if (!HAS_LETTER.test(value)) return { ok: false, reason: 'متن فارسی معتبر نیست' };
  if (value.length > 70) return { ok: false, reason: 'بیش از ۷۰ نویسه است (توضیح اضافه دارد)' };

  const wordCount = value.split(' ').filter(Boolean).length;
  if (wordCount > 10) return { ok: false, reason: 'بیش از ۱۰ واژه است و توضیحی شده' };

  if (FORBIDDEN_PHRASES.test(value)) return { ok: false, reason: 'شامل عبارت توضیحی («یعنی»/«ترجمه»/…) است' };
  if (FORBIDDEN_CHARS.test(value)) return { ok: false, reason: 'پرانتز یا گیومه دارد' };
  if (ALTERNATIVES.test(value)) return { ok: false, reason: 'چند معنای جایگزین یا جداکننده دارد' };
  if (DIGITS.test(value)) return { ok: false, reason: 'شماره یا رقم دارد' };

  if (source && normalisePersian(source) === value) {
    return { ok: false, reason: 'واژه ترجمه نشده و همان متن عربی است' };
  }
  return { ok: true, value };
}

/* ------------------------------------------------------------------ */
/* Parsing                                                             */
/* ------------------------------------------------------------------ */

export function parseProposalJSON(text) {
  if (!text || typeof text !== 'string') return { ok: false, error: 'پاسخ خالی بود.' };
  let raw = text.trim();

  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) raw = fenced[1].trim();

  let data = null;
  try {
    data = JSON.parse(raw);
  } catch {
    const start = raw.indexOf('{');
    const end = raw.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try { data = JSON.parse(raw.slice(start, end + 1)); } catch { data = null; }
    }
  }
  if (!data) return { ok: false, error: 'پاسخ JSON معتبر نبود.' };

  const items = [];
  const push = (index, meaning) => {
    const i = Number(index);
    if (!Number.isInteger(i) || i < 0) return;
    if (meaning === undefined || meaning === null) return;
    items.push({ i, m: String(meaning) });
  };

  if (Array.isArray(data)) {
    for (const entry of data) {
      if (Array.isArray(entry) && entry.length >= 2) push(entry[0], entry[1]);
      else if (entry && typeof entry === 'object') push(entry.i ?? entry.index ?? entry.word, entry.m ?? entry.meaning ?? entry.fa);
    }
  } else if (Array.isArray(data.words)) {
    for (const entry of data.words) {
      if (Array.isArray(entry) && entry.length >= 2) push(entry[0], entry[1]);
      else if (entry && typeof entry === 'object') push(entry.i ?? entry.index ?? entry.word, entry.m ?? entry.meaning ?? entry.fa);
    }
  } else if (data.words && typeof data.words === 'object') {
    for (const [index, meaning] of Object.entries(data.words)) push(index, meaning);
  } else if (typeof data === 'object') {
    for (const [index, meaning] of Object.entries(data)) {
      if (/^\d+$/.test(index)) push(index, meaning);
    }
  }

  if (!items.length) return { ok: false, error: 'در پاسخ هیچ معنایی پیدا نشد.' };
  return { ok: true, items };
}

/* ------------------------------------------------------------------ */
/* Translation                                                         */
/* ------------------------------------------------------------------ */

/**
 * Translate one ayah's words (or a single word when `only` is given).
 * Returns proposals only — never writes to Supabase.
 */
export async function translateAyah({
  surahNo,
  surahName,
  ayah,
  only = null,
  force = false,
  signal,
  onModel,
}) {
  const words = splitAyahWords(ayah.ar);
  const saved = wordCache.forAyah(surahNo, ayah.a);

  let targets;
  if (only !== null && only !== undefined) {
    targets = [].concat(only).map(Number).filter((i) => words[i]);
  } else {
    targets = words.filter((word) => force || !saved.has(word.i)).map((word) => word.i);
  }
  if (!targets.length) {
    return { ok: true, items: [], skipped: true, message: 'همهٔ واژه‌های این آیه از قبل معنا دارند.' };
  }

  const baseMessages = buildMessages({
    surahName,
    surahNumber: surahNo,
    ayahNumber: ayah.a,
    ar: ayah.ar,
    fa: ayah.fa,
    words,
    saved,
    targets,
  });

  const accepted = new Map();
  let servedBy = '';
  const allAttempts = [];
  let invalid = [];
  let failure = null;

  for (let pass = 0; pass < 2; pass++) {
    const messages = pass === 0 ? baseMessages : buildRepairMessages(baseMessages, invalid);
    const wanted = pass === 0 ? targets : invalid.map((item) => item.i);
    const result = await chatWithFallback({ messages, json: true, signal, onAttempt: onModel });
    allAttempts.push(...(result.attempts || []));

    if (!result.ok) {
      failure = result;
      break;
    }
    servedBy = result.servedBy || servedBy;

    const parsed = parseProposalJSON(result.text);
    if (!parsed.ok) {
      invalid = wanted.map((i) => ({ i, raw: '', reason: parsed.error }));
      continue;
    }

    const roundInvalid = [];
    for (const item of parsed.items) {
      if (!wanted.includes(item.i) || accepted.has(item.i)) continue;
      const word = words[item.i];
      const check = validateMeaning(item.m, { source: word?.core || '' });
      if (check.ok) accepted.set(item.i, check.value);
      else roundInvalid.push({ i: item.i, raw: item.m, reason: check.reason });
    }

    const missing = wanted.filter((i) => !accepted.has(i));
    for (const i of missing) {
      if (!roundInvalid.some((item) => item.i === i)) {
        roundInvalid.push({ i, raw: '', reason: 'معنایی برای این شماره داده نشد' });
      }
    }
    invalid = roundInvalid;
    if (!invalid.length) break;
    if (signal?.aborted) break;
  }

  const items = Array.from(accepted.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([index, meaning]) => ({
      word: index,
      ar: words[index]?.core || '',
      meaning,
      model: servedBy,
    }));

  if (!items.length && failure) {
    return {
      ok: false,
      items: [],
      invalid,
      attempts: allAttempts,
      error: failure.error || 'ترجمه ناموفق بود.',
      code: failure.code,
      detail: describeAttempts(allAttempts),
    };
  }

  return {
    ok: items.length > 0,
    items,
    invalid,
    servedBy,
    attempts: allAttempts,
    error: items.length ? null : 'هیچ معنای معتبری دریافت نشد.',
  };
}

/**
 * Translate a whole surah, one ayah at a time (context stays local and the
 * output stays consistent). Results land in the pending queue only.
 */
export async function translateSurah({ surahNo, surahName, signal, onProgress }) {
  const data = await getSurah(surahNo);
  const total = data.ayahs.length;
  let done = 0;
  let queued = 0;
  let failed = 0;
  const errors = [];

  for (const ayah of data.ayahs) {
    if (signal?.aborted) break;
    onProgress?.({ done, total, ayah: ayah.a, queued, failed });

    let result;
    try {
      result = await translateAyah({ surahNo, surahName, ayah, signal });
    } catch (err) {
      result = { ok: false, error: err?.message || 'خطای نامشخص' };
    }

    if (result.ok && result.items.length) {
      queued += pendingQueue.addMany(
        result.items.map((item) => ({
          surah: surahNo,
          ayah: ayah.a,
          word: item.word,
          ar: item.ar,
          meaning: item.meaning,
          model: item.servedBy || '',
          fa: ayah.fa,
        })),
      );
    } else if (result.error && !result.skipped) {
      failed += 1;
      errors.push(`آیهٔ ${ayah.a}: ${result.error}`);
    }

    done += 1;
    onProgress?.({ done, total, ayah: ayah.a, queued, failed });
    if (signal?.aborted) break;
    await sleep(600);
  }

  return {
    ok: true,
    done,
    total,
    queued,
    failed,
    errors,
    aborted: Boolean(signal?.aborted),
  };
}
