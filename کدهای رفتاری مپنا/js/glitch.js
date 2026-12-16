import { qs, wait } from './utils.js';

export class GlitchManager {
  constructor() {
    this.layer = qs('#glitch-layer');
    this.flash = qs('#flash-layer');
    this.body = document.body;
    this.busy = false;
  }

  async sweep({ duration = 420 } = {}) {
    if (this.busy) return;
    this.busy = true;
    try {
      this.layer.classList.add('is-active');
      await wait(duration);
    } finally {
      this.layer.classList.remove('is-active');
      this.busy = false;
    }
  }

  flash() {
    this.flash.classList.add('is-active');
    setTimeout(() => this.flash.classList.remove('is-active'), 300);
  }

  async glitchViewport(node) {
    if (!node) return;
    node.classList.add('is-glitching');
    await wait(420);
    node.classList.remove('is-glitching');
  }

  async glitchText(node) {
    if (!node) return;
    node.classList.add('glitch-hard');
    await wait(450);
    node.classList.remove('glitch-hard');
  }

  async chaosGlitch(node) {
    this.flash();
    this.body.classList.add('is-chaos-glitch');
    if (node) node.classList.add('is-shaking');
    try {
      await wait(650);
    } finally {
      this.body.classList.remove('is-chaos-glitch');
      if (node) node.classList.remove('is-shaking');
    }
  }
}
