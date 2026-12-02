import { state } from '../state.js';
import { el, icon, replace } from '../utils/dom.js';
import { toFa } from '../utils/format.js';
import { complete, hasKey, OpenRouterError } from '../api/openrouter.js';
import { ASK_SYSTEM } from '../api/prompts.js';
import { loadSurah } from '../api/content.js';
import { formatLatency } from '../utils/format.js';

let activeModal = null;

export async function openAskModal(ctx = null) {
  closeAskModal();
  const modelSettings = state.get('settings');
  const selectedSlug = modelSettings.selectedModel || 'openrouter/free';

  const route = state.get('route');
  let contextSurah = ctx?.surah || (route.name === 'surah' ? route.params.surah : null);
  let contextAyah = ctx?.ayah || (route.name === 'surah' ? route.params.ayah : null);
  let contextText = '';

  if (contextSurah && contextAyah) {
    try {
      const s = await loadSurah(contextSurah);
      const a = s.ayahs.find((x) => x.number === Number(contextAyah));
      if (a) contextText = a.ar;
    } catch {}
  }

  const textarea = el('textarea', {
    class: 'textarea',
    placeholder: 'پرسش خود را بنویسید...',
    rows: '3',
  });

  const contextChip = contextSurah
    ? el(
        'div',
        { class: 'ask-context' },
        el('span', { class: 'badge badge--accent ask-context__tag' },
          contextAyah ? `سورهٔ ${toFa(contextSurah)} · آیهٔ ${toFa(contextAyah)}` : `سورهٔ ${toFa(contextSurah)}`),
        el('span', { class: 'ask-context__text' }, contextText || 'بدون متن زمینه'),
        el('button', {
          class: 'icon-btn',
          type: 'button',
          'aria-label': 'حذف زمینه',
          onClick: () => {
            contextSurah = null;
            contextAyah = null;
            contextText = '';
            contextChip.remove();
          },
        }, icon('close', 14))
      )
    : null;

  const resultBox = el('div', { class: 'ask-result', hidden: true });
  const sendBtn = el('button', { class: 'btn btn--primary', type: 'button' }, icon('sparkles', 18), 'بپرس');
  const closeBtn = el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'بستن' }, icon('close', 20));

  const modal = el(
    'div',
    {
      class: 'modal-overlay',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': 'پرسش از هوش',
      onClick: (e) => { if (e.target === modal) closeAskModal(); },
    },
    el(
      'div',
      { class: 'modal modal--wide' },
      el('div', { class: 'modal__head' },
        el('div', { class: 'modal__head-text' },
          el('div', { class: 'modal__title' }, 'پرسش از هوش'),
          el('div', { class: 'modal__sub' }, 'پاسخ بر اساس قرآن و منابع معتبر')
        ),
        closeBtn
      ),
      el(
        'div',
        { class: 'modal__body' },
        el('div', { class: 'ask-form' },
          contextChip,
          textarea,
          el('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', justifyContent: 'space-between' } },
            el('span', { style: { fontSize: '12px', color: 'var(--text-dim)' } },
              `مدل: ${selectedSlug === 'openrouter/free' ? 'خودکار (رایگان)' : selectedSlug}`),
            sendBtn
          )
        ),
        resultBox
      )
    )
  );

  closeBtn.addEventListener('click', closeAskModal);
  document.getElementById('modal-root').appendChild(modal);
  activeModal = modal;
  setTimeout(() => textarea.focus(), 60);

  textarea.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      sendBtn.click();
    }
  });

  sendBtn.addEventListener('click', async () => {
    const question = textarea.value.trim();
    if (!question) return;
    if (!hasKey()) {
      showError('کلید OpenRouter تنظیم نشده است. از تنظیمات وارد کنید.');
      return;
    }

    sendBtn.disabled = true;
    resultBox.hidden = false;
    replace(resultBox, el('div', { class: 'ask-loading' },
      el('span', { class: 'spinner' }),
      'در حال دریافت پاسخ...'
    ));

    let userContent = question;
    if (contextText) {
      userContent = `متن زمینه (سورهٔ ${contextSurah}${contextAyah ? `، آیهٔ ${contextAyah}` : ''}):\n${contextText}\n\nپرسش: ${question}`;
    }

    try {
      const res = await complete({
        kind: 'ask',
        context: contextSurah ? `${contextSurah}:${contextAyah || '?'}` : null,
        messages: [
          { role: 'system', content: ASK_SYSTEM },
          { role: 'user', content: userContent },
        ],
        model: selectedSlug,
        temperature: 0.4,
        maxTokens: 1200,
        timeoutMs: 60000,
      });
      renderResult(resultBox, res);
    } catch (err) {
      const msg = err instanceof OpenRouterError ? err.message : 'خطا در دریافت پاسخ';
      showError(msg);
    } finally {
      sendBtn.disabled = false;
    }
  });

  function showError(msg) {
    resultBox.hidden = false;
    replace(resultBox, el('div', { style: { color: 'var(--danger)', fontSize: '13px' } }, msg));
  }
}

export function closeAskModal() {
  if (activeModal) { activeModal.remove(); activeModal = null; }
}

function renderResult(box, res) {
  const model = res.modelUsed || 'نامشخص';
  const latency = formatLatency(res.latencyMs);
  const prose = el('div', { class: 'prose' });
  const paragraphs = String(res.content).split(/\n{2,}/).filter(Boolean);
  for (const p of paragraphs) {
    prose.appendChild(el('p', {}, p));
  }
  replace(box,
    el('div', { class: 'ask-result__meta' },
      el('span', { class: 'badge badge--accent' }, `مدل: ${model}`),
      latency ? el('span', { class: 'badge' }, latency) : null
    ),
    prose
  );
}
