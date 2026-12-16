// ============================================================================
// characters.js — شخصیت‌های CSS-only
// ============================================================================

import { el, wait } from './utils.js';

export class Character {
  constructor({ id, role = 'operator', name = '', x = 50, y = 50 }) {
    this.id = id;
    this.role = role;
    this.name = name;
    this.x = x;
    this.y = y;
    this.state = 'idle';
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
    const bubble = el('div', { class: 'char-fart-bubble' }, '💨');

    root.append(nameTag, head, body, legs, bubble);
    root.style.left = `${this.x}%`;
    root.style.top = `${this.y}%`;

    this.root = root;
    this.bubbleNode = bubble;
    return root;
  }

  mount(parent) {
    parent.appendChild(this.el);
    return this;
  }

  unmount() {
    this.el.remove();
  }

  async moveTo(x, y, { walking = true, duration = 700 } = {}) {
    if (walking) {
      this.el.classList.add('is-walking');
    }
    this.x = x;
    this.y = y;
    this.el.style.left = `${x}%`;
    this.el.style.top = `${y}%`;
    await wait(duration);
    if (walking) this.el.classList.remove('is-walking');
  }

  setState(state) {
    this.state = state;
    this.el.classList.remove(
      'is-walking', 'is-sitting', 'is-farting',
      'is-listening', 'is-shocked',
    );
    switch (state) {
      case 'walking':  this.el.classList.add('is-walking'); break;
      case 'sitting':  this.el.classList.add('is-sitting'); break;
      case 'farting':  this.el.classList.add('is-farting'); break;
      case 'listening': this.el.classList.add('is-listening'); break;
      case 'shocked':  this.el.classList.add('is-shocked'); break;
    }
  }

  async fart() {
    this.setState('farting');
    this.bubbleNode.classList.add('is-erupting');
    await wait(1200);
    this.bubbleNode.classList.remove('is-erupting');
    this.setState('idle');
  }

  async listen() {
    this.setState('listening');
    await wait(1500);
    this.setState('idle');
  }

  async shock() {
    this.setState('shocked');
    await wait(1400);
    this.setState('idle');
  }
}
