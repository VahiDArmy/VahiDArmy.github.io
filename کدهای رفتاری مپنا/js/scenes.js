import { qs, qsa, wait } from './utils.js';
import { Character } from './characters.js';

const POS = {
  stall3_inside: { x: 16.5, y: 56.5 },
  stall3_door:   { x: 16.5, y: 43.5 },
  passage_near3: { x: 16.5, y: 37 },
  hall_mid:      { x: 82, y: 36 },
  hall_near:     { x: 69, y: 36 },
  hall_lower:    { x: 82, y: 58 },
  office_left:   { x: 24, y: 85 },
  office_right:  { x: 68, y: 85 },
  office_desk:   { x: 46, y: 84 },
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

  async showCaption(text, dur = 2000) {
    this.caption.textContent = text;
    this.caption.classList.add('is-visible');
    await wait(dur);
    this.caption.classList.remove('is-visible');
  }

  // ماده ۱: داخل غرفه، درب بسته
  async applyState1() {
    this.resetScene();

    await this.operator.moveTo(POS.stall3_inside.x, POS.stall3_inside.y, { walking: true });
    this.operator.setState('sitting');
    this.occupyStall('bl');
    this.setDoor('bl', 'closed');

    await this.observer.moveTo(POS.hall_mid.x, POS.hall_mid.y, { walking: false });
    this.observer.setState('idle');

    this.statusPill.textContent = 'ماده ۰۱ — مجاز';
    this.statusPill.classList.remove('danger');
  }

  // ماده ۲: ورود به غرفه، درب همچنان بسته است
  async applyState2() {
    this.resetScene();

    await this.operator.moveTo(POS.stall3_inside.x, POS.stall3_inside.y, { walking: true });
    this.operator.setState('sitting');
    this.occupyStall('bl');
    // درب باز نیست؛ همچنان بسته است
    this.setDoor('bl', 'closed');

    await this.observer.moveTo(POS.hall_mid.x, POS.hall_mid.y, { walking: false });
    this.observer.setState('idle');

    this.statusPill.textContent = 'ماده ۰۲ — مجاز (نیت معلوم)';
    this.statusPill.classList.remove('danger');
  }

  // ماده ۳: توی هال، به سمت غرفه
  async applyState3() {
    this.resetScene();
    this.setDoor('bl', 'open');

    await this.operator.moveTo(POS.hall_near.x, POS.hall_near.y, { walking: true });
    this.operator.setState('walking');

    await this.observer.moveTo(POS.hall_lower.x, POS.hall_lower.y, { walking: false });
    this.observer.setState('idle');

    this.statusPill.textContent = 'ماده ۰۳ — مسیر معلوم';
    this.statusPill.classList.remove('danger');
  }

  // ماده ۴: توی اتاق، به سمت دستشویی
  async applyState4() {
    this.resetScene();
    this.office.classList.add('is-active');
    this.setDoor('bl', 'open');

    await this.operator.moveTo(POS.office_left.x, POS.office_left.y, { walking: true });
    this.operator.setState('walking');

    await this.observer.moveTo(POS.office_right.x, POS.office_right.y, { walking: false });
    this.observer.setState('idle');

    this.statusPill.textContent = 'ماده ۰۴ — نیت معلوم';
    this.statusPill.classList.remove('danger');
  }

  async goToState(n, { withGlitch = true } = {}) {
    if (this.busy) return;
    this.busy = true;

    if (withGlitch) {
      this.glitch.glitchViewport(this.viewport);
      await wait(260);
    }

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

  async triggerFart() {
    if (this.busy) return;
    this.busy = true;

    const n = this.currentState;
    const op = this.operator;
    const ob = this.observer;

    await op.fart();

    if (n === 1) {
      this.fx.fartAt(POS.stall3_inside.x, POS.stall3_inside.y - 2, { intensity: 0.85 });
      const stall = qs('.stall[data-stall="bl"]');
      if (stall) {
        stall.classList.add('is-farting');
        setTimeout(() => stall.classList.remove('is-farting'), 450);
      }
      ob.listen();
      this.fx.observerReact(ob.x, ob.y, '🙉');
      await this.showCaption('ماده ۰۱ — صداش میاد، ولی درب بسته‌ست. هیچی نمی‌شه.');
    }

    else if (n === 2) {
      // درب همچنان بسته است
      this.setDoor('bl', 'closed');
      this.fx.fartAt(POS.stall3_inside.x, POS.stall3_inside.y - 2, { intensity: 0.95 });
      ob.listen();
      this.fx.observerReact(ob.x, ob.y, '👂');
      await this.showCaption('ماده ۰۲ — درب بسته‌ست و نیتش معلومه. اوکیه.');
    }

    else if (n === 3) {
      this.fx.path(
        { x: op.x, y: op.y },
        { x: POS.stall3_door.x, y: POS.stall3_door.y }
      );
      this.fx.fartAt(op.x - 1.5, op.y + 1, { intensity: 1 });
      ob.listen();
      this.fx.observerReact(ob.x, ob.y, '👀');
      await this.showCaption('ماده ۰۳ — وسط هال، ولی مسیرش به سمت غرفه‌ست. اوکیه.');
    }

    else if (n === 4) {
      this.fx.path(
        { x: op.x, y: op.y },
        { x: 76, y: 60 }
      );
      this.fx.fartAt(op.x + 1.5, op.y - 1, { intensity: 1 });
      ob.listen();
      this.fx.observerReact(ob.x, ob.y, '👀');
      await this.showCaption('ماده ۰۴ — بلند شده بره دستشویی. نیتش از حرکتش معلومه.');
    }

    this.busy = false;
  }

  async triggerChaos() {
    if (this.busy) return;
    this.busy = true;

    if (this.currentState !== 4) {
      await this.goToState(4);
      await wait(300);
    }

    const op = this.operator;
    const ob = this.observer;

    await op.moveTo(POS.office_desk.x, POS.office_desk.y, { walking: true });
    op.setState('sitting');

    await op.fart();
    this.fx.fartAt(op.x, op.y - 2, { intensity: 1.2 });

    ob.shock();
    this.fx.observerReact(ob.x, ob.y, '🙉');

    this.fx.chaosMark(op.x, op.y, '👿', 'بدون نیت');
    setTimeout(() => {
      this.fx.chaosMark(op.x, op.y - 1, '👹', 'عادی‌سازی');
    }, 350);
    setTimeout(() => {
      this.fx.chaosMark(op.x, op.y - 2, '💀', 'CHAOS');
    }, 700);

    await this.glitch.chaosGlitch(this.viewport);

    this.statusPill.textContent = 'آشوب — بدون نیت';
    this.statusPill.classList.add('danger');

    await this.showCaption('☠️ نشسته و بی‌نیت گوز زد — این دیگه عادی‌سازی و آشوبه!', 2600);

    this.busy = false;
  }
}
