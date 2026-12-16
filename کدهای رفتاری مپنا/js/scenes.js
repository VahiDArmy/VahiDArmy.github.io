import { qs, qsa, wait } from './utils.js';
import { Character } from './characters.js';

// مختصات دقیق (درصد از ویوپورت صحنه)
const POS = {
  stall_bl:      { x: 17, y: 57 },
  corridor_mid:  { x: 83, y: 36 },
  corridor_upper:{ x: 83, y: 15 },
  corridor_lower:{ x: 83, y: 58 },
  corridor_near: { x: 78, y: 37 },
  office_left:   { x: 25, y: 87 },
  office_right:  { x: 60, y: 87 },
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
    this.frame = qs('#scene-frame');
    this.office = qs('.office');

    this.stalls = qsa('.stall', this.bathroom);
    this.doors = qsa('.stall-door', this.bathroom);

    this.operator = new Character({
      id: 'op', role: 'operator', name: 'عامل',
      x: POS.stall_bl.x, y: POS.stall_bl.y,
    }).mount(this.mount);

    this.observer = new Character({
      id: 'ob', role: 'observer', name: 'ناظر',
      x: POS.corridor_mid.x, y: POS.corridor_mid.y,
    }).mount(this.mount);

    this.currentState = 0;
    this.busy = false;
  }

  // تبدیل مختصات صحنه به مختصات ویوپورت (برای ایموجی)
  sceneToViewport(x, y) {
    const rect = this.viewport.getBoundingClientRect();
    return {
      x: ((rect.left + rect.width * x / 100) / window.innerWidth) * 100,
      y: ((rect.top + rect.height * y / 100) / window.innerHeight) * 100,
    };
  }

  resetStalls() {
    this.stalls.forEach((s) => s.classList.remove('is-occupied', 'is-farting'));
    this.doors.forEach((d) => d.classList.remove('is-open', 'is-closed', 'is-closing'));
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

  async showCaption(text, dur = 2200) {
    this.caption.textContent = text;
    this.caption.classList.add('is-visible');
    await wait(dur);
    this.caption.classList.remove('is-visible');
  }

  async eruptFart(sceneX, sceneY) {
    const vp = this.sceneToViewport(sceneX, sceneY);
    this.fartCloud.style.left = `${sceneX}%`;
    this.fartCloud.style.top = `${sceneY}%`;
    this.fartCloud.classList.remove('is-erupting');
    void this.fartCloud.offsetWidth;
    this.fartCloud.classList.add('is-erupting');

    this.emoji.puffs({ count: 10, x: vp.x, y: vp.y });
    this.emoji.particles({ count: 16, x: vp.x, y: vp.y, color: '#b6ff3a' });
    await wait(300);
  }

  // ============================================================
  // حالت ۱: داخل غرفه، درب بسته
  // ============================================================
  async applyState1() {
    this.resetStalls();
    this.office.classList.remove('is-active');

    await this.operator.moveTo(POS.stall_bl.x, POS.stall_bl.y, { walking: true });
    this.operator.setState('sitting');
    this.occupyStall('bl');
    this.setDoor('bl', 'closed');

    await this.observer.moveTo(POS.corridor_mid.x, POS.corridor_mid.y, { walking: true });
    this.observer.setState('idle');

    this.statusPill.textContent = 'حالت ۰۱ — امن';
    this.statusPill.classList.remove('danger');
  }

  // ============================================================
  // حالت ۲: ورود به غرفه، درب نیمه‌باز
  // ============================================================
  async applyState2() {
    this.resetStalls();
    this.office.classList.remove('is-active');

    await this.operator.moveTo(POS.stall_bl.x, POS.stall_bl.y, { walking: true });
    this.operator.setState('sitting');
    this.occupyStall('bl');
    this.setDoor('bl', 'closing');

    await this.observer.moveTo(POS.corridor_mid.x, POS.corridor_mid.y, { walking: true });
    this.observer.setState('idle');

    this.statusPill.textContent = 'حالت ۰۲ — تقریباً همون';
    this.statusPill.classList.remove('danger');
  }

  // ============================================================
  // حالت ۳: توی هال، به سمت غرفه
  // ============================================================
  async applyState3() {
    this.resetStalls();
    this.office.classList.remove('is-active');

    await this.operator.moveTo(POS.corridor_near.x, POS.corridor_near.y, { walking: true });
    this.operator.setState('walking');

    this.setDoor('bl', 'open');

    await this.observer.moveTo(POS.corridor_lower.x, POS.corridor_lower.y, { walking: true });
    this.observer.setState('idle');

    this.statusPill.textContent = 'حالت ۰۳ — مسیر معلومه';
    this.statusPill.classList.remove('danger');
  }

  // ============================================================
  // حالت ۴: توی اتاق، به سمت دستشویی
  // ============================================================
  async applyState4() {
    this.resetStalls();
    this.office.classList.add('is-active');

    await this.operator.moveTo(POS.office_left.x, POS.office_left.y, { walking: true });
    this.operator.setState('walking');

    await this.observer.moveTo(POS.office_right.x, POS.office_right.y, { walking: true });
    this.observer.setState('idle');

    this.setDoor('bl', 'open');

    this.statusPill.textContent = 'حالت ۰۴ — نیت معلومه';
    this.statusPill.classList.remove('danger');
  }

  // ============================================================
  // جابه‌جایی بین حالت‌ها
  // ============================================================
  async goToState(n) {
    if (this.busy) return;
    this.busy = true;

    // گلیچ کوتاه روی کل صفحه
    await this.glitch.trigger({ intensity: 'med', duration: 400 });

    // گلیچ روی فریم صحنه
    this.glitch.glitchViewport(this.viewport);

    // انفجار ایموجی از مرکز
    this.emoji.bigBurst('transition', { count: 12 });
    this.emoji.shockwave(50, 50, '#b6ff3a');

    switch (n) {
      case 1: await this.applyState1(); break;
      case 2: await this.applyState2(); break;
      case 3: await this.applyState3(); break;
      case 4: await this.applyState4(); break;
    }

    this.currentState = n;
    this.onStateChange?.(n);
    this.busy = false;
  }

  // ============================================================
  // دکمهٔ «اجرای عمل»
  // ============================================================
  async triggerFart() {
    if (this.busy) return;
    this.busy = true;

    const x = this.operator.x;
    const y = this.operator.y;
    const vp = this.sceneToViewport(x, y);

    // انیمیشن گوز
    await this.operator.fart();
    await this.eruptFart(x, y);

    // ناظر گوش می‌دهد
    this.observer.listen();

    // بسته به حالت، انفجار ایموجی متفاوت
    const setMap = { 1: 'state1', 2: 'state2', 3: 'state3', 4: 'state4' };
    const captionMap = {
      1: 'داخل غرفه، درب بسته. صداش میاد، ولی هیچی نمی‌شه.',
      2: 'درب نیمه‌باز، ولی نیتش معلومه. بازم هیچی نمی‌شه.',
      3: 'توی هال، ولی داره می‌ره غرفه. مسیرش معلومه.',
      4: 'توی اتاق، ولی داره می‌ره دستشویی. نیتش معلومه.',
    };

    this.emoji.burstSet(setMap[this.currentState] || 'state1', {
      count: 6, center: { x: vp.x, y: vp.y }, spread: 12,
    });

    await this.showCaption(captionMap[this.currentState] || '');

    // در حالت ۴ هشدار آشوب هم نشون بده
    if (this.currentState === 4) {
      setTimeout(() => {
        this.emoji.burstSet('chaos', {
          count: 4, center: { x: vp.x, y: vp.y }, spread: 20,
        });
      }, 600);
    }

    this.busy = false;
  }
}
