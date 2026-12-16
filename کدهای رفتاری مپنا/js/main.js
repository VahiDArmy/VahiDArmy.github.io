import { qs, qsa, on, toPersianDigits, wait } from './utils.js';
import { GlitchManager } from './glitch.js';
import { EffectsManager } from './effects.js';
import { SceneManager } from './scenes.js';

// ============================================================
// متن‌های چهار ماده (کوتاه، ساده، در همین صفحه)
// ============================================================
const META = {
  1: {
    code: 'ماده ۰۱',
    badge: 'مجاز',
    danger: false,
    title: 'داخل غرفه، درب بسته',
    body:
      'عامل داخل غرفه‌ست و درب بسته. گوز می‌زنه. صداش میاد بیرون، ولی ناظر ' +
      'مشکلی نداره — چون جای گوزیدن همینه. توالت برای همین ساخته شده.',
    warning: null,
    quote: '«توالت برای همین ساخته شده.»',
    chaos: 0,
  },
  2: {
    code: 'ماده ۰۲',
    badge: 'مجاز',
    danger: false,
    title: 'ورود به غرفه، درب نیمه‌باز',
    body:
      'عامل رفته تو غرفه ولی فرصت نکرده درب رو کامل ببنده. همون لحظه گوز می‌زنه. ' +
      'برای ناظر فرقی با مادهٔ قبل نداره — چون نیت معلومه: داره می‌ره دستشویی.',
    warning: null,
    quote: '«نیت مهم‌تر از دربه.»',
    chaos: 5,
  },
  3: {
    code: 'ماده ۰۳',
    badge: 'مجاز',
    danger: false,
    title: 'توی هال، به سمت غرفه',
    body:
      'عامل توی هال‌ئه و داره می‌ره طرف غرفه. وسط راه گوز می‌زنه. ' +
      'چون مسیرش معلومه، ناظر می‌فهمه داره می‌ره دستشویی. پس بازم اوکیه.',
    warning: null,
    quote: '«مسیر، خودش یه استدلاله.»',
    chaos: 10,
  },
  4: {
    code: 'ماده ۰۴',
    badge: 'مجاز (با شرط)',
    danger: false,
    title: 'توی اتاق، به سمت دستشویی',
    body:
      'عامل توی اتاق کارشه، بلند شده بره دستشویی. توی راه گوز می‌زنه. ' +
      'ناظر از حرکتش می‌فهمه کجا می‌ره. پس این هم اوکیه.',
    warning:
      'اگه همین‌جا بشینه و بی‌دلیل گوز بزنه — بدون اینکه بلند شده باشه — ' +
      'اون دیگه عادی‌سازی و آشوبه. دکمهٔ «بدون نیت» پایین رو بزن تا ببینی.',
    quote: '«نیت باید تو حرکت دیده بشه، نه فقط تو دل.»',
    chaos: 20,
  },
};

// ============================================================
// Boot
// ============================================================
async function boot() {
  const glitch = new GlitchManager();
  const viewport = qs('#scene-viewport');
  const effects = new EffectsManager(viewport);

  const scene = new SceneManager({
    glitchManager: glitch,
    effectsManager: effects,
    onStateChange: (n) => updateInfoPanel(n),
  });

  wireTabs(scene);
  wireControls(scene);
  wireKeyboard(scene, effects);

  // شروع روی ماده ۱ بدون گلیچ اولیه
  updateInfoPanel(1);
  await scene.goToState(1, { withGlitch: false });
}

// ============================================================
// تب‌های ماده‌ها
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
// کنترل‌ها
// ============================================================
function wireControls(scene) {
  const btnPrev = qs('#btn-prev');
  const btnNext = qs('#btn-next');
  const btnFart = qs('#btn-fart');
  const btnChaos = qs('#btn-chaos');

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

  on(btnChaos, 'click', async () => {
    if (scene.busy) return;
    await scene.triggerChaos();
    // بعد از آشوب، پنل هشدار را نمایش بده
    updateChaosOverlay();
  });
}

// ============================================================
// پنل توضیح
// ============================================================
function updateInfoPanel(n) {
  const meta = META[n];
  if (!meta) return;

  const codeEl = qs('#info-code');
  const badgeEl = qs('#info-badge');
  const titleEl = qs('#info-title');
  const bodyEl = qs('#info-body');
  const quoteEl = qs('#info-quote');
  const warningEl = qs('#info-warning');
  const chaosValEl = qs('#chaos-value');
  const chaosFillEl = qs('#chaos-fill');

  codeEl.textContent = meta.code;
  badgeEl.textContent = meta.badge;
  badgeEl.classList.toggle('danger', meta.danger);

  titleEl.textContent = meta.title;
  bodyEl.textContent = meta.body;
  quoteEl.textContent = meta.quote;

  if (meta.warning) {
    warningEl.textContent = meta.warning;
    warningEl.classList.remove('hidden');
  } else {
    warningEl.classList.add('hidden');
  }

  chaosValEl.textContent = `${toPersianDigits(meta.chaos)}٪`;
  chaosFillEl.style.width = `${meta.chaos}%`;

  // گلیچ کوتاه روی عنوان
  titleEl.classList.remove('glitch-hard');
  void titleEl.offsetWidth;
  titleEl.classList.add('glitch-hard');
}

function updateChaosOverlay() {
  const chaosValEl = qs('#chaos-value');
  const chaosFillEl = qs('#chaos-fill');
  const badgeEl = qs('#info-badge');
  const warningEl = qs('#info-warning');

  chaosValEl.textContent = '۱۰۰٪';
  chaosFillEl.style.width = '100%';

  badgeEl.textContent = 'آشوب / ممنوع';
  badgeEl.classList.add('danger');

  warningEl.textContent =
    'این همون حالتیه که بدون قصد و مسیر، نشسته و گوز زده. عادی‌سازی = آشوب.';
  warningEl.classList.remove('hidden');
}

// ============================================================
// کیبورد: G برای گوز، ← → برای ماده‌ها
// ============================================================
function wireKeyboard(scene, effects) {
  on(document, 'keydown', async (e) => {
    const t = e.target;
    if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA') return;

    const key = e.key.toLowerCase();

    if (key === 'g') {
      // گوز در محل عامل فعلی
      const op = scene.operator;
      scene.operator.fart();
      effects.fartAt(op.x + (Math.random() - 0.5) * 3, op.y + 1, { intensity: 0.9 });
      return;
    }

    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      if (scene.busy) return;
      const dir = e.key === 'ArrowLeft' ? -1 : 1;
      let n = scene.currentState + dir;
      if (n < 1) n = 4;
      if (n > 4) n = 1;
      syncTabs(n);
      await scene.goToState(n);
    }
  });
}

document.addEventListener('DOMContentLoaded', boot);
