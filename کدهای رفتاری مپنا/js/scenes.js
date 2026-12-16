// ============================================================================
// scenes.js — مدیریت صحنهٔ دستشویی و حالات
// ============================================================================

import { qs, qsa, wait } from './utils.js';
import { Character } from './characters.js';

// مختصات هر ناحیه (درصد از viewport صحنه)
const ZONES = {
  stall_tl: { x: 25, y: 30 },
  stall_tr: { x: 62, y: 30 },
  stall_bl: { x: 25, y: 72 },
  stall_br: { x: 62, y: 72 },
  corridor_upper: { x: 83, y: 32 },
  corridor_mid:   { x: 83, y: 55 },
  corridor_lower: { x: 83, y: 78 },
  corridor_entry: { x: 83, y: 95 },
  office_left:  { x: 95, y: 78 },
  office_mid:   { x: 88, y: 82 },
};

export class SceneManager {
  constructor({ emojiManager, glitchManager, onStateChange }) {
    this.emoji = emojiManager;
    this.glitch = glitchManager;
    this.onStateChange = onStateChange;

    this.viewport = qs('#scene-viewport');
    this.bathroom = qs('#bathroom');
    this.mount = qs('#character-mount');
    this.fartCloud = qs('#fart-cloud');
    this.caption = qs('#scene-caption');
    this.statusPill = qs('#scene-status');
    this.frame = qs('.scene-frame');

    this.stalls = qsa('.stall', this.bathroom);
    this.doors = qsa('.stall-door', this.bathroom);
    this.officeZone = qs('.office-zone', this.bathroom);

    this.operator = new Character({
      id: 'op', role: 'operator', name: 'عامل',
      x: ZONES.stall_bl.x, y: ZONES.stall_bl.y,
    }).mount(this.mount);

    this.observer = new Character({
      id: 'ob', role: 'observer', name: 'ناظر',
      x: ZONES.corridor_mid.x, y: ZONES.corridor_mid.y,
    }).mount(this.mount);

    this.currentState = 1;
    this.busy = false;
  }

  // ---- helpers ----
  resetStalls() {
    this.stalls.forEach((s) => s.classList.remove('is-occupied', 'is-farting'));
    this.doors.forEach((d) => {
      d.classList.remove('is-open', 'is-closed', 'is-closing');
    });
  }

  setDoor(stallId, mode) {
    const door = qs(`.stall-door[data-door="${stallId}"]`, this.bathroom);
    if (!door) return;
    door.classList.remove('is-open', 'is-closed', 'is-closing');
    if (mode === 'open')   door.classList.add('is-open');
    if (mode === 'closed') door.classList.add('is-closed');
    if (mode === 'closing') door.classList.add('is-closing');
  }

  occupyStall(stallId) {
    const stall = qs(`.stall[data-stall="${stallId}"]`, this.bathroom);
    if (stall) stall.classList.add('is-occupied');
    return stall;
  }

  // ---- caption ----
  async showCaption(text, dur = 2200) {
    this.caption.textContent = text;
    this.caption.classList.add('is-visible');
    await wait(dur);
    this.caption.classList.remove('is-visible');
  }

  // ---- فایر کردن گاز در محل ----
  async eruptFart(atX, atY) {
    // حباب مرکزی
    this.fartCloud.style.left = `${atX}%`;
    this.fartCloud.style.top = `${atY}%`;
    this.fartCloud.classList.remove('is-erupting');
    // force reflow
    void this.fartCloud.offsetWidth;
    this.fartCloud.classList.add('is-erupting');

    // ذرات و دود
    this.emoji.puffs({ count: 10, x: atX, y: atY });
    this.emoji.particles({ count: 16, x: atX, y: atY, color: '#b6ff3a' });

    await wait(300);
  }

  // ============================================================
  // حالت ۱: درون غرفه، درب بسته
  // ============================================================
  async applyState1() {
    this.resetStalls();
    this.officeZone.classList.remove('is-visible');

    // اپراتور در غرفه
    await this.operator.moveTo(ZONES.stall_bl.x, ZONES.stall_bl.y, { walking: true });
    this.operator.setState('sitting');
    this.occupyStall('bl');
    this.setDoor('bl', 'closed');

    // ناظر در کوریدور
    await this.observer.moveTo(ZONES.corridor_mid.x, ZONES.corridor_mid.y, { walking: true });

    this.statusPill.textContent = 'STATE 01 — SAFE';
    this.statusPill.classList.remove('danger');
  }

  // ============================================================
  // حالت ۲: ورود به غرفه، در حال بستن درب
  // ============================================================
  async applyState2() {
    this.resetStalls();
    this.officeZone.classList.remove('is-visible');

    // اپراتور داخل غرفه، درب نیمه‌باز
    await this.operator.moveTo(ZONES.stall_bl.x, ZONES.stall_bl.y, { walking: true });
    this.operator.setState('sitting');
    this.occupyStall('bl');
    this.setDoor('bl', 'open');

    // ناظر در کوریدور
    await this.observer.moveTo(ZONES.corridor_mid.x, ZONES.corridor_mid.y, { walking: true });

    this.statusPill.textContent = 'STATE 02 — PRACTICALLY SAME';
    this.statusPill.classList.remove('danger');
  }

  // ============================================================
  // حالت ۳: در مسیر غرفه، در کوریدور
  // ============================================================
  async applyState3() {
    this.resetStalls();
    this.officeZone.classList.remove('is-visible');

    // اپراتور در کوریدور در حال حرکت به سمت غرفه
    await this.operator.moveTo(ZONES.corridor_upper.x, ZONES.corridor_upper.y, { walking: true });
    this.operator.setState('idle');
    this.setDoor('bl', 'open');

    // ناظر در کوریدور
    await this.observer.moveTo(ZONES.corridor_lower.x, ZONES.corridor_lower.y, { walking: true });

    this.statusPill.textContent = 'STATE 03 — DIRECTIONAL INTENT';
    this.statusPill.classList.remove('danger');
  }

  // ============================================================
  // حالت ۴: در مسیر سرویس، در محیط اداری
  // ============================================================
  async applyState4() {
    this.resetStalls();
    this.officeZone.classList.add('is-visible');

    // اپراتور در محیط اداری، در حال حرکت به سمت سرویس
    await this.operator.moveTo(ZONES.office_left.x, ZONES.office_left.y, { walking: true });
    this.operator.setState('idle');

    // ناظر در محیط اداری
    await this.observer.moveTo(ZONES.office_mid.x, ZONES.office_mid.y, { walking: true });

    this.setDoor('bl', 'open');
    this.statusPill.textContent = 'STATE 04 — DIRECTIONAL INTENT (OFFICE)';
    this.statusPill.classList.remove('danger');
  }

  // ============================================================
  // اجرای حالت مشخص با ترنزیشن
  // ============================================================
  async goToState(n, { triggerTransition = true } = {}) {
    if (this.busy) return;
    this.busy = true;
    const prev = this.currentState;
    this.currentState = n;

    if (triggerTransition && prev !== n) {
      await this.glitch.trigger({ intensity: 'med', duration: 500 });
    }

    switch (n) {
      case 1: await this.applyState1(); break;
      case 2: await this.applyState2(); break;
      case 3: await this.applyState3(); break;
      case 4: await this.applyState4(); break;
    }

    this.onStateChange?.(n);
    this.busy = false;
  }

  // ============================================================
  // تریگر دستی گوزیدن (دکمهٔ «اجرای عمل»)
  // ============================================================
  async triggerFart() {
    if (this.busy) return;
    this.busy = true;

    // مختصات اپراتور فعلی
    const x = this.operator.x;
    const y = this.operator.y;

    await this.operator.fart();
    await this.eruptFart(x, y);

    // اگر حالت ۴ نیست، ناظر فقط گوش می‌دهد
    if (this.currentState !== 4) {
      this.observer.listen();
    } else {
      // در حالت ۴، از حرکت ناظر نیت را استنباط می‌کند
      this.observer.listen();
    }

    // بسته به حالت، انفجار ایموجی متفاوت
    if (this.currentState === 1) {
      this.emoji.burstSet('safe', { count: 4, center: { x, y }, spread: 8 });
      await this.showCaption('در فضای مختص، صدای بلند هم مسئله نیست.');
    } else if (this.currentState === 2) {
      this.emoji.burstSet('entering', { count: 5, center: { x, y }, spread: 10 });
      await this.showCaption('نیت سرویس‌محور، نقص درب را جبران می‌کند.');
    } else if (this.currentState === 3) {
      this.emoji.burstSet('corridor', { count: 5, center: { x, y }, spread: 10 });
      await this.showCaption('مسیرِ قابل استنباط = مشروعیت.');
    } else if (this.currentState === 4) {
      this.emoji.burstSet('office', { count: 5, center: { x, y }, spread: 10 });
      await this.showCaption('در محیط اداری، نیت از حرکت استنباط می‌شود.');
    }

    this.busy = false;
  }
}
