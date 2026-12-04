/* =========================================================================
   cards.js — shared surah card + manifest normalisation
   ========================================================================= */

import { esc, icon, toFa } from './ui.js';

export function normaliseEntry(raw) {
  if (!raw) return null;
  const n = Number(raw.n ?? raw.number);
  if (!Number.isInteger(n)) return null;
  return {
    n,
    fa: String(raw.fa ?? raw.name_fa ?? ''),
    ar: String(raw.ar ?? raw.name_ar ?? ''),
    en: String(raw.en ?? raw.name_en ?? ''),
    rev: String(raw.rev ?? raw.revelation ?? ''),
    ayahs: Number(raw.ayahs ?? raw.ayah_count ?? 0)
  };
}

export function surahCard(entry, extraClass = '') {
  return `<a class="surah-card ${extraClass}" href="?page=read&s=${entry.n}" data-nav>
    <div class="surah-card__top">
      <span class="medallion"><span>${toFa(entry.n)}</span></span>
      <div class="surah-card__names">
        <div class="surah-card__fa">${esc(entry.fa || 'سوره')}</div>
        <div class="surah-card__en">${esc(entry.en)}</div>
      </div>
    </div>
    <div class="surah-card__ar">${esc(entry.ar)}</div>
    <div class="surah-card__meta">
      <span>${icon('book')} ${toFa(entry.ayahs)} آیه</span>
      <span class="dot"></span>
      <span>${esc(entry.rev)}</span>
    </div>
  </a>`;
}

export function featuredCard(entry) {
  return `<a class="featured__item" href="?page=read&s=${entry.n}" data-nav>
    <div class="featured__name">${esc(entry.fa)}</div>
    <div class="featured__meta">${toFa(entry.n)} · ${toFa(entry.ayahs)} آیه · ${esc(entry.rev)}</div>
    <div class="featured__ar">${esc(entry.ar)}</div>
  </a>`;
}
