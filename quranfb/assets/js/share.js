/**
 * share.js — copy / share a single ayah (with its confirmed word meanings).
 */
import { CONFIG } from './config.js';
import { copyText, toast, faNum } from './utils.js';
import { wordCache } from './cache.js';
import { splitAyahWords } from './content.js';

export function ayahLink(surahNo, ayahNo) {
  const { origin, pathname } = window.location;
  return `${origin}${pathname}#/s/${surahNo}/a/${ayahNo}`;
}

export function composeAyahText({ surahName, surahNo, ayah, includeWords = true }) {
  const lines = [ayah.ar];
  if (ayah.fa) lines.push(`ترجمه (${CONFIG.translationName}): ${ayah.fa}`);

  if (includeWords) {
    const saved = wordCache.forAyah(surahNo, ayah.a);
    if (saved.size) {
      const words = splitAyahWords(ayah.ar);
      const parts = [];
      for (const word of words) {
        const record = saved.get(word.i);
        if (record) parts.push(`${word.core} ← ${record.meaning}`);
      }
      if (parts.length) lines.push(`واژه‌ها: ${parts.join(' • ')}`);
    }
  }

  lines.push(`— سورهٔ ${surahName}، آیهٔ ${faNum(ayah.a)}`);
  lines.push(ayahLink(surahNo, ayah.a));
  return lines.join('\n\n');
}

export async function copyAyah(opts) {
  const ok = await copyText(composeAyahText(opts));
  toast(ok ? 'آیه با ترجمه و واژه‌ها کپی شد.' : 'کپی انجام نشد؛ مرورگر اجازه نداد.', {
    type: ok ? 'success' : 'error',
  });
  return ok;
}

export async function shareAyah(opts) {
  const text = composeAyahText(opts);
  if (navigator.share) {
    try {
      await navigator.share({ title: `سورهٔ ${opts.surahName} — آیهٔ ${opts.ayah.a}`, text });
      return true;
    } catch (err) {
      if (err?.name === 'AbortError') return false;
    }
  }
  return copyAyah(opts);
}

export async function copyLink(surahNo, ayahNo) {
  const ok = await copyText(ayahLink(surahNo, ayahNo));
  toast(ok ? 'نشانی آیه کپی شد.' : 'کپی نشد.', { type: ok ? 'success' : 'error' });
  return ok;
}
