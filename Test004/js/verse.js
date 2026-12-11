/* =========================================================================
   verse.js — orchestration for rendering one section ("verse") at a time,
   and day-to-day swaps. Font size is now uniform regardless of length;
   long sections simply flow vertically within the scrollable stage.
   Adds `markVoid` option — passed through to createWordLayer.
   ========================================================================= */

import { LIMITS, TIMING } from './config.js';
import { createWordLayer } from './words.js';
import { toArabicDigits, wait, prefersReducedMotion } from './utils.js';
import { clear, create, on } from './dom.js';

export function createVerseView(
  { verseEl, arabicEl, refEl },
  { onWordSelect, onWordDeselect, markVoid = true }
) {
  if (!verseEl || !arabicEl) {
    return { render() {}, setState() {}, getWords() { return null; } };
  }

  const wordLayer = createWordLayer(arabicEl, {
    onSelect: onWordSelect,
    onDeselect: onWordDeselect,
    markVoid,
  });

  let currentVerse = null;

  function renderRef(verse) {
    if (!refEl) return;
    clear(refEl);

    let hasRef = false;

    if (verse) {
      const name = verse.surahName;
      const ayah = verse.ayah;

      if (name) {
        refEl.appendChild(create('span', { class: 'ref-name', text: name }));
        hasRef = true;
      }

      if (name && ayah != null) {
        refEl.appendChild(create('span', { class: 'ref-sep' }));
      }

      if (ayah != null) {
        const ayahText =
          verse.surah != null
            ? `${toArabicDigits(verse.surah)}:${toArabicDigits(ayah)}`
            : String(toArabicDigits(ayah));
        refEl.appendChild(create('span', { class: 'ref-ayah', text: ayahText }));
        hasRef = true;
      }
    }

    verseEl.dataset.hasRef = hasRef ? 'true' : 'false';
  }

  function render(verse, { animate = true } = {}) {
    currentVerse = verse;

    if (!verse) {
      clear(arabicEl);
      if (refEl) clear(refEl);
      verseEl.dataset.state = 'empty';
      verseEl.dataset.hasRef = 'false';
      return;
    }

    verseEl.dataset.state = 'idle';

    // We no longer set a 'density' attribute, ensuring the font size
    // remains consistently large and natural.

    wordLayer.build(verse);
    renderRef(verse);

    if (animate && !prefersReducedMotion()) {
      arabicEl.dataset.state = 'in';
      window.setTimeout(() => {
        if (arabicEl) arabicEl.dataset.state = '';
      }, 1000);
    }
  }

  async function swap(verse, { animate = true } = {}) {
    if (!animate || prefersReducedMotion()) {
      render(verse, { animate: false });
      return;
    }

    wordLayer.deactivate({ emit: false });
    verseEl.dataset.state = 'leaving';
    await wait(TIMING.DAY_SWEEP * 0.55);

    render(verse, { animate: false });
    verseEl.dataset.state = 'entering';

    await wait(30);
    verseEl.dataset.state = 'idle';
  }

  function setState(state) {
    verseEl.dataset.state = state;
  }

  on(window, 'resize', () => {
    // No font-size recalculation needed on resize anymore.
  }, { passive: true });

  return {
    render,
    swap,
    setState,
    getWords: () => wordLayer,
    getCurrent: () => currentVerse,
  };
}
