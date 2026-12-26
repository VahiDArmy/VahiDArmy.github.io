import { toArabicDigits } from '../utils/digits.js';

const DIVIDER_SVG = `
<svg width="240" height="20" viewBox="0 0 240 20" fill="none" aria-hidden="true">
  <line x1="0" y1="10" x2="94" y2="10" stroke="#f2cf96" stroke-opacity=".3"/>
  <line x1="146" y1="10" x2="240" y2="10" stroke="#f2cf96" stroke-opacity=".3"/>
  <path d="M120 2 L123.2 7 L128 10 L123.2 13 L120 18 L116.8 13 L112 10 L116.8 7 Z" fill="#f2cf96" fill-opacity=".85"/>
  <circle cx="102" cy="10" r="1.6" fill="#f2cf96" fill-opacity=".5"/>
  <circle cx="138" cy="10" r="1.6" fill="#f2cf96" fill-opacity=".5"/>
  <circle cx="110" cy="10" r="1" fill="#7fe3ff" fill-opacity=".6"/>
  <circle cx="130" cy="10" r="1" fill="#7fe3ff" fill-opacity=".6"/>
</svg>`;

export function buildVerseCard(words, si) {
  const art = document.createElement('article');
  art.className = 'verse';
  art.id = 'v' + (si + 1);
  art.dataset.index = si;

  const head = document.createElement('div');
  head.className = 'verse-head';
  head.innerHTML = `<span class="medallion">${toArabicDigits(si + 1)}</span>`;

  const ar = document.createElement('p');
  ar.className = 'arabic';
  ar.setAttribute('dir', 'rtl');
  ar.setAttribute('lang', 'ar');
  words.forEach((pair, wi) => {
    const s = document.createElement('span');
    s.className = 'w';
    s.style.setProperty('--i', wi);
    s.dataset.fa = pair[1];
    s.dataset.i = wi;
    s.textContent = pair[0] + (wi < words.length - 1 ? ' ' : '');
    ar.appendChild(s);
  });

  const divider = document.createElement('div');
  divider.className = 'divider';
  divider.innerHTML = DIVIDER_SVG;

  const fa = document.createElement('p');
  fa.className = 'persian';
  fa.setAttribute('dir', 'rtl');
  fa.setAttribute('lang', 'fa');
  words.forEach((pair, wi) => {
    const sp = document.createElement('span');
    sp.className = 'pw';
    sp.dataset.i = wi;
    sp.textContent = pair[1];
    fa.appendChild(sp);
    if (wi < words.length - 1) fa.appendChild(document.createTextNode(' '));
  });

  art.append(head, ar, divider, fa);
  return art;
}
