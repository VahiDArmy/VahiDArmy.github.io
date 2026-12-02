import { state } from '../state.js';
import { el, icon, replace } from '../utils/dom.js';
import {
  fetchAiModels, createAiModel, updateAiModel, deleteAiModel, findModel,
} from '../api/ai-models.js';
import { OPENROUTER_AUTO } from '../config.js';
import { updateSettings } from './theme.js';
import { toastError, toastSuccess } from './toast.js';

let activeModal = null;

export async function openModelsModal() {
  closeModelsModal();

  const list = el('div', {}, el('div', { style: { padding: '20px', textAlign: 'center', color: 'var(--text-muted)' } }, 'در حال بارگذاری...'));

  const addBtn = el('button', { class: 'btn btn--outline btn--sm', type: 'button' }, icon('plus', 16), 'افزودن مدل');
  const closeBtn = el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'بستن' }, icon('close', 20));

  const modal = el(
    'div',
    {
      class: 'modal-overlay',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': 'مدل‌های هوش',
      onClick: (e) => { if (e.target === modal) closeModelsModal(); },
    },
    el(
      'div',
      { class: 'modal modal--wide' },
      el('div', { class: 'modal__head' },
        el('div', { class: 'modal__head-text' },
          el('div', { class: 'modal__title' }, 'مدل‌های هوش'),
          el('div', { class: 'modal__sub' }, 'انتخاب مدل ترجمه و پرسش')
        ),
        closeBtn
      ),
      el('div', { class: 'modal__body' }, list),
      el('div', { class: 'modal__foot modal__foot--between' },
        addBtn,
        el('button', { class: 'btn btn--primary', type: 'button', onClick: closeModelsModal }, 'بستن')
      )
    )
  );

  closeBtn.addEventListener('click', closeModelsModal);
  document.getElementById('modal-root').appendChild(modal);
  activeModal = modal;

  addBtn.addEventListener('click', () => openModelEditor(null, () => renderList()));

  async function renderList() {
    try {
      const models = await fetchAiModels({ force: true });
      renderModelsList(list, models, renderList);
    } catch (err) {
      replace(list, el('div', { style: { padding: '20px', color: 'var(--danger)' } }, 'بارگذاری ناموفق'));
    }
  }

  renderList();
}

export function closeModelsModal() {
  if (activeModal) { activeModal.remove(); activeModal = null; }
}

function renderModelsList(container, models, onReload) {
  const settings = state.get('settings');
  const selected = settings.selectedModel || OPENROUTER_AUTO;

  const grouped = { auto: [], free: [], paid: [] };
  for (const m of models) {
    if (m.slug === OPENROUTER_AUTO) grouped.auto.push(m);
    else if (m.is_free) grouped.free.push(m);
    else grouped.paid.push(m);
  }

  const wrap = el('div');

  wrap.appendChild(el('div', { class: 'modal-section__title' }, 'انتخاب پیش‌فرض'));

  const allOptions = [OPENROUTER_AUTO, ...models.filter((m) => m.enabled && m.slug !== OPENROUTER_AUTO).map((m) => m.slug)];
  const selectEl = el('select', {
    class: 'select',
    onChange: (e) => {
      updateSettings({ selectedModel: e.target.value });
      toastSuccess('مدل انتخاب شد');
    },
  });
  for (const slug of allOptions) {
    const label = slug === OPENROUTER_AUTO ? 'خودکار (openrouter/free)' : (findModel(slug)?.label || slug);
    selectEl.appendChild(el('option', { value: slug, selected: slug === selected ? '' : null }, label));
  }
  wrap.appendChild(selectEl);
  wrap.appendChild(el('div', { class: 'field__hint', style: { marginTop: '6px' } },
    'با گزینهٔ خودکار، درخواست به روتر رایگان ارسال می‌شود و مدل واقعی از پاسخ خوانده می‌شود.'));

  wrap.appendChild(el('div', { class: 'modal-section__title', style: { marginTop: '22px' } }, 'همهٔ مدل‌ها'));

  if (!models.length) {
    wrap.appendChild(el('div', { style: { padding: '20px', textAlign: 'center', color: 'var(--text-muted)' } }, 'مدلی ثبت نشده است.'));
  } else {
    for (const m of models) {
      wrap.appendChild(buildModelRow(m, selected, onReload));
    }
  }

  replace(container, wrap);
}

function buildModelRow(m, selected, onReload) {
  const isSelected = m.slug === selected;
  const row = el('div', { class: `model-row${m.enabled ? '' : ' is-disabled'}` },
    el('div', { class: 'model-row__body' },
      el('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' } },
        el('span', { class: 'model-row__name' }, m.label),
        isSelected ? el('span', { class: 'badge badge--accent' }, 'انتخاب‌شده') : null,
        m.is_free ? el('span', { class: 'badge badge--success' }, 'رایگان') : el('span', { class: 'badge badge--info' }, 'پولی'),
        m.slug === OPENROUTER_AUTO ? el('span', { class: 'badge' }, 'روتر') : null
      ),
      el('div', { class: 'model-row__slug' }, m.slug),
      m.provider ? el('div', { style: { fontSize: '11px', color: 'var(--text-dim)', marginTop: '2px' } }, m.provider) : null
    ),
    el('div', { class: 'model-row__actions' },
      el('button', {
        class: 'icon-btn', type: 'button', 'aria-label': 'ویرایش',
        onClick: () => openModelEditor(m, onReload),
      }, icon('edit', 16)),
      el('button', {
        class: `icon-btn${m.enabled ? '' : ' is-active'}`, type: 'button',
        'aria-label': m.enabled ? 'غیرفعال' : 'فعال',
        onClick: async () => {
          try {
            await updateAiModel(m.id, { enabled: !m.enabled });
            onReload();
          } catch { toastError('تغییر ناموفق'); }
        },
      }, icon(m.enabled ? 'check' : 'close', 16)),
      el('button', {
        class: 'icon-btn', type: 'button', 'aria-label': 'حذف',
        onClick: async () => {
          if (!confirm(`حذف مدل ${m.label}؟`)) return;
          try { await deleteAiModel(m.id); onReload(); toastSuccess('حذف شد'); }
          catch { toastError('حذف ناموفق'); }
        },
      }, icon('trash', 16))
    )
  );
  return row;
}

function openModelEditor(existing, onSaved) {
  const isEdit = Boolean(existing);
  const labelInput = el('input', { class: 'input', placeholder: 'نام نمایشی', value: existing?.label || '' });
  const slugInput = el('input', {
    class: 'input', placeholder: 'vendor/model:free', value: existing?.slug || '',
    dir: 'ltr', style: { fontFamily: 'var(--font-mono)', fontSize: '12px', textAlign: 'left' },
  });
  const providerInput = el('input', { class: 'input', placeholder: 'سازنده', value: existing?.provider || '' });
  const contextInput = el('input', {
    class: 'input', type: 'number', placeholder: 'طول زمینه', value: existing?.context_length || '',
    dir: 'ltr', style: { textAlign: 'left' },
  });
  const freeCheckbox = el('input', { type: 'checkbox', class: 'switch__input', checked: existing?.is_free ?? true });
  const enabledCheckbox = el('input', { type: 'checkbox', class: 'switch__input', checked: existing?.enabled ?? true });

  const saveBtn = el('button', { class: 'btn btn--primary', type: 'button' }, isEdit ? 'ذخیره' : 'افزودن');
  const closeBtn = el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'بستن' }, icon('close', 20));

  const modal = el(
    'div',
    {
      class: 'modal-overlay',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': isEdit ? 'ویرایش مدل' : 'افزودن مدل',
      onClick: (e) => { if (e.target === modal) modal.remove(); },
    },
    el(
      'div',
      { class: 'modal' },
      el('div', { class: 'modal__head' },
        el('div', { class: 'modal__head-text' },
          el('div', { class: 'modal__title' }, isEdit ? 'ویرایش مدل' : 'افزودن مدل')
        ),
        closeBtn
      ),
      el('div', { class: 'modal__body' },
        el('div', { class: 'field', style: { marginBottom: '12px' } },
          el('div', { class: 'field__label' }, 'نام نمایشی'), labelInput),
        el('div', { class: 'field', style: { marginBottom: '12px' } },
          el('div', { class: 'field__label' }, 'شناسه (slug)'), slugInput),
        el('div', { class: 'field', style: { marginBottom: '12px' } },
          el('div', { class: 'field__label' }, 'سازنده'), providerInput),
        el('div', { class: 'field', style: { marginBottom: '12px' } },
          el('div', { class: 'field__label' }, 'طول زمینه'), contextInput),
        el('div', { class: 'setting-row' },
          el('div', { class: 'setting-row__label' }, 'رایگان'),
          el('label', { class: 'switch' }, freeCheckbox, el('span', { class: 'switch__track' }))
        ),
        el('div', { class: 'setting-row' },
          el('div', { class: 'setting-row__label' }, 'فعال'),
          el('label', { class: 'switch' }, enabledCheckbox, el('span', { class: 'switch__track' }))
        )
      ),
      el('div', { class: 'modal__foot modal__foot--end' }, saveBtn)
    )
  );
  closeBtn.addEventListener('click', () => modal.remove());
  document.getElementById('modal-root').appendChild(modal);

  saveBtn.addEventListener('click', async () => {
    const payload = {
      label: labelInput.value.trim(),
      slug: slugInput.value.trim(),
      provider: providerInput.value.trim() || null,
      context_length: contextInput.value ? Number(contextInput.value) : null,
      is_free: freeCheckbox.checked,
      enabled: enabledCheckbox.checked,
    };
    if (!payload.label || !payload.slug) {
      toastError('نام و شناسه الزامی است');
      return;
    }
    try {
      if (isEdit) {
        await updateAiModel(existing.id, payload);
        toastSuccess('ذخیره شد');
      } else {
        await createAiModel(payload);
        toastSuccess('افزوده شد');
      }
      modal.remove();
      onSaved();
    } catch (err) {
      toastError(err.message || 'خطا');
    }
  });
}
