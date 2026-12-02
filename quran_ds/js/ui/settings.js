import { state } from '../state.js';
import { el, icon, replace } from '../utils/dom.js';
import { toFa } from '../utils/format.js';
import { updateSettings, THEMES } from './theme.js';
import { clearAll } from '../utils/storage.js';
import { sb, ensureSession } from '../supabase.js';
import { TABLES } from '../config.js';
import { toastSuccess, toastError } from './toast.js';
import { openAskModal } from './ask.js';

let activeModal = null;

export function openSettingsModal() {
  closeSettingsModal();

  const settings = state.get('settings');
  const keyValue = state.get('openrouterKey') || '';

  const themeSeg = buildSegmented(THEMES.map((t) => ({
    value: t,
    label: t === 'dark' ? 'تیره' : t === 'light' ? 'روشن' : 'کاغذی',
  })), settings.theme, (v) => updateSettings({ theme: v }));

  const arabicRange = buildRange({
    min: 22, max: 48, step: 1,
    value: settings.arabicSize,
    onInput: (v) => {
      updateSettings({ arabicSize: v });
      arabicPreview.style.fontSize = `${v}px`;
    },
  });

  const arabicPreview = el('div', {
    style: {
      fontFamily: 'var(--font-ar)',
      fontSize: `${settings.arabicSize}px`,
      lineHeight: '1.9',
      textAlign: 'center',
      padding: '14px 0 6px',
      color: 'var(--accent)',
    },
  }, 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ');

  const persianRange = buildRange({
    min: 12, max: 24, step: 1,
    value: settings.persianSize,
    onInput: (v) => updateSettings({ persianSize: v }),
  });

  const translationSwitch = buildSwitch(settings.translationVisible, (v) => updateSettings({ translationVisible: v }));
  const savedWordsSwitch = buildSwitch(settings.showSavedWords, (v) => updateSettings({ showSavedWords: v }));
  const ornamentsSwitch = buildSwitch(settings.showOrnaments, (v) => updateSettings({ showOrnaments: v }));

  const keyInput = el('input', {
    type: 'password',
    class: 'input',
    placeholder: 'sk-or-v1-...',
    value: keyValue,
    autocomplete: 'off',
    spellcheck: 'false',
    dir: 'ltr',
    style: { textAlign: 'left', fontFamily: 'var(--font-mono)', fontSize: '12px' },
  });

  const keyStatus = el('span', {
    class: `badge ${keyValue ? 'badge--success' : 'badge--danger'}`,
  }, keyValue ? 'ذخیره‌شده در مرورگر' : 'تنظیم نشده');

  keyInput.addEventListener('input', () => {
    const v = keyInput.value.trim();
    state.set('openrouterKey', v || null);
    try {
      if (v) localStorage.setItem('qrn_ds_or_key', v);
      else localStorage.removeItem('qrn_ds_or_key');
    } catch {}
    replace(keyStatus, v ? 'ذخیره‌شده در مرورگر' : 'تنظیم نشده');
    keyStatus.className = `badge ${v ? 'badge--success' : 'badge--danger'}`;
  });

  const clearKeyBtn = el('button', {
    class: 'btn btn--sm btn--ghost',
    type: 'button',
    onClick: () => {
      keyInput.value = '';
      state.set('openrouterKey', null);
      try { localStorage.removeItem('qrn_ds_or_key'); } catch {}
      replace(keyStatus, 'تنظیم نشده');
      keyStatus.className = 'badge badge--danger';
      toastSuccess('کلید حذف شد');
    },
  }, icon('trash', 14), 'حذف کلید');

  const resetSettingsBtn = el('button', {
    class: 'btn btn--danger btn--sm',
    type: 'button',
    onClick: () => {
      if (!confirm('همهٔ تنظیمات و داده‌های محلی پاک شود؟ (ترجمه‌های ذخیره‌شده در سرور حذف نمی‌شوند)')) return;
      clearAll();
      location.reload();
    },
  }, icon('trash', 14), 'پاک‌سازی همهٔ داده‌های محلی');

  const modelsBtn = el('button', {
    class: 'btn btn--outline',
    type: 'button',
    onClick: () => {
      closeSettingsModal();
      import('./models.js').then(({ openModelsModal }) => openModelsModal());
    },
  }, icon('cpu', 16), 'مدیریت مدل‌ها');

  const closeBtn = el('button', {
    class: 'icon-btn', type: 'button', 'aria-label': 'بستن',
    onClick: closeSettingsModal,
  }, icon('close', 20));

  const modal = el(
    'div',
    {
      class: 'modal-overlay',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': 'تنظیمات',
      onClick: (e) => { if (e.target === modal) closeSettingsModal(); },
    },
    el(
      'div',
      { class: 'modal modal--wide' },
      el(
        'div',
        { class: 'modal__head' },
        el(
          'div',
          { class: 'modal__head-text' },
          el('div', { class: 'modal__title' }, 'تنظیمات'),
          el('div', { class: 'modal__sub' }, 'پوسته، نمایش، و هوش مصنوعی')
        ),
        closeBtn
      ),
      el(
        'div',
        { class: 'modal__body' },
        section('پوسته', themeSeg),
        section('اندازهٔ متن عربی', arabicRange, arabicPreview),
        section('اندازهٔ ترجمه', persianRange),
        section('نمایش',
          row('ترجمهٔ فارسی', translationSwitch),
          row('واژه‌های ذخیره‌شده', savedWordsSwitch),
          row('تزئینات', ornamentsSwitch)
        ),
        section('هوش مصنوعی',
          el('div', { class: 'field' },
            el('div', { class: 'field__label' }, 'کلید OpenRouter', keyStatus),
            keyInput,
            el('div', { class: 'field__hint' },
              'کلید فقط در همین مرورگر ذخیره می‌شود و به سرور ارسال نمی‌گردد. ',
              el('a', {
                href: 'https://openrouter.ai/keys',
                target: '_blank',
                rel: 'noopener noreferrer',
                style: { color: 'var(--accent)' },
              }, 'دریافت کلید')
            )
          ),
          el('div', { style: { display: 'flex', gap: '8px', marginTop: '10px', flexWrap: 'wrap' } },
            clearKeyBtn,
            modelsBtn
          )
        ),
        section('داده‌ها', resetSettingsBtn)
      ),
      el('div', { class: 'modal__foot modal__foot--end' },
        el('button', { class: 'btn btn--primary', type: 'button', onClick: closeSettingsModal }, 'بستن')
      )
    )
  );

  document.getElementById('modal-root').appendChild(modal);
  activeModal = modal;
  setTimeout(() => keyInput.focus(), 60);
}

export function closeSettingsModal() {
  if (activeModal) { activeModal.remove(); activeModal = null; }
}

function section(title, ...children) {
  return el('div', { class: 'modal-section' },
    el('div', { class: 'modal-section__title' }, title),
    ...children
  );
}

function row(label, control) {
  return el('div', { class: 'setting-row' },
    el('div', {},
      el('div', { class: 'setting-row__label' }, label)
    ),
    el('div', { class: 'setting-row__control' }, control)
  );
}

function buildSegmented(options, current, onChange) {
  const container = el('div', { class: 'segmented' });
  for (const opt of options) {
    const btn = el('button', {
      type: 'button',
      class: `segmented__item${opt.value === current ? ' is-selected' : ''}`,
      onClick: () => {
        for (const b of container.children) b.classList.remove('is-selected');
        btn.classList.add('is-selected');
        onChange(opt.value);
      },
    }, opt.label);
    container.appendChild(btn);
  }
  return container;
}

function buildRange({ min, max, step, value, onInput }) {
  const display = el('span', { class: 'badge', style: { minWidth: '40px', justifyContent: 'center' } }, toFa(value));
  const input = el('input', {
    type: 'range',
    class: 'range',
    min: String(min),
    max: String(max),
    step: String(step),
    value: String(value),
    onInput: (e) => {
      const v = Number(e.target.value);
      replace(display, toFa(v));
      onInput(v);
    },
  });
  return el('div', { style: { display: 'flex', alignItems: 'center', gap: '12px' } }, input, display);
}

function buildSwitch(checked, onChange) {
  const input = el('input', {
    type: 'checkbox',
    class: 'switch__input',
    checked,
    onChange: (e) => onChange(e.target.checked),
  });
  return el('label', { class: 'switch' },
    input,
    el('span', { class: 'switch__track' })
  );
}

export async function openNoteModal(surah, ayah) {
  await ensureSession();
  const userId = state.get('user');
  if (!userId) {
    toastError('برای یادداشت باید وارد شده باشید');
    return;
  }

  const key = `${surah.number}:${ayah.number}`;
  const existing = state.get('notes').get(key);
  const textarea = el('textarea', {
    class: 'textarea',
    placeholder: 'یادداشت شما دربارهٔ این آیه...',
    rows: '6',
  });
  if (existing) textarea.value = existing.body;

  const saveBtn = el('button', { class: 'btn btn--primary', type: 'button' }, 'ذخیره');
  const deleteBtn = existing
    ? el('button', { class: 'btn btn--danger', type: 'button' }, 'حذف')
    : null;

  const closeBtn = el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'بستن' }, icon('close', 20));

  const modal = el(
    'div',
    {
      class: 'modal-overlay',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': 'یادداشت',
      onClick: (e) => { if (e.target === modal) modal.remove(); },
    },
    el(
      'div',
      { class: 'modal' },
      el('div', { class: 'modal__head' },
        el('div', { class: 'modal__head-text' },
          el('div', { class: 'modal__title' }, 'یادداشت'),
          el('div', { class: 'modal__sub' },
            `سورهٔ ${toFa(surah.number)} · آیهٔ ${toFa(ayah.number)}`)
        ),
        closeBtn
      ),
      el('div', { class: 'modal__body' }, textarea),
      el('div', { class: 'modal__foot modal__foot--between' },
        deleteBtn || el('div'),
        el('div', { style: { display: 'flex', gap: '8px' } }, saveBtn)
      )
    )
  );
  closeBtn.addEventListener('click', () => modal.remove());
  document.getElementById('modal-root').appendChild(modal);
  setTimeout(() => textarea.focus(), 60);

  saveBtn.addEventListener('click', async () => {
    const body = textarea.value.trim();
    if (!body) return;
    try {
      if (existing) {
        const { data, error } = await sb.from(TABLES.notes)
          .update({ body }).eq('id', existing.id).select().single();
        if (error) throw error;
        const map = new Map(state.get('notes'));
        map.set(key, data);
        state.set('notes', map);
      } else {
        const { data, error } = await sb.from(TABLES.notes).insert({
          user_id: userId, surah: surah.number, ayah: ayah.number, body,
        }).select().single();
        if (error) throw error;
        const map = new Map(state.get('notes'));
        map.set(key, data);
        state.set('notes', map);
      }
      toastSuccess('یادداشت ذخیره شد');
      modal.remove();
    } catch (e) {
      toastError('ذخیره ناموفق');
    }
  });

  deleteBtn?.addEventListener('click', async () => {
    if (!confirm('حذف یادداشت؟')) return;
    try {
      await sb.from(TABLES.notes).delete().eq('id', existing.id);
      const map = new Map(state.get('notes'));
      map.delete(key);
      state.set('notes', map);
      toastSuccess('یادداشت حذف شد');
      modal.remove();
    } catch (e) {
      toastError('حذف ناموفق');
    }
  });
}
