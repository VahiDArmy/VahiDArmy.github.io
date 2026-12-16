import { el, wait } from './utils.js';

export class Character {
  constructor({ id, role = 'operator', name = '', x = 50, y = 50 }) {
    this.id = id;
    this.role = role;
    this.name = name;
    this.x = x;
    this.y = y;
    this.el = this.build();
  }

  build() {
    const root = el('div', {
      class: `character is-${this.role}`,
      'data-char-id': this.id,
    });

    const nameTag = el('div', { class: 'char-name' }, this.name || this.role);
    const head = el('div', { class: 'char-head' });
    const body = el('div', { class: 'char-body' });
    const legs = el('div', { class: 'char-legs' },
      el('div', { class: 'char-leg left' }),
      el('div', { class: 'char-leg right' }),
    );

    root.append(nameTag, head, body, legs);
    root.style.left = `${this.x}%`;
    root.style.top = `${this.y}%`;

    this.root = root;
    return root;
  }

  mount(parent) {
    parent.appendChild(this.el);
    return this;
  }

  async moveTo(x, y, { walking = true, duration = 650 } = {}) {
    if (walking) this.el.classList.add('is-walking');
    this.x = x;
    this.y = y;
    this.el.style.left = `${x}%`;
    this.el.style.top = `${y}%`;
    await wait(duration);
    if (walking) this.el.classList.remove('is-walking');
  }

  setState(state) {
    this.el.classList.remove(
      'is-walking', 'is-sitting', 'is-farting', 'is-listening', 'is-shocked',
    );
    if (state === 'idle') return;
    this.el.classList.add(`is-${state}`);
  }

  async fart() {
    this.setState('farting');
    await wait(500);
    this.setState('idle');
  }

  async listen() {
    this.setState('listening');
    await wait(1300);
    this.setState('idle');
  }

  async shock() {
    this.setState('shocked');
    await wait(1200);
    this.setState('idle');
  }
}
