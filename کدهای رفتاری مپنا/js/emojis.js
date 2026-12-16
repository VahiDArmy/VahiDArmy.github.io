// ============================================================================
// emojis.js — Emoji burst system
// ============================================================================

import { qs, rand, randInt, pick, wait } from './utils.js';

const EMOJI_SETS = {
  safe:      ['💨', '😌', '✅', '🙂', '👍'],
  entering:  ['💨', '🙉', '😐', '🚪', '💨'],
  corridor:  ['💨', '🚶', '😶', '→', '💨'],
  office:    ['💨', '🚶', '🤔', '📋', '💨'],
  danger:    ['💀', '👿', '👹', '💨', '⚠️'],
  chaos:     ['💀', '👿', '👹', '💨', '🙉', '💥', '🔥', '☠️'],
  transition: ['💀', '👿', '👹', '💨', '🙉'],
};

const KIND_MAP = {
  '💀': 'skull',
  '👿': 'demon',
  '👹': 'ogre',
  '💨': 'fart',
  '🙉': 'cover',
};

export class EmojiManager {
  constructor() {
    this.layer = qs('#emoji-layer');
  }

  kindOf(emoji) {
    return KIND_MAP[emoji] || 'fart';
  }

  /**
   * پرتاب یک ایموجی بزرگ که بالا می‌رود و محو می‌شود
   */
  spawnBurst(emoji, { x, y, size, animation = 'rise', duration = 1600 } = {}) {
    const node = document.createElement('div');
    node.className = `emoji-burst kind-${this.kindOf(emoji)}`;
    node.textContent = emoji;
    node.style.left = `${x ?? rand(10, 90)}%`;
    node.style.top = `${y ?? rand(45, 85)}%`;
    if (size) node.style.fontSize = `${size}px`;

    node.style.animation = `${
      animation === 'explode' ? 'emojiBurstExplode' : 'emojiBurstRise'
    } ${duration}ms cubic-bezier(0.16, 1, 0.3, 1) forwards`;

    this.layer.appendChild(node);
    setTimeout(() => node.remove(), duration + 100);
  }

  /**
   * پرتاب چند ایموجی به‌صورت هم‌زمان از یک ست
   */
  burstSet(setName, { count = 6, center = null, spread = 40, duration = 1600 } = {}) {
    const set = EMOJI_SETS[setName] || EMOJI_SETS.danger;
    for (let i = 0; i < count; i++) {
      const emoji = pick(set);
      const x = center
        ? center.x + rand(-spread, spread)
        : rand(10, 90);
      const y = center
        ? center.y + rand(-spread / 2, spread / 2)
        : rand(45, 85);
      const delay = i * randInt(40, 100);
      const size = randInt(70, 180);
      setTimeout(() => {
        this.spawnBurst(emoji, {
          x, y, size, duration,
          animation: Math.random() > 0.7 ? 'explode' : 'rise',
        });
      }, delay);
    }
  }

  /**
   * انفجار بزرگ از مرکز صفحه (برای ترنزیشن‌ها)
   */
  bigBurst(setName = 'transition', { count = 14 } = {}) {
    const set = EMOJI_SETS[setName] || EMOJI_SETS.transition;
    const cx = 50;
    const cy = 50;
    for (let i = 0; i < count; i++) {
      const emoji = pick(set);
      const angle = (i / count) * Math.PI * 2;
      const radius = randInt(8, 22);
      const x = cx + Math.cos(angle) * radius;
      const y = cy + Math.sin(angle) * radius;
      const size = randInt(90, 200);
      const delay = i * 30;
      setTimeout(() => {
        this.spawnBurst(emoji, {
          x, y, size,
          duration: 1800,
          animation: 'explode',
        });
      }, delay);
    }
  }

  /**
   * ذرات کوچک درخشنده
   */
  particles({ count = 24, x, y, color = '#b6ff3a' } = {}) {
    const cx = x ?? rand(20, 80);
    const cy = y ?? rand(30, 70);
    for (let i = 0; i < count; i++) {
      const p = document.createElement('div');
      p.className = 'particle';
      p.style.left = `${cx}%`;
      p.style.top = `${cy}%`;
      p.style.background = color;
      p.style.color = color;
      const angle = Math.random() * Math.PI * 2;
      const dist = rand(40, 180);
      p.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
      p.style.setProperty('--dy', `${Math.sin(angle) * dist}px`);
      p.style.animationDuration = `${rand(700, 1400)}ms`;
      this.layer.appendChild(p);
      setTimeout(() => p.remove(), 1600);
    }
  }

  /**
   * موج ضربه
   */
  shockwave(x, y, color = '#b6ff3a') {
    const w = document.createElement('div');
    w.className = 'shockwave';
    w.style.left = `${x}%`;
    w.style.top = `${y}%`;
    w.style.width = '120px';
    w.style.height = '120px';
    w.style.borderColor = color;
    this.layer.appendChild(w);
    setTimeout(() => w.remove(), 1000);
  }

  /**
   * دود / باد
   */
  puffs({ count = 8, x, y } = {}) {
    const cx = x ?? 50;
    const cy = y ?? 50;
    for (let i = 0; i < count; i++) {
      const p = document.createElement('div');
      p.className = 'fart-puff';
      p.style.left = `${cx + rand(-6, 6)}%`;
      p.style.top = `${cy + rand(-6, 6)}%`;
      p.style.setProperty('--dx', `${rand(-80, 80)}px`);
      p.style.setProperty('--dy', `${rand(-160, -60)}px`);
      p.style.animationDuration = `${rand(1100, 1800)}ms`;
      this.layer.appendChild(p);
      setTimeout(() => p.remove(), 2000);
    }
  }

  /**
   * ستاره‌های کوچک درخشان
   */
  sparkles({ count = 10, x, y, emoji = '✨' } = {}) {
    const cx = x ?? 50;
    const cy = y ?? 50;
    for (let i = 0; i < count; i++) {
      const s = document.createElement('div');
      s.className = 'sparkle';
      s.textContent = emoji;
      s.style.left = `${cx + rand(-10, 10)}%`;
      s.style.top = `${cy + rand(-10, 10)}%`;
      s.style.fontSize = `${rand(14, 32)}px`;
      s.style.animationDelay = `${i * 40}ms`;
      this.layer.appendChild(s);
      setTimeout(() => s.remove(), 1400);
    }
  }

  /**
   * کاغذ رنگی
   */
  confetti({ count = 40, colors = ['#b6ff3a', '#ff2e88', '#38e8ff', '#ffb020'] } = {}) {
    for (let i = 0; i < count; i++) {
      const c = document.createElement('div');
      c.className = 'confetti';
      c.style.left = `${rand(0, 100)}%`;
      c.style.top = `${rand(10, 30)}%`;
      c.style.background = pick(colors);
      c.style.setProperty('--dx', `${rand(-100, 100)}px`);
      c.style.setProperty('--dy', `${rand(60, 100)}vh`);
      c.style.setProperty('--rot', `${rand(360, 1440)}deg`);
      c.style.animationDuration = `${rand(1800, 3200)}ms`;
      this.layer.appendChild(c);
      setTimeout(() => c.remove(), 3500);
    }
  }
}
