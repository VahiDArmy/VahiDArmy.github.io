
```js
import { state, keyOf } from '../state.js';
import { el, icon, replace } from '../utils/dom.js';
import { toFa } from '../utils/format.js';
import { complete, hasKey, OpenRouterError } from '../api/openrouter.js';
import { WORD_SYSTEM, wordUserPrompt } from '../api/prompts.js';
import { saveWordTranslation, getSavedWord, fetchWordHistory } from '../api/saved-words.js';
import { findModel } from '../api/ai-models.js';
import { formatDate } from '../utils/format.js';
import { toastError, toastSuccess } from './toast.js';

let activeModal = null;

export function openWordModal({ surah, ayah, wordIndex, wordAr, ayahArabic, onSaved }) {
  closeWordModal();
  const existing = getSavedWord(surah, ayah, wordIndex);
  const modelSettings = state.get('settings');
  const selectedSlug = modelSettings.selectedModel || 'openrouter/free';

  const result = el('div', {
    class: `word-modal__result${existing ? '' : ' is-empty'}`,
  }, existing ? existing.translation_fa : 'هنوز ترجمه‌ای ثبت نشده است.');

  const meta = el('div', { class: 'word-modal__meta' });
  if (existing) {
    meta.appendChild(el('span', { class: 'badge badge--accent' }, `مدل: ${existing.model_used || existing.model_requested || '—'}`));
    meta.appendChild(el('span', { class: 'badge' }, formatDate(existing.updated_at)));
  } else {
    meta.appendChild(el('span', { class: 'badge badge--dot' }, 'بدون ترجمه'));
  }

  const translateBtn = el(
    'button',
    { class: 'btn btn--primary', type: 'button' },
    icon('sparkles', 18),
    existing ? 'ترجمهٔ مجدد' : 'ترجمه با هوش'
  );

  const deleteBtn = existing
    ? el(
        'button',
        { class: 'btn btn--danger', type: 'button' },
        icon('trash', 16),
        'حذف'
      )
    : null;

  const historyBtn = existing
    ? el(
        'button',
        { class: 'btn btn--outline', type: 'button' },
        icon('refresh', 16),
        'تاریخچه'
      )
    : null;

  const closeBtn = el(
    'button',
    { class: 'icon-btn', type: 'button', 'aria-label': 'بستن' },
    icon('close', 20)
  );

  const history = el('div', { class: 'word-modal__history', hidden: true });

  const modal = el(
    'div',
    { class: 'modal-overlay', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'ترجمهٔ واژه' },
    el(
      'div',
      { class: 'modal' },
      el(
        'div',
        { class: 'modal__head' },
        el(
          'div',
          { class: 'modal__head-text' },
          el('div', { class: 'modal__title' }, 'ترجمهٔ واژه'),
          el('div', { class: 'modal__sub' }, `سورهٔ ${toFa(surah)} · آیهٔ ${toFa(ayah)} · واژهٔ ${toFa(wordIndex + 1)}`)
        ),
        closeBtn
      ),
      el(
        'div',
        { class: 'modal__body' },
        el('div', { class: 'word-modal__ar' }, wordAr),
        el('div', { class: 'word-modal__context', html: highlightAyah(ayahArabic, wordAr) }),
        result,
        meta,
        history
      ),
      el(
        'div',
        { class: 'modal__foot modal__foot--between' },
        el('div', { style: { display: 'flex', gap: '8px' } }, translateBtn, historyBtn, deleteBtn),
        closeBtn.cloneNode(true)
      )
    )
  );

  // Rewire footer close (clone lost listener)
  const footerClose = modal.querySelector('.modal__foot .icon-btn');
  footerClose?.addEventListener('click', closeWordModal);
  closeBtn.addEventListener('click', closeWordModal);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeWordModal(); });
  document.addEventListener('keydown', onKey, true);

  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); closeWordModal(); }
  }

  translateBtn.addEventListener('click', async () => {
    if (!hasKey()) {
      toastError('کلید OpenRouter تنظیم نشده است. ابتدا از تنظیمات وارد کنید.');
      return;
    }
    translateBtn.disabled = true;
    const original = translateBtn.innerHTML;
    replace(translateBtn, el('span', { class: 'spinner', style: { width: '16px', height: '16px' } }), 'در حال ترجمه...');

    try {
      const res = await complete({
        kind: 'word',
        context: `${surah}:${ayah}:${wordIndex}`,
        messages: [
          { role: 'system', content: WORD_SYSTEM },
          { role: 'user', content: wordUserPrompt({ surah, ayah, wordIndex, wordAr, ayahArabic }) },
        ],
        model: selectedSlug,
        temperature: 0.1,
        maxTokens: 80,
      });

      const clean = sanitizeTranslation(res.content);
      if (!clean || /NO_TRANSLATION/i.test(clean)) {
        toastError('هوش نتوانست ترجمهٔ دقیقی تولید کند.');
        return;
      }
      const saved = await saveWordTranslation({
        surah, ayah, wordIndex, wordAr,
        translationFa: clean,
        modelRequested: selectedSlug,
        modelUsed: res.modelUsed,
      });
      result.textContent = saved.translation_fa;
      result.classList.remove('is-empty');
      replace(meta,
        el('span', { class: 'badge badge--accent' }, `مدل: ${saved.model_used || '—'}`),
        el('span', { class: 'badge' }, formatDate(saved.updated_at))
      );
      toastSuccess('ترجمه ذخیره شد');
      if (onSaved) onSaved(saved);
    } catch (err) {
      const msg = err instanceof OpenRouterError ? err.message : 'خطا در ترجمه';
      toastError(msg);
    } finally {
      translateBtn.disabled = false;
      replace(translateBtn, icon('sparkles', 18), getSavedWord(surah, ayah, wordIndex) ? 'ترجمهٔ مجدد' : 'ترجمه با هوش');
      translateBtn.innerHTML = original.replace(/<span class="spinner"[^>]*><\/span>/, '');
    }
  });

  if (deleteBtn) {
    deleteBtn.addEventListener('click', async () => {
      if (!confirm('حذف این ترجمه؟')) return;
      try {
        const { deleteSavedWord } = await import('../api/saved-words.js');
        await deleteSavedWord(surah, ayah, wordIndex);
        toastSuccess('حذف شد');
        closeWordModal();
        if (onSaved) onSaved(null);
      } catch (e) {
        toastError('حذف ناموفق');
      }
    });
  }

  if (historyBtn && existing) {
    historyBtn.addEventListener('click', async () => {
      history.hidden = false;
      replace(history, el('div', { class: 'badge' }, 'در حال بارگذاری...'));
      try {
        const rows = await fetchWordHistory(existing.id);
        if (!rows.length) {
          replace(history, el('div', { style: { fontSize: '12.5px', color: 'var(--text-dim)' } }, 'تاریخچه‌ای موجود نیست.'));
          return;
        }
        replace(history,
          el('div', { style: { fontSize: '12px', color: 'var(--text-muted)', marginBottom: '8px' } }, 'تاریخچهٔ ترجمه‌ها'),
          ...rows.map((r) => el(
            'div',
            { class: 'word-history-item' },
            el('div', { class: 'word-history-item__text' }, r.translation_fa),
            el('div', { class: 'word-history-item__time' }, formatDate(r.replaced_at))
          ))
        );
      } catch (e) {
        replace(history, el('div', { style: { color: 'var(--danger)', fontSize: '12.5px' } }, 'بارگذاری تاریخچه ناموفق بود.'));
      }
    });
  }

  document.getElementById('modal-root').appendChild(modal);
  activeModal = modal;
}

export function closeWordModal() {
  if (activeModal) {
    activeModal.remove();
    activeModal = null;
    document.removeEventListener('keydown', onKeyGlobal, true);
  }
}

function onKeyGlobal(e) {
  if (e.key === 'Escape') closeWordModal();
}

function highlightAyah(arabic, word) {
  if (!arabic) return '';
  const escaped = escapeHtml(arabic);
  const escapedWord = escapeHtml(word);
  return escaped.replace(new RegExp(`(${escapeRegex(escapedWord)})`), '<mark>$1</mark>');
}

function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function sanitizeTranslation(text) {
  if (!text) return '';
  let s = String(text).trim();
  s = s.replace(/^["'«»“”]+|["'«»“”]+$/g, '').trim();
  s = s.replace(/^[\s\-–—:،.]+/, '').trim();
  s = s.replace(/\s+/g, ' ');
  return s;
}
