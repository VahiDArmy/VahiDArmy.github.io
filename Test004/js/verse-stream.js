/* =========================================================================
   verse-stream.js — scrollable stream of daily verse panels.
   Each panel is an independent verseView + translationView pair.
   A shared IntersectionObserver picks the active panel and reports it
   to the app, which drives the topbar chrome, dock state and telemetry.
   ========================================================================= */

import { createVerseView } from './verse.js';
import { createTranslationView } from './translation.js';
import { clamp } from './utils.js';

const PRELOAD_BEFORE = 2;
const PRELOAD_AFTER = 2;
const MAX_OFFSET = 50;
const ACTIVE_THRESHOLD = 0.55;

export function createVerseStream({
  stageEl,
  streamEl,
  templateEl,
  resolveByOffset,
  onWordSelect,
  onWordDeselect,
  onActiveChange,
}) {
  if (!stageEl || !streamEl || !templateEl || typeof resolveByOffset !== 'function') {
    return emptyStream();
  }

  const panels = new Map();
  let currentOffset = 0;
  let lastActiveOffset = null;
  let lastActivePanel = null;
  let observer = null;

  function buildPanel(offset) {
    if (panels.has(offset)) return panels.get(offset);

    const resolved = resolveByOffset(offset);
    if (!resolved || !resolved.verse) return null;

    const fragment = templateEl.content.cloneNode(true);
    const wrapper = fragment.querySelector('.verse');
    if (!wrapper) return null;

    wrapper.dataset.offset = String(offset);

    const arabicEl = wrapper.querySelector('.verse__arabic');
    const refEl = wrapper.querySelector('.verse__ref');
    const translationRoot = wrapper.querySelector('.translation');
    const translationToggle = wrapper.querySelector('.translation__toggle');
    const translationText = wrapper.querySelector('.translation__text');

    const translation = createTranslationView(translationRoot, translationToggle, translationText);
    translation.setText(resolved.verse.translation || '');

    const verseView = createVerseView(
      { verseEl: wrapper, arabicEl, refEl },
      { onWordSelect, onWordDeselect }
    );
    verseView.render(resolved.verse, { animate: false });

    // Insert in offset order.
    let insertBefore = null;
    for (const p of panels.values()) {
      if (p.offset > offset) {
        if (!insertBefore || p.offset < insertBefore.offset) insertBefore = p;
      }
    }
    if (insertBefore) streamEl.insertBefore(wrapper, insertBefore.wrapper);
    else streamEl.appendChild(wrapper);

    const entry = {
      wrapper,
      verseView,
      translation,
      verse: resolved.verse,
      resolved,
      offset,
      animated: false,
    };
    panels.set(offset, entry);
    if (observer) observer.observe(wrapper);
    return entry;
  }

  function ensureWindow(offset) {
    const minNeeded = Math.max(offset - PRELOAD_BEFORE, -MAX_OFFSET);
    const maxNeeded = Math.min(offset + PRELOAD_AFTER, MAX_OFFSET);

    const existing = Array.from(panels.keys());
    const minExisting = existing.length ? Math.min(...existing) : offset;
    const maxExisting = existing.length ? Math.max(...existing) : offset;

    const prevScrollHeight = stageEl.scrollHeight;
    const prevScrollTop = stageEl.scrollTop;
    let addedAbove = false;

    for (let o = minNeeded; o < minExisting; o += 1) {
      if (o < -MAX_OFFSET || o > MAX_OFFSET) continue;
      if (!panels.has(o) && buildPanel(o)) addedAbove = true;
    }
    for (let o = maxExisting + 1; o <= maxNeeded; o += 1) {
      if (o < -MAX_OFFSET || o > MAX_OFFSET) continue;
      if (!panels.has(o)) buildPanel(o);
    }

    if (addedAbove) {
      const delta = stageEl.scrollHeight - prevScrollHeight;
      if (delta > 0) stageEl.scrollTop = prevScrollTop + delta;
    }
  }

  function setActivePanel(offset) {
    if (offset === lastActiveOffset) return;
    lastActiveOffset = offset;
    currentOffset = offset;

    const panel = panels.get(offset);
    if (!panel) return;

    if (lastActivePanel && lastActivePanel !== panel) {
      try {
        lastActivePanel.verseView.getWords().deactivate({ emit: false });
      } catch {
        /* ignore */
      }
    }

    if (!panel.animated) {
      panel.animated = true;
      const arabicEl = panel.wrapper.querySelector('.verse__arabic');
      if (arabicEl) {
        arabicEl.dataset.state = 'in';
        window.setTimeout(() => {
          if (arabicEl) arabicEl.dataset.state = '';
        }, 1100);
      }
    }

    lastActivePanel = panel;
    ensureWindow(offset);
    if (onActiveChange) onActiveChange(offset, panel.resolved, panel);
  }

  function setupObserver() {
    if (observer) observer.disconnect();
    observer = new IntersectionObserver(
      (entries) => {
        let best = null;
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          if (!best || e.intersectionRatio > best.intersectionRatio) best = e;
        }
        if (best && best.intersectionRatio >= ACTIVE_THRESHOLD) {
          const offset = Number(best.target.dataset.offset);
          if (!Number.isNaN(offset)) setActivePanel(offset);
        }
      },
      {
        root: stageEl,
        threshold: [0, 0.25, 0.5, 0.55, 0.75, 1.0],
      }
    );
    for (const p of panels.values()) observer.observe(p.wrapper);
  }

  function scrollToOffset(offset, { smooth = true } = {}) {
    const clamped = clamp(offset, -MAX_OFFSET, MAX_OFFSET);
    const panel = panels.get(clamped) || buildPanel(clamped);
    if (!panel) return;
    requestAnimationFrame(() => {
      try {
        panel.wrapper.scrollIntoView({
          behavior: smooth ? 'smooth' : 'auto',
          block: 'center',
        });
      } catch {
        panel.wrapper.scrollIntoView();
      }
    });
  }

  function init() {
    buildPanel(0);
    buildPanel(-1);
    buildPanel(1);
    setupObserver();

    const today = panels.get(0);
    if (today) {
      requestAnimationFrame(() => {
        today.wrapper.scrollIntoView({ behavior: 'auto', block: 'center' });
      });
    }
  }

  function destroy() {
    if (observer) observer.disconnect();
    for (const p of panels.values()) {
      try {
        p.verseView.getWords().unbind();
      } catch {
        /* ignore */
      }
    }
    panels.clear();
    if (streamEl) streamEl.innerHTML = '';
  }

  return {
    init,
    scrollToOffset,
    getCurrentOffset: () => currentOffset,
    getCurrentVerse: () => {
      const p = panels.get(currentOffset);
      return p ? p.verse : null;
    },
    getPanel: (offset) => panels.get(offset) || null,
    destroy,
  };
}

function emptyStream() {
  return {
    init() {},
    scrollToOffset() {},
    getCurrentOffset: () => 0,
    getCurrentVerse: () => null,
    getPanel: () => null,
    destroy() {},
  };
}
