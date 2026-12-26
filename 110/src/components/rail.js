import { toArabicDigits } from '../utils/digits.js';

export function initRail(verseNodes, opts = {}) {
  const prefix = opts.prefix || 'فراز';
  const rail = document.getElementById('rail');
  const verses = Array.from(verseNodes);

  rail.innerHTML = '';
  const frag = document.createDocumentFragment();
  verses.forEach((_, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('aria-label', `${prefix} ${toArabicDigits(i + 1)}`);
    btn.title = `${prefix} ${toArabicDigits(i + 1)}`;
    btn.dataset.target = i;
    frag.appendChild(btn);
  });
  rail.appendChild(frag);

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
    rail.classList.remove('on');
  };
}
