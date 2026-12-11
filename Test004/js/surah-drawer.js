/* =========================================================================
   surah-drawer.js — slide-in list of all 114 surahs.
   ========================================================================= */

import { toArabicDigits } from './utils.js';

export function createSurahDrawer({ drawerEl, listEl, closeBtn, backdropEl }, { onSelect }) {
  if (!drawerEl) return { open() {}, close() {}, setCurrent() {} };

  let index = [];
  let currentSurah = 1;

  function render() {
    listEl.innerHTML = '';
    for (const s of index) {
      const li = document.createElement('li');
      li.className = 'drawer__item';
      li.dataset.surah = String(s.number);
      li.setAttribute('role', 'button');
      li.setAttribute('tabindex', '0');
      li.setAttribute('aria-current', s.number === currentSurah ? 'true' : 'false');
      li.innerHTML = `
        <span class="drawer__num">${toArabicDigits(s.number)}</span>
        <span class="drawer__name-ar">${s.name_ar || ''}</span>
        <span class="drawer__name-fa">${s.name_fa || ''}</span>
      `;
      li.addEventListener('click', () => {
        close();
        onSelect?.(s.number);
      });
      li.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          close();
          onSelect?.(s.number);
        }
      });
      listEl.appendChild(li);
    }
  }

  function open() {
    drawerEl.hidden = false;
    requestAnimationFrame(() => drawerEl.dataset.open = 'true');
  }

  function close() {
    drawerEl.dataset.open = 'false';
    setTimeout(() => { drawerEl.hidden = true; }, 340);
  }

  function setIndex(list) { index = Array.isArray(list) ? list : []; render(); }
  function setCurrent(n) {
    currentSurah = Number(n) || 1;
    for (const li of listEl.children) {
      li.setAttribute('aria-current', Number(li.dataset.surah) === currentSurah ? 'true' : 'false');
    }
    // Scroll to current
    const active = listEl.querySelector(`[data-surah="${currentSurah}"]`);
    if (active) active.scrollIntoView({ block: 'center', behavior: 'auto' });
  }

  closeBtn?.addEventListener('click', close);
  backdropEl?.addEventListener('click', close);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && drawerEl.dataset.open === 'true') close();
  });

  return { open, close, setIndex, setCurrent };
}
