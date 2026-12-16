// ============================================================================
// transitions.js — اورلیِ ترنزیشن بین حالت‌ها
// ============================================================================

import { qs, el, wait, toPersianDigits } from './utils.js';

const STATE_EMOJI = {
  1: '💨',
  2: '🙉',
  3: '💨',
  4: '🚶',
};

const STATE_TITLE = {
  1: 'STATE 01 — SAFE',
  2: 'STATE 02 — ENTERING',
  3: 'STATE 03 — CORRIDOR',
  4: 'STATE 04 — OFFICE',
};

export class TransitionManager {
  constructor({ emojiManager, glitchManager }) {
    this.emoji = emojiManager;
    this.glitch = glitchManager;
    this.overlay = this.buildOverlay();
    document.body.appendChild(this.overlay);
  }

  buildOverlay() {
    const overlay = el('div', { class: 'transition-overlay' });
    overlay.innerHTML = `
      <div class="transition-scan"></div>
      <div class="state-indicator">
        <div class="state-indicator-num"></div>
        <div class="state-indicator-emoji"></div>
      </div>
    `;
    this.numEl = overlay.querySelector('.state-indicator-num');
    this.emojiEl = overlay.querySelector('.state-indicator-emoji');
    return overlay;
  }

  async play(stateNum) {
    this.numEl.textContent = STATE_TITLE[stateNum] || '';
    this.emojiEl.textContent = STATE_EMOJI[stateNum] || '💨';
    this.overlay.classList.add('is-active');

    // انفجار ایموجی بزرگ از مرکز
    this.emoji.bigBurst('transition', { count: 12 });

    // موج ضربه
    this.emoji.shockwave(50, 50, '#b6ff3a');

    // ذرات
    this.emoji.particles({ count: 30, x: 50, y: 50, color: '#b6ff3a' });

    await wait(800);
    this.overlay.classList.remove('is-active');
    await wait(200);
  }
}
