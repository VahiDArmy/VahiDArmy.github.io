/* =========================================================================
   verse.js — orchestration for rendering one verse, and day-to-day swaps.
   ========================================================================= */

import { LIMITS, TIMING } from './config.js';
import { createWordLayer } from './words.js';
import { toArabicDigits, wait, prefersReducedMotion } from './utils.js';
import { clear, create, on } from './dom.js';

export function createVerseView({ verseEl, arabicEl, refEl }, { onWordSelect, onWordDeselect }) {
  if (!verseEl || !arabicEl) {
    return { render() {}, setState() {}, getWords() { return null; } };
  }

  const wordLayer = createWordLayer(arabicEl, {
    onSelect: onWordSelect,
    onDeselect: onWordDeselect,
  });

  let currentVerse = null;

  function densityFor(wordCount) {
    if (wordCount >= LIMITS.DENSITY_DENSE) return 'dense';
    if (wordCount <= LIMITS.DENSITY_SPARSE) return 'sparse';
    return 'normal';
  }

  function renderRef(verse) {
    if (!refEl) return;
    clear(refEl);

    if (!verse) return;

    const name = verse.surahName;
    const ayah = verse.ayah;

    if (name) {
      refEl.appendChild(create('span', { class: 'ref-name', text: name }));
    }

    if (name && ayah != null) {
      refEl.appendChild(create('span', { class: 'ref-sep' }));
    }

    if (ayah != null) {
      const ayahText = verse.surah != null
        ? `${toArabicDigits(verse.surah)}:${toArabicDigits(ayah)}`
        : String(toArabicDigits(ayah));
      refEl.appendChild(create('span', { class: 'ref-ayah', text: ayahText }));
    }
  }

  function render(verse, { animate = true } = {}) {
    currentVerse = verse;

    if (!verse) {
      clear(arabicEl);
      if (refEl) clear(refEl);
      verseEl.dataset.state = 'empty';
      return;
    }

    verseEl.dataset.state = 'idle';
    arabicEl.dataset.density = densityFor(verse.words ? verse.words.length : 0);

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

  function handleResize() {
    // Re-apply density on layout change.
    if (!currentVerse) return;
    const count = currentVerse.words ? currentVerse.words.length : 0;
    arabicEl.dataset.density = densityFor(count);
  }

  on(window, 'resize', handleResize, { passive: true });

  return {
    render,
    swap,
    setState,
    getWords: () => wordLayer,
    getCurrent: () => currentVerse,
  };
}
