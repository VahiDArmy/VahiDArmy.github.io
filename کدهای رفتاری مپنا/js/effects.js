import { qs } from './utils.js';

/**
 * افکت‌های مکانی: هر ایموجی/افکت دقیقاً در جای خودش روی صحنه ظاهر می‌شود.
 * مختصات همه در درصد نسبت به کادر صحنه (0..100) است.
 */
export class EffectsManager {
  constructor(sceneViewport) {
    this.viewport = sceneViewport;
    this.fxLayer = qs('#scene-fx');
  }

  /**
   * دود گوز در محل خروج (x, y در درصد نسبت به صحنه)
   */
  fartAt(x, y, { intensity = 1 } = {}) {
    // ایموجی اصلی 💨 در محل خروج
    const cloud = document.createElement('div');
    cloud.className = 'fx-fart';
    cloud.textContent = '💨';
    cloud.style.left = `${x}%`;
    cloud.style.top = `${y}%`;
    cloud.style.fontSize = `${Math.round(16 * intensity)}px`;
    this.fxLayer.appendChild(cloud);
    setTimeout(() => cloud.remove(), 1400);

    // چند پاف کوچک اطراف همان نقطه
    const puffs = 4 + Math.round(intensity * 2);
    for (let i = 0; i < puffs; i++) {
      const p = document.createElement('div');
      p.className = 'fx-puff';
      p.style.left = `${x + (Math.random() - 0.5) * 4}%`;
      p.style.top = `${y + (Math.random() - 0.5) * 3}%`;
      p.style.setProperty('--dx', `${(Math.random() - 0.5) * 28}px`);
      p.style.setProperty('--dy', `${-18 - Math.random() * 20}px`);
      p.style.animationDelay = `${i * 40}ms`;
      this.fxLayer.appendChild(p);
      setTimeout(() => p.remove(), 1400);
    }
  }

  /**
   * واکنش ناظر بالای سر خودش: symbol مثل '🙉' یا '👂' یا '👀'
   */
  observerReact(x, y, symbol = '🙉') {
    const node = document.createElement('div');
    node.className = 'fx-react';
    node.textContent = symbol;
    node.style.left = `${x}%`;
    node.style.top = `${y - 6}%`;
    this.fxLayer.appendChild(node);
    setTimeout(() => node.remove(), 1650);
  }

  /**
   * فلش مسیر از یک نقطه به نقطهٔ دیگر (برای نشان دادن نیت/مسیر حرکت)
   */
  path(from, to) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const length = Math.hypot(dx, dy);
    const angle = Math.atan2(dy, dx) * (180 / Math.PI);

    // تبدیل درصد به پیکسل داخل کادر صحنه برای طول دقیق
    const rect = this.viewport.getBoundingClientRect();
    const lenPx = Math.hypot(
      (dx / 100) * rect.width,
      (dy / 100) * rect.height
    );

    const node = document.createElement('div');
    node.className = 'fx-path';
    node.style.left = `${Math.min(from.x, to.x)}%`;
    node.style.top = `${from.y}%`;
    node.style.width = `${lenPx}px`;
    node.style.transformOrigin = 'left center';
    node.style.transform = `rotate(${angle}deg)`;
    this.fxLayer.appendChild(node);
    setTimeout(() => node.remove(), 1000);
  }

  /**
   * نشانگر آشوب در محل خاطی (روی صحنه، کنار شخصیت یا میز)
   */
  chaosMark(x, y, emoji = '👿', label = 'بدون نیت') {
    const wrap = document.createElement('div');
    wrap.className = 'fx-chaos-mark';
    wrap.style.left = `${x}%`;
    wrap.style.top = `${y - 8}%`;

    const em = document.createElement('div');
    em.className = 'mark-emoji';
    em.textContent = emoji;

    const lb = document.createElement('div');
    lb.className = 'mark-label';
    lb.textContent = label;

    wrap.append(em, lb);
    this.fxLayer.appendChild(wrap);
    setTimeout(() => wrap.remove(), 2000);
  }
}
