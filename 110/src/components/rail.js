import { toArabicDigits } from '../utils/digits.js';

export function initRail(verseNodes) {
  const rail = document.getElementById('rail');
  const verses = Array.from(verseNodes);

  rail.innerHTML = '';
  verses.forEach((_, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('aria-label', 'فراز ' + toArabicDigits(i + 1));
    btn.title = 'فراز ' + toArabicDigits(i + 1);
    btn.dataset.target = i;
    rail.appendChild(btn);
  });

  const onClick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const t = verses[+b.dataset.target];
    if (t) t.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  rail.addEventListener('click', onClick);

  return () => {
    rail.removeEventListener('click', onClick);
    rail.innerHTML = '';
  };
}
