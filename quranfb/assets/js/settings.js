/**
 * settings.js — preferences, API key, Supabase overrides, local data.
 */
import { store } from './store.js';
import { openSheet, closeSheet, openDialog } from './sheet.js';
import { openAdmin } from './admin.js';
import { wordCache, pendingQueue } from './cache.js';
import { checkConnection } from './supabase.js';
import { el, icon, faNum, toast, debounce, storage } from './utils.js';

export function openSettings() {
  const body = el('div', { class: 'stack' });

  /* ---------------- appearance ---------------- */
  const themeChoice = (value, label) => el('button', {
    class: 'theme-choice' + (store.get('theme') === value ? ' is-active' : ''),
    type: 'button',
    dataset: { theme: value },
    on: {
      click: (event) => {
        store.set({ theme: value });
        for (const button of body.querySelectorAll('.theme-choice')) {
          button.classList.toggle('is-active', button.dataset.theme === value);
        }
      },
    },
  },
  el('span', { class: `theme-choice__swatch theme-choice__swatch--${value}` }),
  el('span', { text: label }),
  );

  const scaleValue = el('output', { text: faNum(Math.round(store.get('scale') * 100)) + '٪' });
  const scale = el('input', {
    type: 'range', min: '85', max: '150', step: '5',
    value: String(Math.round(store.get('scale') * 100)),
    'aria-label': 'اندازهٔ متن',
    on: {
      input: (event) => {
        const percent = Number(event.target.value);
        scaleValue.textContent = faNum(percent) + '٪';
        store.set({ scale: percent / 100 });
      },
    },
  });

  const glossRow = settingRow(
    'نمایش معنای واژه‌ها زیر متن',
    'معنای تأییدشدهٔ هر واژه، کوچک زیر همان واژه نمایش داده می‌شود.',
    toggleControl(store.get('showGloss'), (value) => store.set({ showGloss: value })),
  );
  const translationRow = settingRow(
    'ترجمه به‌صورت پیش‌فرض باز باشد',
    'به‌طور پیش‌فرض ترجمهٔ فارسی هر آیه پنهان است.',
    toggleControl(store.get('showTranslation'), (value) => store.set({ showTranslation: value })),
  );

  body.append(el('section', { class: 'section' },
    el('div', { class: 'section__title' }, el('span', { class: 'dot' }), 'ظاهر و خواندن'),
    el('div', { class: 'theme-picker' },
      themeChoice('dark', 'شبانه'),
      themeChoice('light', 'روشن'),
    ),
    el('div', { class: 'field' },
      el('span', { class: 'field__label', text: 'اندازهٔ متن' }),
      el('div', { class: 'range-row' }, scale, scaleValue),
    ),
    glossRow,
    translationRow,
  ));

  /* ---------------- AI ---------------- */
  const keyInput = el('input', {
    class: 'input input--mono',
    type: 'password',
    value: store.get('apiKey') || '',
    placeholder: 'sk-or-v1-...',
    autocomplete: 'off',
    spellcheck: false,
    'aria-label': 'کلید API اوپن‌روتر',
  });

  const saveKey = debounce(() => {
    store.set({ apiKey: keyInput.value.trim() });
    updateKeyStatus();
  }, 400);

  keyInput.addEventListener('input', saveKey);

  const keyStatus = el('span', { class: 'key-status' });
  function updateKeyStatus() {
    const has = Boolean(store.get('apiKey'));
    keyStatus.className = 'key-status' + (has ? '' : ' key-status--missing');
    keyStatus.textContent = has ? 'کلید ثبت شده است (فقط در همین مرورگر).' : 'کلید ثبت نشده است.';
  }
  updateKeyStatus();

  const reasoning = el('select', {
    class: 'select',
    'aria-label': 'حالت استدلال',
    on: {
      change: (event) => store.set({ reasoningMode: event.target.value }),
    },
  },
  ...[
    ['off', 'خاموش'],
    ['auto', 'خودکار (برای مدل‌های استدلالی‌اجباری)'],
    ['low', 'کم'],
    ['medium', 'متوسط'],
    ['high', 'زیاد'],
  ].map(([value, label]) => el('option', { value, selected: store.get('reasoningMode') === value }, label)),
  );

  const activeModels = store.enabledModels().length;

  body.append(el('section', { class: 'section' },
    el('div', { class: 'section__title' }, el('span', { class: 'dot' }), 'هوش مصنوعی'),
    el('div', { class: 'field' },
      el('span', { class: 'field__label', text: 'کلید OpenRouter' }),
      el('div', { class: 'row' },
        keyInput,
        el('button', {
          class: 'btn btn--sm', type: 'button', 'aria-label': 'نمایش کلید',
          on: {
            click: (event) => {
              const showing = keyInput.type === 'text';
              keyInput.type = showing ? 'password' : 'text';
              event.currentTarget.replaceChildren(icon('eye'));
            },
          },
        }, icon('eye')),
      ),
      el('span', { class: 'field__hint' }, keyStatus,
        ' — کلید فقط در همین مرورگر ذخیره می‌شود و تنها به openrouter.ai فرستاده می‌شود. ',
        el('a', {
          class: 'link', href: 'https://openrouter.ai/keys', target: '_blank', rel: 'noreferrer noopener',
        }, 'ساخت کلید'),
      ),
    ),
    el('div', { class: 'field' },
      el('span', { class: 'field__label', text: 'حالت استدلال (reasoning)' }),
      reasoning,
      el('span', { class: 'field__hint', text: 'در حالت خودکار، به مدل‌هایی که استدلال برایشان اجباری است سطح متوسط داده می‌شود و برای بقیه سطح کم.' }),
    ),
    settingRow(
      'جایگزینی خودکار مدل',
      'اگر مدل اول خطا داد (۴۲۹ یا خطای سرور)، مدل بعدی فعال امتحان می‌شود.',
      toggleControl(store.get('autoFallback'), (value) => store.set({ autoFallback: value })),
    ),
    el('div', { class: 'row row--between' },
      el('span', { class: 'field__hint', text: `${faNum(activeModels)} مدل فعال` }),
      el('button', {
        class: 'btn btn--sm', type: 'button',
        on: { click: () => { closeSheet(); openAdmin(); } },
      }, icon('sparkles'), 'مدیریت مدل‌ها'),
    ),
  ));

  /* ---------------- supabase ---------------- */
  const urlInput = el('input', {
    class: 'input input--mono',
    type: 'text',
    value: store.get('supabaseUrl') || '',
    placeholder: 'https://xxxx.supabase.co',
    spellcheck: false,
    'aria-label': 'نشانی Supabase',
    on: { change: (event) => store.set({ supabaseUrl: event.target.value.trim() }) },
  });
  const sbKeyInput = el('input', {
    class: 'input input--mono',
    type: 'text',
    value: store.get('supabaseKey') || '',
    placeholder: 'publishable / anon key',
    spellcheck: false,
    'aria-label': 'کلید Supabase',
    on: { change: (event) => store.set({ supabaseKey: event.target.value.trim() }) },
  });

  const testResult = el('div', { class: 'field__hint' });
  const testBtn = el('button', {
    class: 'btn btn--sm', type: 'button',
    on: {
      click: async () => {
        testBtn.disabled = true;
        testResult.textContent = 'در حال بررسی…';
        const result = await checkConnection();
        testResult.textContent = result.message;
        testResult.style.color = result.ok ? 'var(--accent)' : 'var(--danger)';
        testBtn.disabled = false;
      },
    },
  }, icon('database'), 'بررسی اتصال');

  body.append(el('section', { class: 'section' },
    el('div', { class: 'section__title' }, el('span', { class: 'dot' }), 'پایگاه داده (Supabase)'),
    el('div', { class: 'field' },
      el('span', { class: 'field__label', text: 'نشانی پروژه (اختیاری)' }),
      urlInput,
    ),
    el('div', { class: 'field' },
      el('span', { class: 'field__label', text: 'کلید publishable (اختیاری)' }),
      sbKeyInput,
    ),
    el('div', { class: 'row' }, testBtn, testResult),
    el('div', { class: 'note-box' },
      'اگر خالی بماند، مقادیر پیش‌فرض پروژه استفاده می‌شود. جدول‌ها با پیشوند qrn_fb_ ساخته می‌شوند؛ برای ساخت آن‌ها فایل tools/schema.sql را در SQL Editor اجرا کنید.'),
  ));

  /* ---------------- data ---------------- */
  const savedCount = wordCache.totalWords();
  body.append(el('section', { class: 'section' },
    el('div', { class: 'section__title' }, el('span', { class: 'dot' }), 'داده‌های محلی'),
    el('div', { class: 'stat-grid' },
      el('div', { class: 'stat stat--accent' },
        el('span', { class: 'stat__value', text: faNum(savedCount) }),
        el('span', { class: 'stat__label', text: 'معنای ذخیره‌شده در این مرورگر' }),
      ),
      el('div', { class: 'stat stat--gold' },
        el('span', { class: 'stat__value', text: faNum(pendingQueue.count()) }),
        el('span', { class: 'stat__label', text: 'در انتظار تأیید' }),
      ),
    ),
    el('div', { class: 'row row--wrap' },
      el('button', {
        class: 'btn btn--sm', type: 'button',
        on: {
          click: async () => {
            const ok = await openDialog({
              title: 'پاک‌کردن حافظهٔ محلی',
              message: 'معناهای ذخیره‌شده در این مرورگر پاک می‌شوند (نسخهٔ سرور دست‌نخورده می‌ماند و با همگام‌سازی برمی‌گردد).',
              confirmLabel: 'پاک کن',
              danger: true,
            });
            if (!ok) return;
            wordCache.clearAll();
            toast('حافظهٔ محلی پاک شد.', { type: 'info' });
          },
        },
      }, icon('trash'), 'پاک‌کردن حافظهٔ محلی'),
      el('button', {
        class: 'btn btn--sm btn--danger', type: 'button',
        on: {
          click: async () => {
            const ok = await openDialog({
              title: 'بازنشانی تنظیمات',
              message: 'تنظیمات (از جمله کلید API و فهرست مدل‌ها) به حالت اولیه برمی‌گردد. ترجمه‌ها پاک نمی‌شوند.',
              confirmLabel: 'بازنشانی',
              danger: true,
            });
            if (!ok) return;
            storage.remove('qrn:settings:v1');
            window.location.reload();
          },
        },
      }, 'بازنشانی تنظیمات'),
    ),
  ));

  /* ---------------- shortcuts ---------------- */
  body.append(el('section', { class: 'section' },
    el('div', { class: 'section__title' }, el('span', { class: 'dot' }), 'میان‌بُرها'),
    el('ul', { class: 'help-list' },
      shortcut('T', 'نمایش یا پنهان‌کردن ترجمه'),
      shortcut('B', 'نشان‌ها'),
      shortcut('J / K', 'آیهٔ بعد / قبل'),
      shortcut('← / →', 'سورهٔ بعد / قبل'),
      shortcut('/', 'جستجوی نام سوره'),
      shortcut('Esc', 'بستن پنل‌ها'),
    ),
  ));

  openSheet({
    title: 'تنظیمات',
    sub: el('span', { text: 'ترجیحات خواندن، کلید هوش مصنوعی و داده‌ها' }),
    body,
    wide: true,
  });
}

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

function settingRow(title, description, control) {
  return el('div', { class: 'setting-row' },
    el('div', { class: 'setting-row__text' },
      el('strong', { text: title }),
      el('small', { text: description }),
    ),
    control,
  );
}

function toggleControl(initial, onChange) {
  const button = el('button', {
    class: 'switch',
    type: 'button',
    role: 'switch',
    'aria-checked': initial ? 'true' : 'false',
    'aria-label': 'تغییر وضعیت',
    on: {
      click: () => {
        const next = button.getAttribute('aria-checked') !== 'true';
        button.setAttribute('aria-checked', next ? 'true' : 'false');
        onChange(next);
      },
    },
  });
  return button;
}

function shortcut(keys, description) {
  return el('li', null,
    el('span', { class: 'kbd', text: keys }),
    el('span', { text: description }),
  );
}
