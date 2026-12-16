// ============================================================================
// main.js — Bootstrap
// ============================================================================

import {
  qs, qsa, on, wait, animateCount, toPersianDigits,
} from './utils.js';
import { GlitchManager } from './glitch.js';
import { EmojiManager } from './emojis.js';
import { SceneManager } from './scenes.js';
import { TransitionManager } from './transitions.js';
import { renderPrinciples, PRINCIPLES } from './principles.js';
import { ChaosManager } from './chaos.js';

// ============================================================================
// متادیتای حالات (برای پنل اطلاعات)
// ============================================================================
const STATE_META = {
  1: {
    title: 'حالت ۱ — درون غرفه، درب بسته',
    body:
      'عمل‌کننده داخل غرفه است و درب کامل بسته است. ناظر در کوریدور صدا را می‌شنود ' +
      'و متوجه می‌شود. هیچ چیز غیرعادی نیست: چون عمل در فضای مختص و مشروع رخ می‌دهد، ' +
      'بار اجتماعی صدا خنثی می‌شود.',
    quote: '«اگر درب بسته است، جهان بیرون دیگر مسئلهٔ تو نیست.»',
    meters: { place: 100, intent: 100, normalize: 0, chaos: 0 },
    emojis: ['💨', '✅', '😌'],
  },
  2: {
    title: 'حالت ۲ — ورود به غرفه، درب نیمه‌باز',
    body:
      'فرد به داخل غرفه رفته اما فرصت بستن کامل درب را نداشته. در حال بستن درب عمل ' +
      'را انجام می‌دهد. از منظر هنجاری، تفاوتی با حالت ۱ ندارد: نقص جزئی در مرز فیزیکی، ' +
      'مشروعیت را نقض نمی‌کند.',
    quote: '«نیت، جای دربِ نیمه‌باز را می‌گیرد.»',
    meters: { place: 90, intent: 90, normalize: 0, chaos: 5 },
    emojis: ['💨', '🙉', '🚪'],
  },
  3: {
    title: 'حالت ۳ — در مسیر غرفه، در کوریدور',
    body:
      'فرد در کوریدور و در حال حرکت به سمت غرفه است و در همان مسیر عمل را انجام ' +
      'می‌دهد. با قبول تفاوت جزئی در عمل، نتیجه همان است: مسیرِ قابل استنباط، ' +
      'عمل را در پوشش نیت سرویس‌محور قرار می‌دهد.',
    quote: '«مسیر، خودش یک استدلال است.»',
    meters: { place: 70, intent: 85, normalize: 5, chaos: 10 },
    emojis: ['💨', '🚶', '🧭'],
  },
  4: {
    title: 'حالت ۴ — در مسیر سرویس، در محیط اداری',
    body:
      'هر دو فرد بیرون کوریدور، در محیط اداری هستند. فرد عمل‌کننده نیت رفتن به ' +
      'دستشویی می‌کند و در مسیر، عمل را انجام می‌دهد. از نظر منطقی و هنجاری، تفاوتی ' +
      'با حالات قبل ندارد؛ چون نیت از حرکت قابل استنباط است. اما اگر بدون قصد و ' +
      'بدون مسیر باشد، عادی‌سازی رخ می‌دهد و آشوب آغاز می‌شود.',
    quote: '«نیت باید در صحنه دیده شود، نه فقط در دل.»',
    meters: { place: 40, intent: 75, normalize: 15, chaos: 20 },
    emojis: ['💨', '🚶', '📋', '👀'],
  },
};

// ============================================================================
// Boot
// ============================================================================
async function boot() {
  // Managers
  const glitch = new GlitchManager();
  const emoji = new EmojiManager();
  const transitions = new TransitionManager({
    emojiManager: emoji,
    glitchManager: glitch,
  });

  let scene;
  scene = new SceneManager({
    emojiManager: emoji,
    glitchManager: glitch,
    onStateChange: (n) => updateInfoPanel(n),
  });

  new ChaosManager({ emojiManager: emoji, glitchManager: glitch, sceneManager: scene });

  // رندر اصول
  renderPrinciples();

  // انیمیشن شمارنده‌های هیرو
  animateHeroStats();

  // راه‌اندازی تعاملات
  wireStateTabs(scene, transitions);
  wireSceneControls(scene, transitions);
  wirePrincipleAnalytics();

  // شروع در حالت ۱
  await scene.goToState(1, { triggerTransition: false });
  updateInfoPanel(1);

  // easter egg: کلید G برای گوز تصادفی
  on(document, 'keydown', async (e) => {
    if (e.key.toLowerCase() === 'g' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const target = e.target;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return;
      const x = Math.random() * 80 + 10;
      const y = Math.random() * 70 + 20;
      emoji.burstSet('fart', { count: 4, center: { x, y }, spread: 10 });
      emoji.puffs({ count: 6, x, y });
      emoji.particles({ count: 12, x, y });
    }
  });

  // پخش افکت‌های ambient هر چند ثانیه
  startAmbientFx(emoji);
}

// ============================================================================
// هیرو: شمارنده‌ها
// ============================================================================
function animateHeroStats() {
  const nodes = qsa('.stat-num');
  nodes.forEach((n) => {
    const target = parseInt(n.dataset.count, 10) || 0;
    animateCount(n, target, {
      duration: 1600,
      formatter: (v) => toPersianDigits(v),
    });
  });
}

// ============================================================================
// Tabs کنترل حالت‌ها
// ============================================================================
function wireStateTabs(scene, transitions) {
  const tabs = qsa('.state-tab');
  tabs.forEach((tab) => {
    tab.addEventListener('click', async () => {
      if (scene.busy) return;
      const n = parseInt(tab.dataset.state, 10);
      if (!n || n === scene.currentState) return;

      tabs.forEach((t) => {
        t.classList.remove('is-active');
        t.setAttribute('aria-selected', 'false');
      });
      tab.classList.add('is-active');
      tab.setAttribute('aria-selected', 'true');

      await transitions.play(n);
      await scene.goToState(n, { triggerTransition: true });
    });
  });
}

// ============================================================================
// کنترل‌های پایین (قبل/بعد/گوز)
// ============================================================================
function wireSceneControls(scene, transitions) {
  const btnPrev = qs('#btn-prev');
  const btnNext = qs('#btn-next');
  const btnFart = qs('#btn-trigger-fart');

  const syncTabs = (n) => {
    qsa('.state-tab').forEach((t) => {
      const active = parseInt(t.dataset.state, 10) === n;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', String(active));
    });
  };

  on(btnPrev, 'click', async () => {
    if (scene.busy) return;
    const n = scene.currentState === 1 ? 4 : scene.currentState - 1;
    syncTabs(n);
    await transitions.play(n);
    await scene.goToState(n, { triggerTransition: true });
  });

  on(btnNext, 'click', async () => {
    if (scene.busy) return;
    const n = scene.currentState === 4 ? 1 : scene.currentState + 1;
    syncTabs(n);
    await transitions.play(n);
    await scene.goToState(n, { triggerTransition: true });
  });

  on(btnFart, 'click', async () => {
    if (scene.busy) return;
    await scene.triggerFart();
  });
}

// ============================================================================
// پنل اطلاعاتی کنار صحنه
// ============================================================================
function updateInfoPanel(n) {
  const meta = STATE_META[n];
  if (!meta) return;

  const titleEl = qs('#info-title');
  const bodyEl = qs('#info-body');
  const quoteEl = qs('#info-quote');
  const emojiRow = qs('#info-emoji-row');

  titleEl.textContent = meta.title;
  bodyEl.textContent = meta.body;
  quoteEl.textContent = meta.quote;

  // مترها
  const meters = qsa('[data-meter]');
  meters.forEach((m) => {
    const key = m.dataset.meter;
    const val = meta.meters[key] ?? 0;
    m.style.setProperty('--v', `${val}%`);
    m.classList.toggle('danger', key === 'chaos' && val > 30);
  });

  // ایموجی‌های ردیف
  emojiRow.innerHTML = '';
  meta.emojis.forEach((e, i) => {
    const span = document.createElement('span');
    span.textContent = e;
    span.style.animationDelay = `${i * 80}ms`;
    emojiRow.appendChild(span);
  });

  // افکت glitch کوتاه روی عنوان
  titleEl.classList.remove('glitch-hard');
  void titleEl.offsetWidth;
  titleEl.classList.add('glitch-hard');
}

// ============================================================================
// ردیابی تعامل با کارت اصول (برای سرگرمی)
// ============================================================================
function wirePrincipleAnalytics() {
  // فقط یک شمارنده در کنسول
  let opened = 0;
  qsa('.principle-card').forEach((card) => {
    card.addEventListener('click', () => {
      if (card.classList.contains('is-expanded')) {
        opened++;
        if (opened === PRINCIPLES.length) {
          console.log('%c✅ همهٔ اصول خوانده شد. شما رسماً یک F.A.R.T. Certified Analyst هستید.', 'color:#b6ff3a;font-weight:bold;');
        }
      }
    });
  });
}

// ============================================================================
// افکت‌های ambient
// ============================================================================
function startAmbientFx(emoji) {
  // هر چند ثانیه یک ذره یا دود کوچک در پس‌زمینه
  setInterval(() => {
    if (document.hidden) return;
    // احتمال ۳۰٪ فقط
    if (Math.random() > 0.3) return;
    emoji.puffs({ count: 2, x: Math.random() * 100, y: 90 });
  }, 5000);

  // گاهی یک ذره کوچک در اطراف صفحه
  setInterval(() => {
    if (document.hidden) return;
    if (Math.random() > 0.4) return;
    emoji.particles({
      count: 4,
      x: Math.random() * 100,
      y: Math.random() * 100,
      color: Math.random() > 0.5 ? '#b6ff3a' : '#38e8ff',
    });
  }, 7000);
}

// ============================================================================
// شروع
// ============================================================================
document.addEventListener('DOMContentLoaded', boot);

// در صورت خطای ماژول، حداقل پیام کنسول
window.addEventListener('error', (e) => {
  console.error('%c⚠️ F.A.R.T. runtime error:', 'color:#ff3d3d;font-weight:bold;', e.message);
});
