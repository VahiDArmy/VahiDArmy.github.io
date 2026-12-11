/* =========================================================================
   words.js — token construction, selection, glow, glitch, keyboard traversal.
   Adds physical space characters between words so native copy works perfectly.
   Adds per-word scroll reveal: words below the fold stay hidden until they
   scroll into view, then run the same wordRise ("charge in") animation
   individually. Words already in view keep the original data-state="in"
   stagger, so short verses look exactly as before.
   ========================================================================= */

import { TIMING } from './config.js';
import { create, clear, on } from './dom.js';
import { prefersReducedMotion } from './utils.js';

export function createWordLayer(container, { onSelect, onDeselect }) {
  let tokens = [];
  let activeIndex = -1;
  let glitchTimer = 0;
  let revealObserver = null;

  function teardownReveal() {
    if (revealObserver) {
      revealObserver.disconnect();
      revealObserver = null;
    }
  }

  function setupScrollReveal() {
    teardownReveal();
    if (!container || prefersReducedMotion()) return;

    const viewportHeight = window.innerHeight;
    const belowFold = [];

    for (const token of tokens) {
      const rect = token.el.getBoundingClientRect();
      if (rect.top > viewportHeight + 24) {
        token.el.classList.add('word--scroll');
        belowFold.push(token.el);
      }
    }

    if (!belowFold.length) return;

    revealObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            revealObserver.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.08 }
    );

    for (const el of belowFold) revealObserver.observe(el);
  }

  function build(verse) {
    if (!container) return;
    teardownReveal();
    clear(container);
    tokens = [];
    activeIndex = -1;

    const words = verse && verse.words ? verse.words : [];

    words.forEach((word, i) => {
      const span = create('span', {
        class: 'word',
        tabindex: '0',
        role: 'button',
        'data-index': String(i),
        'aria-label': word.tr || word.ar || '',
      });

      const glyph = create('span', { class: 'word__glyph', text: word.ar });
      const sliceA = create('span', {
        class: 'word__slice word__slice--a',
        'aria-hidden': 'true',
        text: word.ar,
      });
      const sliceB = create('span', {
        class: 'word__slice word__slice--b',
        'aria-hidden': 'true',
        text: word.ar,
      });

      span.appendChild(sliceA);
      span.appendChild(sliceB);
      span.appendChild(glyph);

      if (!word.tr && !word.tl) span.dataset.void = 'true';

      container.appendChild(span);

      if (i < words.length - 1) {
        container.appendChild(document.createTextNode(' '));
      }

      tokens.push({ el: span, data: word, index: i });
    });

    // Mark below-the-fold words BEFORE the data-state="in" trigger fires,
    // so the CSS selector `.verse__arabic[data-state="in"] .word:not(.word--scroll)`
    // excludes them from the initial stagger.
    setupScrollReveal();

    container.dataset.state = 'in';
    window.setTimeout(() => {
      if (container) container.dataset.state = '';
    }, 900);
  }

  function activate(index, { emit = true } = {}) {
    if (index < 0 || index >= tokens.length) return;
    const token = tokens[index];
    if (!token) return;

    if (activeIndex >= 0 && tokens[activeIndex]) {
      tokens[activeIndex].el.classList.remove('is-active', 'is-glitching');
    }

    activeIndex = index;
    token.el.classList.add('is-active');

    if (!prefersReducedMotion()) {
      token.el.classList.add('is-glitching');
      clearTimeout(glitchTimer);
      glitchTimer = window.setTimeout(() => {
        if (token.el) token.el.classList.remove('is-glitching');
      }, TIMING.GLITCH_MS);
    }

    if (emit && typeof onSelect === 'function') {
      onSelect(token.data, token.el, index);
    }
  }

  function deactivate({ emit = true } = {}) {
    if (activeIndex >= 0 && tokens[activeIndex]) {
      tokens[activeIndex].el.classList.remove('is-active', 'is-glitching');
    }
    activeIndex = -1;
    if (emit && typeof onDeselect === 'function') onDeselect();
  }

  function handleClick(evt) {
    const target = evt.target.closest('.word');
    if (!target || !container.contains(target)) return;
    const idx = Number(target.dataset.index);
    if (Number.isNaN(idx)) return;

    if (idx === activeIndex) {
      deactivate();
      return;
    }

    activate(idx);
  }

  function handleKeydown(evt) {
    const target = evt.target.closest('.word');
    if (!target) return;
    const idx = Number(target.dataset.index);
    if (Number.isNaN(idx)) return;

    switch (evt.key) {
      case 'Enter':
      case ' ': {
        evt.preventDefault();
        if (idx === activeIndex) deactivate();
        else activate(idx);
        break;
      }
      case 'ArrowRight': {
        evt.preventDefault();
        moveFocus(idx, document.documentElement.dir === 'rtl' ? -1 : 1);
        break;
      }
      case 'ArrowLeft': {
        evt.preventDefault();
        moveFocus(idx, document.documentElement.dir === 'rtl' ? 1 : -1);
        break;
      }
      case 'Home': {
        evt.preventDefault();
        activate(0);
        focusToken(0);
        break;
      }
      case 'End': {
        evt.preventDefault();
        activate(tokens.length - 1);
        focusToken(tokens.length - 1);
        break;
      }
      case 'Escape': {
        evt.preventDefault();
        deactivate();
        target.blur();
        break;
      }
      default:
        break;
    }
  }

  function moveFocus(from, delta) {
    const next = from + delta;
    if (next < 0 || next >= tokens.length) return;
    activate(next);
    focusToken(next);
  }

  function focusToken(index) {
    const token = tokens[index];
    if (token && token.el) token.el.focus({ preventScroll: true });
  }

  function handleOutside(evt) {
    if (activeIndex < 0) return;
    if (container && container.contains(evt.target)) return;
    if (evt.target.closest && evt.target.closest('.popup')) return;
    deactivate();
  }

  function bind() {
    if (!container) return;
    on(container, 'click', handleClick);
    on(container, 'keydown', handleKeydown);
    on(document, 'pointerdown', handleOutside, { passive: true });
  }

  function unbind() {
    if (!container) return;
    container.removeEventListener('click', handleClick);
    container.removeEventListener('keydown', handleKeydown);
    document.removeEventListener('pointerdown', handleOutside);
  }

  function getActiveRect() {
    if (activeIndex < 0) return null;
    const token = tokens[activeIndex];
    return token ? token.el.getBoundingClientRect() : null;
  }

  function getActiveEl() {
    if (activeIndex < 0) return null;
    const token = tokens[activeIndex];
    return token ? token.el : null;
  }

  bind();

  return {
    build,
    activate,
    deactivate,
    bind,
    unbind,
    getActiveRect,
    getActiveEl,
    getActiveIndex: () => activeIndex,
    getTokens: () => tokens.slice(),
  };
}
