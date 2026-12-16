// ============================================================================
// chaos.js — منطقهٔ آشوب (easter egg)
// ============================================================================

import { qs, wait, rand } from './utils.js';

export class ChaosManager {
  constructor({ emojiManager, glitchManager, sceneManager }) {
    this.emoji = emojiManager;
    this.glitch = glitchManager;
    this.scene = sceneManager;
    this.btn = qs('#chaos-trigger');
    this.busy = false;

    if (this.btn) {
      this.btn.addEventListener('click', () => this.unleash());
    }
  }

  async unleash() {
    if (this.busy) return;
    this.busy = true;

    // هشدار اولیه
    await this.glitch.trigger({ intensity: 'hard', duration: 800 });

    // انفجار ایموجی‌های آشوب
    this.emoji.bigBurst('chaos', { count: 20 });
    this.emoji.confetti({ count: 60 });

    // ۳ موج انفجار پشت سر هم
    for (let i = 0; i < 3; i++) {
      await wait(220);
      this.emoji.shockwave(rand(20, 80), rand(20, 80), '#ff3d3d');
      this.emoji.burstSet('chaos', {
        count: 8,
        center: { x: rand(20, 80), y: rand(30, 70) },
        spread: 25,
      });
      this.emoji.particles({
        count: 20,
        x: rand(20, 80),
        y: rand(30, 70),
        color: '#ff3d3d',
      });
    }

    // شخصیت‌ها شوکه
    await wait(200);
    this.scene.operator.shock();
    this.scene.observer.shock();

    // ظاهر شدن اموجی‌های شنیع روی صفحه
    this.emoji.burstSet('danger', {
      count: 14,
      center: { x: 50, y: 50 },
      spread: 45,
      duration: 2400,
    });

    // هشدار متنی
    await this.scene.showCaption(
      '⚠️ عادی‌سازی بدون نیت — آغاز آشوب',
      3000,
    );

    // یک گوز نهایی بزرگ
    await this.scene.eruptFart(50, 55);
    this.emoji.burstSet('chaos', {
      count: 10,
      center: { x: 50, y: 55 },
      spread: 30,
    });

    // پایان
    await wait(800);
    this.busy = false;
  }
}
