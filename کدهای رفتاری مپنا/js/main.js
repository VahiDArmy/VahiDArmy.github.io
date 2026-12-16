import { qs, qsa, on, toPersianDigits, wait } from './utils.js';
import { GlitchManager } from './glitch.js';
import { EmojiManager } from './emojis.js';
import { SceneManager } from './scenes.js';

// ============================================================
// متن‌های هر حالت (ساده و خودی)
// ============================================================
const META = {
  1: {
    title: 'داخل غرفه، درب بسته',
    body:
      'عامل داخل غرفه‌ست و درب بسته. گوز می‌زنه. صداش میاد بیرون، ولی ناظر ' +
      'هیچ مشکلی نداره — چون جای گوزیدن همینه. توالت برای همین ساخته شده.',
    quote: '«توالت برای همین ساخته شده.»',
    chaos: 0,
    warning: null,
  },
  2: {
    title: 'ورود به غرفه، درب نیمه‌باز',
    body:
      'عامل رفته تو غرفه ولی فرصت نکرده درب رو کامل ببنده. همون لحظه گوز می‌زنه. ' +
      'برای ناظر فرقی با حالت قبل نداره — چون نیت معلومه: داره می‌ره دستشویی.',
    quote: '«نیت مهم‌تر از دربه.»',
    chaos: 5,
    warning: null,
  },
  3: {
    title: 'توی هال، به سمت غرفه',
    body:
      'عامل توی هال‌ئه و داره می‌ره طرف غرفه. وسط راه گوز می‌زنه. ' +
      'چون مسیرش معلومه، ناظر می‌فهمه داره می‌ره دستشویی. پس بازم اوکیه.',
    quote: '«مسیر، خودش یه استدلاله.»',
    chaos: 10,
    warning: null,
  },
  4: {
    title: 'توی اتاق، به سمت دستشویی',
    body:
      'عامل توی اتاق کارشه، بلند شده بره دستشویی. توی راه گوز می‌زنه. ' +
      'ناظر از حرکتش می‌فهمه کجا می‌ره. پس این هم اوکیه.',
    quote: '«نیت باید دیده بشه، نه فقط تو دل.»',
    chaos: 20,
    warning:
      'ولی اگه همین‌جا بشینه و بی‌دلیل گوز بزنه — بدون اینکه بلند شده باشه — ' +
      'اون دیگه عادی‌سازی و آشوبه. اون‌وقت chaos می‌شه.',
  },
};

// ============================================================
// Boot
// ============================================================
async function boot() {
  const glitch = new GlitchManager();
  const emoji = new EmojiManager();

  const scene = new SceneManager({
    emojiManager: emoji,
    glitchManager: glitch,
    onStateChange: (n) => updateInfoPanel(n),
  });

  // تب‌ها
  wireTabs(scene);
  // کنترل‌ها
  wireControls(scene);
  // پنل اطلاعات
  updateInfoPanel(1);
  // کیبورد
  wireKeyboard(emoji);
  // شروع در حالت ۱
  await scene.goToState(1);
}

// ============================================================
// تب‌های حالت
// ============================================================
function wireTabs(scene) {
  const tabs = qsa('.state-tab');
  tabs.forEach((tab) => {
    tab.addEventListener('click', async () => {
      if (scene.busy) return;
      const n = parseInt(tab.dataset.state, 10);
      if (!n || n === scene.currentState) return;

      syncTabs(n);
      await scene.goToState(n);
    });
  });
}

function syncTabs(n) {
  qsa('.state-tab').forEach((t) => {
    const active = parseInt(t.dataset.state, 10) === n;
    t.classList.toggle('is-active', active);
    t.setAttribute('aria-selected', String(active));
  });
}

// ============================================================
// کنترل‌های پایین
// ============================================================
function wireControls(scene) {
  const btnPrev = qs('#btn-prev');
  const btnNext = qs('#btn-next');
  const btnFart = qs('#btn-fart');

  on(btnPrev, 'click', async () => {
    if (scene.busy) return;
    const n = scene.currentState === 1 ? 4 : scene.currentState - 1;
    syncTabs(n);
    await scene.goToState(n);
  });

  on(btnNext, 'click', async () => {
    if (scene.busy) return;
    const n = scene.currentState === 4 ? 1 : scene.currentState + 1;
    syncTabs(n);
    await scene.goToState(n);
  });

  on(btnFart, 'click', async () => {
    if (scene.busy) return;
    await scene.triggerFart();
  });
}

// ============================================================
// پنل اطلاعات
// ============================================================
function updateInfoPanel(n) {
  const meta = META[n];
  if (!meta) return;

  const titleEl = qs('#info-title');
  const bodyEl = qs('#info-body');
  const quoteEl = qs('#info-quote');
  const warningEl = qs('#info-warning');
  const chaosValEl = qs('#chaos-value');
  const chaosFillEl = qs('#chaos-fill');

  titleEl.textContent = meta.title;
  bodyEl.textContent = meta.body;
  quoteEl.textContent = meta.quote;

  // هشدار آشوب (فقط حالت ۴)
  if (meta.warning) {
    warningEl.textContent = meta.warning;
    warningEl.classList.remove('hidden');
  } else {
    warningEl.classList.add('hidden');
  }

  // متر آشوب
  chaosValEl.textContent = `${toPersianDigits(meta.chaos)}٪`;
  chaosFillEl.style.width = `${meta.chaos}%`;

  // گلیچ کوتاه روی عنوان
  titleEl.classList.remove('glitch-hard');
  void titleEl.offsetWidth;
  titleEl.classList.add('glitch-hard');
}

// ============================================================
// کیبورد: کلید G برای گوز تصادفی
// ============================================================
function wireKeyboard(emoji) {
  on(document, 'keydown', (e) => {
    if (e.key.toLowerCase() !== 'g') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA') return;

    const x = Math.random() * 80 + 10;
    const y = Math.random() * 70 + 20;
    emoji.burstSet('state1', { count: 4, center: { x, y }, spread: 10 });
    emoji.puffs({ count: 6, x, y });
    emoji.particles({ count: 12, x, y });
  });
}

document.addEventListener('DOMContentLoaded', boot);
