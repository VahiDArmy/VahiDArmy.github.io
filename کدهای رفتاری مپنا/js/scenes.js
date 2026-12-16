import { qs, qsa, wait } from './utils.js';
import { Character } from './characters.js';

const POS = {
  stall3_inside: { x: 16.5, y: 56.5 },
  stall3_door:   { x: 16.5, y: 43.5 },
  passage_near3: { x: 16.5, y: 37 },
  hall_mid:      { x: 82, y: 36 },
  hall_near:     { x: 69, y: 36 },
  hall_lower:    { x: 82, y: 58 },
  office_left:   { x: 24, y: 82 },
  office_right:  { x: 68, y: 82 },
  office_desk:   { x: 46, y: 80 },
};

export class SceneManager {
  constructor({ glitchManager, effectsManager, onStateChange }) {
    this.glitch = glitchManager;
    this.fx = effectsManager;
    this.onStateChange = onStateChange;

    this.viewport = qs('#scene-viewport');
    this.bathroom = qs('#bathroom');
    this.mount = qs('#character-mount');
    this.caption = qs('#scene-caption');
    this.statusPill = qs('#scene-status');
    this.office = qs('.office');

    this.stalls = qsa('.stall', this.bathroom);
    this.doors = qsa('.stall-door', this.bathroom);

    this.operator = new Character({
      id: 'op', role: 'operator', name: 'عامل',
      x: POS.stall3_inside.x, y: POS.stall3_inside.y,
    }).mount(this.mount);

    this.observer = new Character({
      id: 'ob', role: 'observer', name: 'ناظر',
      x: POS.hall_mid.x, y: POS.hall_mid.y,
    }).mount(this.mount);

    this.currentState = 0;
    this.busy = false;
    this.busyTimer = null;
    this.captionTimer = null;
  }

  // قفل کوتاه با تایمر ایمنی تا سایت هیچ‌وقت گیر نکند
  _setBusy(ms = 1200) {
    this.busy = true;
    if (this.busyTimer) clearTimeout(this.busyTimer);
    this.busyTimer = setTimeout(() => {
      this.busy = false;
      this.busyTimer = null;
    }, ms);
  }

  _clearBusy() {
    this.busy = false;
    if (this.busyTimer) {
      clearTimeout(this.busyTimer);
      this.busyTimer = null;
    }
  }

  resetScene() {
    this.stalls.forEach((s) => s.classList.remove('is-occupied', 'is-farting'));
    this.doors.forEach((d) => d.classList.remove('is-open', 'is-closed', 'is-closing'));
    this.office.classList.remove('is-active');
  }

  setDoor(stallId, mode) {
    const door = qs(`.stall-door[data-door="${stallId}"]`, this.bathroom);
    if (!door) return;
    door.classList.remove('is-open', 'is-closed', 'is-closing');
    if (mode === 'open')    door.classList.add('is-open');
    if (mode === 'closed')  door.classList.add('is-closed');
    if (mode === 'closing') door.classList.add('is-closing');
  }

  occupyStall(stallId) {
    const stall = qs(`.stall[data-stall="${stallId}"]`, this.bathroom);
    if (stall) stall.classList.add('is-occupied');
    return stall;
  }

  showCaption(text, dur = 2000) {
    if (!this.caption) return;
    if (this.captionTimer) {
      clearTimeout(this.captionTimer);
      this.captionTimer = null;
    }
    this.caption.textContent = text;
    this.caption.classList.add('is-visible');
    this.captionTimer = setTimeout(() => {
      this.caption.classList.remove('is-visible');
      this.captionTimer = null;
    }, dur);
  }

  async applyState1() {
    this.resetScene();

    await this.operator.moveTo(POS.stall3_inside.x, POS.stall3_inside.y, { walking: true, duration: 450 });
    this.operator.setState('sitting');
    this.occupyStall('bl');
    this.setDoor('bl', 'closed');

    await this.observer.moveTo(POS.hall_mid.x, POS.hall_mid.y, { walking: false });
    this.observer.setState('idle');

    this.statusPill.textContent = 'ماده ۰۱ — مجاز';
    this.statusPill.classList.remove('danger');
  }

  // ماده ۲: ورود به غرفه، درب باز و مشخص
  async applyState2() {
    this.resetScene();

    await this.operator.moveTo(POS.stall3_inside.x, POS.stall3_inside.y, { walking: true, duration: 450 });
    this.operator.setState('sitting');
    this.occupyStall('bl');
    this.setDoor('bl', 'open');

    await this.observer.moveTo(POS.hall_mid.x, POS.hall_mid.y, { walking: false });
    this.observer.setState('idle');

    this.statusPill.textContent = 'ماده ۰۲ — درب باز، نیت معلوم';
    this.statusPill.classList.remove('danger');
  }

  async applyState3() {
    this.resetScene();
    this.setDoor('bl', 'open');

    await this.operator.moveTo(POS.hall_near.x, POS.hall_near.y, { walking: true, duration: 450 });
    this.operator.setState('walking');

    await this.observer.moveTo(POS.hall_lower.x, POS.hall_lower.y, { walking: false });
    this.observer.setState('idle');

    this.statusPill.textContent = 'ماده ۰۳ — مسیر معلوم';
    this.statusPill.classList.remove('danger');
  }

  async applyState4() {
    this.resetScene();
    this.office.classList.add('is-active');
    this.setDoor('bl', 'open');

    await this.operator.moveTo(POS.office_left.x, POS.office_left.y, { walking: true, duration: 450 });
    this.operator.setState('walking');

    await this.observer.moveTo(POS.office_right.x, POS.office_right.y, { walking: false });
    this.observer.setState('idle');

    this.statusPill.textContent = 'ماده ۰۴ — نیت معلوم';
    this.statusPill.classList.remove('danger');
  }

  async goToState(n, { withGlitch = true } = {}) {
    if (this.busy) return;
    this._setBusy(1600);
    try {
      if (withGlitch) {
        this.glitch.glitchViewport(this.viewport);
        await wait(220);
      }

      switch (n) {
        case 1: await this.applyState1(); break;
        case 2: await this.applyState2(); break;
        case 3: await this.applyState3(); break;
        case 4: await this.applyState4(); break;
      }

      this.currentState = n;
      this.onStateChange?.(n);
    } finally {
      this._clearBusy();
    }
  }

  async triggerFart() {
    if (this.busy) return;
    this._setBusy(1300);

    const n = this.currentState;
    const op = this.operator;
    const ob = this.observer;
    let captionText = '';

    try {
      await op.fart();

      // ایموجی 💨 در سمت راست (دست راست) کاراکتر
      const fartX = op.x + 4.4;
      const fartY = op.y + 0.5;

      if (n === 1) {
        this.fx.fartAt(fartX, fartY, { intensity: 0.95 });
        const stall = qs('.stall[data-stall="bl"]');
        if (stall) {
          stall.classList.add('is-farting');
          setTimeout(() => stall.classList.remove('is-farting'), 450);
        }
        ob.listen();
        this.fx.observerReact(ob.x, ob.y, '🙉');
        captionText = 'ماده ۰۱ — صداش میاد، ولی درب بسته‌ست. هیچی نمی‌شه.';
      }

      else if (n === 2) {
        this.setDoor('bl', 'open');
        this.fx.fartAt(fartX, fartY, { intensity: 1 });
        ob.listen();
        this.fx.observerReact(ob.x, ob.y, '👂');
        captionText = 'ماده ۰۲ — درب بازه ولی نیتش معلومه. اوکیه.';
      }

      else if (n === 3) {
        this.fx.path(
          { x: op.x, y: op.y },
          { x: POS.stall3_door.x, y: POS.stall3_door.y }
        );
        this.fx.fartAt(fartX, fartY, { intensity: 1 });
        ob.listen();
        this.fx.observerReact(ob.x, ob.y, '👀');
        captionText = 'ماده ۰۳ — وسط هال، ولی مسیرش به سمت غرفه‌ست. اوکیه.';
      }

      else if (n === 4) {
        this.fx.path(
          { x: op.x, y: op.y },
          { x: 76, y: 58 }
        );
        this.fx.fartAt(fartX, fartY, { intensity: 1 });
        ob.listen();
        this.fx.observerReact(ob.x, ob.y, '👀');
        captionText = 'ماده ۰۴ — بلند شده بره دستشویی. نیتش از حرکتش معلومه.';
      }
    } finally {
      this._clearBusy();
    }

    if (captionText) this.showCaption(captionText, 2000);
  }

  async triggerChaos() {
    if (this.busy) return;

    if (this.currentState !== 4) {
      await this.goToState(4);
      await wait(100);
    }

    if (this.busy) return;
    this._setBusy(2200);

    try {
      const op = this.operator;
      const ob = this.observer;

      this.office.classList.add('is-active');
      this.setDoor('bl', 'open');

      await op.moveTo(POS.office_desk.x, POS.office_desk.y, { walking: true, duration: 450 });
      op.setState('sitting');
      await wait(80);

      await op.fart();
      op.setState('sitting');

      // 💨 در دست راست کاراکتر (سمت راست بدنش، جدا از سر و بدنه)
      this.fx.fartAt(op.x + 4.8, op.y + 0.6, { intensity: 1.25 });

      ob.shock();
      this.fx.observerReact(ob.x, ob.y, '🙉');

      // سه نشانگر با فاصلهٔ مکانی و زمانی کاملاً جدا (نه روی هم و نه روی آدمک)
      this.fx.chaosMark(op.x + 14, op.y - 12, '👿', 'بدون نیت');
      setTimeout(() => {
        this.fx.chaosMark(op.x - 14, op.y - 12, '👹', 'عادی‌سازی');
      }, 550);
      setTimeout(() => {
        this.fx.chaosMark(op.x, op.y - 23, '💀', 'CHAOS');
      }, 1100);

      this.statusPill.textContent = 'آشوب — بدون نیت';
      this.statusPill.classList.add('danger');

      await this.glitch.chaosGlitch(this.viewport);
    } finally {
      this._clearBusy();
    }

    // بعد از آزاد شدن قفل، کپشن نمایش داده می‌شود تا سایت هرگز هنگ نکند
    this.showCaption('☠️ نشسته و بی‌نیت گوز زد — این دیگه عادی‌سازی و آشوبه!', 2600);
  }
}
