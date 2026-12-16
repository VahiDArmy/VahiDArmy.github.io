// ============================================================================
// glitch.js — Glitch & screen effects manager
// ============================================================================

import { qs, wait, rand, randInt, pick } from './utils.js';

export class GlitchManager {
  constructor() {
    this.layer = qs('#glitch-layer');
    this.flash = qs('#flash-layer');
    this.body = document.body;
    this.busy = false;
  }

  async trigger({ intensity = 'med', duration = 600 } = {}) {
    if (this.busy) return;
    this.busy = true;

    this.body.classList.add('is-glitching');
    this.layer.classList.add('is-active');

    // برش‌های glitch تصادفی
    const blocks = intensity === 'hard' ? 8 : intensity === 'med' ? 5 : 2;
    for (let i = 0; i < blocks; i++) {
      this.spawnBlock();
    }

    if (intensity === 'hard') {
      this.spawnFlash();
      this.shakeScreen();
    }

    await wait(duration);

    this.body.classList.remove('is-glitching');
    this.layer.classList.remove('is-active');
    this.busy = false;
  }

  spawnBlock() {
    const block = document.createElement('div');
    block.className = 'glitch-block';
    const w = rand(60, 220);
    const h = rand(4, 16);
    block.style.cssText = `
      top: ${rand(0, 100)}%;
      left: ${rand(0, 100)}%;
      width: ${w}px;
      height: ${h}px;
      background: ${pick(['#b6ff3a', '#ff2e88', '#38e8ff', '#ffb020'])};
    `;
    this.layer.appendChild(block);
    setTimeout(() => block.remove(), 400);
  }

  spawnFlash() {
    this.flash.classList.add('is-active');
    setTimeout(() => this.flash.classList.remove('is-active'), 320);
  }

  shakeScreen() {
    this.body.classList.add('is-shaking');
    setTimeout(() => this.body.classList.remove('is-shaking'), 500);
  }

  async glitchText(node) {
    if (!node) return;
    node.classList.add('glitch-hard');
    await wait(500);
    node.classList.remove('glitch-hard');
  }

  async glitchFrame(node) {
    if (!node) return;
    node.classList.add('is-glitching');
    await wait(500);
    node.classList.remove('is-glitching');
  }

  async glitchViewport(node) {
    if (!node) return;
    node.classList.add('is-transitioning');
    await wait(600);
    node.classList.remove('is-transitioning');
  }
}
