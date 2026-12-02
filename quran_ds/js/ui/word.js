import { state } from '../state.js';
import { el, icon, replace } from '../utils/dom.js';
import { toFa, formatDate } from '../utils/format.js';
import { complete, hasKey, OpenRouterError } from '../api/openrouter.js';
import { WORD_SYSTEM, wordUserPrompt } from '../api/prompts.js';
import {
  saveWordTranslation, getSavedWord, fetchWordHistory, deleteSavedWord,
} from '../api/saved-words.js';
import { toastError, toastSuccess } from './toast.js';

let activeModal = null;

function onKeyDown(e) {
  if (e.key === 'Escape') {
    e.preventDefault();
    closeWordModal();
  }
}

export function openWordModal({ surah, ayah, wordIndex, wordAr, ayahArabic, onSaved }) {
  closeWordModal();

  const existing = getSavedWord(surah, ayah, wordIndex);
  const selectedSlug = state.get('settings').selectedModel || 'openrouter/free';

  const result = el(
    'div',
    { class: `word-modal__result${existing ? '' : ' is-empty'}` },
    existing ? existing.translation_fa : 'هنوز ترجمه‌ای ثبت نشده است.'
  );

  const meta = el('div', { class: 'word-modal__meta' });
  updateMeta(meta, existing);

  const translateBtn = el(
    'button',
    { class: 'btn btn--primary', type: 'button' },
    icon('sparkles', 18),
    existing ? 'ترجمهٔ مجدد' : 'ترجمه با هوش'
  );

  const history = el('div', { class: 'word-modal__history', hidden: true });

  const actions = el('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } }, translateBtn);

  if (existing) {
    const historyBtn = el(
      'button',
      { class: 'btn btn--outline', type: 'button' },
      icon('refresh', 16),
      'تاریخچه'
    );
    historyBtn.addEventListener('click', async () => {
      history.hidden = false;
      replace(history, el('div', { class: 'badge' }, 'در حال بارگذاری...'));
      try {
        const rows = await fetchWordHistory(existing.id);
        if (!rows.length) {
          replace(
            history,
            el('div', { style: { fontSize: '12.5px', color: 'var(--text-dim)' } }, 'تاریخچه‌ای موجود نیست.')
          );
          return;
        }
        replace(
          history,
          el('div', { style: { fontSize: '12px', color: 'var(--text-muted)', marginBottom: '8px' } }, 'تاریخچهٔ ترجمه‌ها'),
          ...rows.map((r) =>
            el(
              'div',
              { class: 'word-history-item' },
              el('div', { class: 'word-history-item__text' }, r.translation_fa),
              el('div', { class: 'word-history-item__time' }, formatDate(r.replaced_at))
            )
          )
        );
      } catch {
        replace(
          history,
          el('div', { style: { color: 'var(--danger)', fontSize: '12.5px' } }, 'بارگذاری تاریخچه ناموفق بود.')
        );
      }
    });
    actions.appendChild(historyBtn);

    const deleteBtn = el(
      'button',
      { class: 'btn btn--danger', type: 'button' },
      icon('trash', 16),
      'حذف'
    );
    deleteBtn.addEventListener('click', async () => {
      if (!confirm('حذف این ترجمه؟')) return;
      try {
        await deleteSavedWord(surah, ayah, wordIndex);
        toastSuccess('حذف شد');
        closeWordModal();
        if (onSaved) onSaved(null);
      } catch {
        toastError('حذف ناموفق');
      }
    });
    actions.appendChild(deleteBtn);
  }

  const makeCloseBtn = () => {
    const b = el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'بستن' }, icon('close', 20));
    b.addEventListener('click', closeWordModal);
    return b;
  };

  const modal = el(
    'div',
    {
      class: 'modal-overlay',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': 'ترجمهٔ واژه',
      onClick: (e) => { if (e.target === modal) closeWordModal(); },
    },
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
          el(
            'div',
            { class: 'modal__sub' },
            `سورهٔ ${toFa(surah)} · آیهٔ ${toFa(ayah)} · واژهٔ ${toFa(wordIndex + 1)}`
          )
        ),
        makeCloseBtn()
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
        actions,
        makeCloseBtn()
      )
    )
  );

  translateBtn.addEventListener('click', async () => {
    if (!hasKey()) {
      toastError('کلید OpenRouter تنظیم نشده است.');
      return;
    }
    translateBtn.disabled = true;
    replace(
      translateBtn,
      el('span', { class: 'spinner', style: { width: '14px', height: '14px', borderWidth: '2px' } }),
      'در حال ترجمه...'
    );

    try {
      const res = await complete({
        kind: 'word',
        context: `${surah}:${ayah}:${wordIndex}`,
        messages: [
          { role: 'system', content: WORD_SYSTEM },
          {
            role: 'user',
            content: wordUserPrompt({ surah, ayah, wordIndex, wordAr, ayahArabic }),
          },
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
        surah,
        ayah,
        wordIndex,
        wordAr,
        translationFa: clean,
        modelRequested: selectedSlug,
        modelUsed: res.modelUsed,
      });

      result.textContent = saved.translation_fa;
      result.classList.remove('is-empty');
      updateMeta(meta, saved);
      toastSuccess('ترجمه ذخیره شد');
      if (onSaved) onSaved(saved);
    } catch (err) {
      const msg = err instanceof OpenRouterError ? err.message : 'خطا در ترجمه';
      toastError(msg);
    } finally {
      translateBtn.disabled = false;
      const current = getSavedWord(surah, ayah, wordIndex);
      replace(translateBtn, icon('sparkles', 18), current ? 'ترجمهٔ مجدد' : 'ترجمه با هوش');
    }
  });

  document.getElementById('modal-root').appendChild(modal);
  activeModal = modal;
  document.addEventListener('keydown', onKeyDown, true);
}

function updateMeta(meta, saved) {
  if (saved) {
    replace(
      meta,
      el('span', { class: 'badge badge--accent' },
        `مدل: ${saved.model_used || saved.model_requested || '—'}`),
      el('span', { class: 'badge' }, formatDate(saved.updated_at))
    );
  } else {
    replace(meta, el('span', { class: 'badge badge--dot' }, 'بدون ترجمه'));
  }
}

export function closeWordModal() {
  if (!activeModal) return;
  activeModal.remove();
  activeModal = null;
  document.removeEventListener('keydown', onKeyDown, true);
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
