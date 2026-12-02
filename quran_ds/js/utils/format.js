
```js
const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
const AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function toFa(n) {
  if (n == null) return '';
  return String(n).replace(/[0-9]/g, (d) => FA_DIGITS[+d]);
}

export function toAr(n) {
  if (n == null) return '';
  return String(n).replace(/[0-9]/g, (d) => AR_DIGITS[+d]);
}

export function toEn(s) {
  if (s == null) return '';
  return String(s).replace(/[۰-۹٠-٩]/g, (c) => {
    const i = FA_DIGITS.indexOf(c);
    if (i >= 0) return String(i);
    const j = AR_DIGITS.indexOf(c);
    if (j >= 0) return String(j);
    return c;
  });
}

export function formatAyahRef(surah, ayah) {
  return `${toFa(surah)}:${toFa(ayah)}`;
}

export function formatRef(surah, ayah, wordIndex) {
  return wordIndex == null
    ? formatAyahRef(surah, ayah)
    : `${formatAyahRef(surah, ayah)} · ${toFa(wordIndex + 1)}`;
}

export function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = Date.now();
  const diff = (now - d.getTime()) / 1000;
  if (diff < 60) return 'همین حالا';
  if (diff < 3600) return `${toFa(Math.floor(diff / 60))} دقیقه پیش`;
  if (diff < 86400) return `${toFa(Math.floor(diff / 3600))} ساعت پیش`;
  if (diff < 604800) return `${toFa(Math.floor(diff / 86400))} روز پیش`;
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(d);
  } catch {
    return d.toLocaleDateString('fa');
  }
}

export function formatDateTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return d.toLocaleString('fa');
  }
}

export function formatLatency(ms) {
  if (ms == null) return '';
  if (ms < 1000) return `${toFa(Math.round(ms))} ms`;
  return `${toFa((ms / 1000).toFixed(1))} s`;
}

export function formatNumber(n) {
  return toFa(Number(n).toLocaleString('en-US'));
}

export function pluralFa(n, one, few, many) {
  const c = Number(n);
  if (c === 1) return one;
  if (c >= 2 && c <= 10) return few;
  return many;
}
