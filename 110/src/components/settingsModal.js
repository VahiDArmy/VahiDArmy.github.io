import {
  getToken,
  setToken,
  getOpenRouterKey,
  setOpenRouterKey,
  getOpenRouterModel,
  setOpenRouterModel,
  getGeminiKey,
  setGeminiKey,
  getGeminiModel,
  setGeminiModel,
  getAIProvider,
  setAIProvider,
  getFontScale,
  setFontScale
} from '../data/quran.js';

let modalEl = null;

function buildModal() {
  const backdrop = document.createElement('div');
  backdrop.className = 'q-modal-backdrop';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute('aria-label', 'تنظیمات قرآن');

  backdrop.innerHTML = `
    <div class="q-modal">
      <div class="q-modal-head">
        <div class="q-modal-title">تنظیمات قرآن</div>
        <button type="button" class="q-modal-close" data-close aria-label="بستن">×</button>
      </div>

      <div class="q-field">
        <label for="setGhToken">توکن گیت‌هاب (GitHub PAT)</label>
        <input id="setGhToken" type="password" placeholder="github_pat_..." autocomplete="off" />
        <div class="q-hint">برای ذخیره «آخرین آیه» و «معانی کلمات» در مخزن <span dir="ltr">vahidarmy.github.io</span> (مسیر <span dir="ltr">110/</span>). دسترسی Contents: Read and write کافی است.</div>
        <div class="q-field-row">
          <button type="button" class="tok-btn" data-clear-gh>حذف توکن گیت‌هاب</button>
        </div>
      </div>

      <div class="q-field">
        <label>سرویس‌دهنده هوش مصنوعی</label>
        <div class="q-provider-seg" data-provider-seg>
          <button type="button" data-provider="openrouter">OpenRouter</button>
          <button type="button" data-provider="gemini">Google Gemini</button>
        </div>
        <div class="q-hint">مشخص می‌کند هنگام تولید معانی کدام سرویس استفاده شود. لیست مدل‌های هر سرویس از پنجره «مدیریت مدل‌ها» کنار هر آیه قابل دریافت است.</div>
      </div>

      <div class="q-field">
        <label for="setOrKey">کلید OpenRouter API</label>
        <input id="setOrKey" type="password" placeholder="sk-or-..." autocomplete="off" />
        <div class="q-hint">برای تولید معانی کلمه‌به‌کلمه (آیه‌به‌آیه) استفاده می‌شود.</div>
        <div class="q-field-row">
          <button type="button" class="tok-btn" data-clear-or>حذف کلید OpenRouter</button>
        </div>
      </div>

      <div class="q-field">
        <label for="setOrModel">مدل OpenRouter</label>
        <input id="setOrModel" type="text" dir="ltr" placeholder="openrouter/free" autocomplete="off" />
        <div class="q-hint">پیشنهاد برای پلن رایگان: <span dir="ltr">openrouter/free</span> (به‌صورت خودکار از مدل‌های رایگان موجود انتخاب می‌کند).</div>
      </div>

      <div class="q-field">
        <label for="setGeminiKey">کلید Google Gemini API</label>
        <input id="setGeminiKey" type="password" placeholder="AIza..." autocomplete="off" />
        <div class="q-hint">از <span dir="ltr">aistudio.google.com</span> دریافت کنید. برای تولید معانی مستقیماً از سرویس Google (بدون واسطه OpenRouter).</div>
        <div class="q-field-row">
          <button type="button" class="tok-btn" data-clear-gemini>حذف کلید Gemini</button>
        </div>
      </div>

      <div class="q-field">
        <label for="setGeminiModel">مدل Google Gemini</label>
        <input id="setGeminiModel" type="text" dir="ltr" placeholder="gemini-2.5-flash" autocomplete="off" />
        <div class="q-hint">مثلاً <span dir="ltr">gemini-2.5-flash</span> یا <span dir="ltr">gemini-2.0-flash</span>. لیست کامل مدل‌های موجود از پنجره «مدیریت مدل‌ها» → تب Google Gemini قابل دریافت است.</div>
      </div>

      <div class="q-field">
        <label>اندازه متن</label>
        <div class="q-font-row">
          <button type="button" class="q-fs-btn" data-scale="-1">−</button>
          <span class="q-font-val" data-scale-val>100%</span>
          <button type="button" class="q-fs-btn" data-scale="1">+</button>
          <button type="button" class="tok-btn" data-scale-reset style="margin-right:auto;">بازنشانی</button>
        </div>
      </div>

      <div class="q-modal-actions">
        <button type="button" class="q-btn-primary" data-save>ذخیره و بستن</button>
      </div>
    </div>`;

  document.body.appendChild(backdrop);
  return backdrop;
}

function syncProviderButtons() {
  if (!modalEl) return;
  const current = getAIProvider();
  modalEl.querySelectorAll('[data-provider]').forEach(b => {
    b.classList.toggle('on', b.dataset.provider === current);
  });
}

function populate() {
  if (!modalEl) return;
  const ghIn = modalEl.querySelector('#setGhToken');
  const orIn = modalEl.querySelector('#setOrKey');
  const modelIn = modalEl.querySelector('#setOrModel');
  const gemIn = modalEl.querySelector('#setGeminiKey');
  const gemModelIn = modalEl.querySelector('#setGeminiModel');
  const scaleVal = modalEl.querySelector('[data-scale-val]');

  const hasGh = !!getToken();
  const hasOr = !!getOpenRouterKey();
  const hasGem = !!getGeminiKey();

  ghIn.value = '';
  ghIn.placeholder = hasGh ? 'ذخیره شده — برای تغییر مقدار جدید وارد کنید' : 'github_pat_...';

  orIn.value = '';
  orIn.placeholder = hasOr ? 'ذخیره شده — برای تغییر مقدار جدید وارد کنید' : 'sk-or-...';

  gemIn.value = '';
  gemIn.placeholder = hasGem ? 'ذخیره شده — برای تغییر مقدار جدید وارد کنید' : 'AIza...';

  modelIn.value = getOpenRouterModel();
  gemModelIn.value = getGeminiModel();
  scaleVal.textContent = Math.round(getFontScale() * 100) + '%';

  syncProviderButtons();
}

export function openSettingsModal() {
  if (!modalEl) modalEl = buildModal();
  populate();
  modalEl.classList.add('on');
}

export function closeSettingsModal() {
  if (modalEl) modalEl.classList.remove('on');
}

function applyScaleToOpenReader() {
  const wrap = document.querySelector('.q-wrap');
  if (wrap) wrap.style.setProperty('--q-scale', getFontScale());
}

export function initSettingsModal() {
  if (!modalEl) modalEl = buildModal();

  modalEl.addEventListener('click', (e) => {
    if (e.target === modalEl) {
      closeSettingsModal();
      return;
    }

    if (e.target.closest('[data-close]')) {
      closeSettingsModal();
      return;
    }

    const provBtn = e.target.closest('[data-provider]');
    if (provBtn) {
      modalEl.querySelectorAll('[data-provider]').forEach(b => {
        b.classList.toggle('on', b === provBtn);
      });
      return;
    }

    if (e.target.closest('[data-clear-gh]')) {
      setToken('');
      populate();
      window.dispatchEvent(new CustomEvent('quran:settings-changed'));
      return;
    }

    if (e.target.closest('[data-clear-or]')) {
      setOpenRouterKey('');
      populate();
      window.dispatchEvent(new CustomEvent('quran:settings-changed'));
      return;
    }

    if (e.target.closest('[data-clear-gemini]')) {
      setGeminiKey('');
      populate();
      window.dispatchEvent(new CustomEvent('quran:settings-changed'));
      return;
    }

    const scaleBtn = e.target.closest('[data-scale]');
    if (scaleBtn) {
      const dir = Number(scaleBtn.dataset.scale);
      const next = setFontScale(getFontScale() + dir * 0.08);
      const val = modalEl.querySelector('[data-scale-val]');
      if (val) val.textContent = Math.round(next * 100) + '%';
      applyScaleToOpenReader();
      window.dispatchEvent(new CustomEvent('quran:settings-changed'));
      return;
    }

    if (e.target.closest('[data-scale-reset]')) {
      setFontScale(1);
      const val = modalEl.querySelector('[data-scale-val]');
      if (val) val.textContent = '100%';
      applyScaleToOpenReader();
      window.dispatchEvent(new CustomEvent('quran:settings-changed'));
      return;
    }

    if (e.target.closest('[data-save]')) {
      const ghIn = modalEl.querySelector('#setGhToken');
      const orIn = modalEl.querySelector('#setOrKey');
      const modelIn = modalEl.querySelector('#setOrModel');
      const gemIn = modalEl.querySelector('#setGeminiKey');
      const gemModelIn = modalEl.querySelector('#setGeminiModel');
      const chosenProvider = (modalEl.querySelector('[data-provider].on') || {}).dataset
        ? modalEl.querySelector('[data-provider].on').dataset.provider
        : 'openrouter';

      if (ghIn.value && ghIn.value.trim()) setToken(ghIn.value.trim());
      if (orIn.value && orIn.value.trim()) setOpenRouterKey(orIn.value.trim());
      if (modelIn.value && modelIn.value.trim()) setOpenRouterModel(modelIn.value.trim());
      if (gemIn.value && gemIn.value.trim()) setGeminiKey(gemIn.value.trim());
      if (gemModelIn.value && gemModelIn.value.trim()) setGeminiModel(gemModelIn.value.trim());
      setAIProvider(chosenProvider);

      closeSettingsModal();
      window.dispatchEvent(new CustomEvent('quran:settings-changed'));
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modalEl && modalEl.classList.contains('on')) {
      closeSettingsModal();
    }
  });

  const navBtn = document.getElementById('navSettingsBtn');
  if (navBtn) {
    navBtn.addEventListener('click', () => {
      if (location.hash.startsWith('#/quran')) openSettingsModal();
    });
  }

  window.addEventListener('route:change', () => {
    if (!location.hash.startsWith('#/quran')) closeSettingsModal();
  });
}
