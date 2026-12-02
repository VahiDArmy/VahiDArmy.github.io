/**
 * word.js — single-word panel: current meaning, history, manual edit and
 * AI proposal with an explicit confirm step.
 */
import { splitAyahWords } from './content.js';
import { wordCache } from './cache.js';
import { fetchWordHistory, saveWordRows } from './supabase.js';
import { translateAyah, validateMeaning } from './ai.js';
import { openSheet, closeSheet } from './sheet.js';
import { el, icon, faNum, toast, timeAgo } from './utils.js';

/**
 * @param {{surahNo:number, surahName:string, ayah:object, wordIndex:number}} opts
 */
export async function openWordSheet({ surahNo, surahName, ayah, wordIndex }) {
  const words = splitAyahWords(ayah.ar);
  const word = words[wordIndex];
  if (!word) {
    toast('این واژه پیدا نشد.', { type: 'error' });
    return;
  }

  const current = wordCache.get(surahNo, ayah.a, wordIndex);

  const root = el('div', { class: 'word-card' });
  const sheet = openSheet({
    title: `واژهٔ ${faNum(wordIndex + 1)} از ${faNum(words.length)}`,
    sub: el('span', { text: `${surahName} • آیهٔ ${faNum(ayah.a)}` }),
    body: root,
    wide: false,
  });
  if (!sheet) return;

  /* ---------------- static part ---------------- */

  const meaningHost = el('div');
  const historyHost = el('div', { class: 'history-list' },
    el('div', { class: 'field__hint', text: 'در حال خواندن تاریخچه…' }),
  );
  const aiHost = el('div');

  const manualInput = el('input', {
    class: 'input',
    type: 'text',
    value: current?.meaning || '',
    placeholder: 'معنای دقیق این واژه در همین آیه…',
    spellcheck: false,
    'aria-label': 'معنای واژه',
  });

  const saveManual = async () => {
    const check = validateMeaning(manualInput.value, { source: word.core });
    if (!check.ok) {
      manualInput.classList.add('is-invalid');
      toast(`معنا پذیرفته نشد: ${check.reason}`, { type: 'error' });
      return;
    }
    manualInput.classList.remove('is-invalid');
    await persist({ meaning: check.value, source: 'manual', model: null }, 'معنای دستی شما ذخیره شد.');
  };

  manualInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') { event.preventDefault(); saveManual(); }
  });

  function renderMeaning() {
    const record = wordCache.get(surahNo, ayah.a, wordIndex);
    if (record) {
      meaningHost.replaceChildren(el('div', { class: 'current-meaning' },
        el('span', { class: 'current-meaning__label' }, 'معنای ثبت‌شده'),
        el('span', { class: 'current-meaning__value', text: record.meaning }),
        el('span', {
          class: 'current-meaning__meta',
          text: `${record.source === 'manual' ? 'دستی' : 'هوش مصنوعی'}${record.model ? ' • ' + record.model : ''} • ${timeAgo(record.created_at)}`,
        }),
      ));
    } else {
      meaningHost.replaceChildren(el('div', { class: 'note-box' },
        'برای این واژه هنوز معنایی ثبت نشده است. با هوش مصنوعی پیشنهاد بگیرید یا خودتان بنویسید؛ در هر دو حالت پس از تأیید شما ذخیره می‌شود.'));
    }
  }

  async function persist(payload, successMessage) {
    const row = {
      surah: surahNo,
      ayah: ayah.a,
      word: wordIndex,
      meaning: payload.meaning,
      source: payload.source || 'manual',
      model: payload.model || '',
    };
    const result = await saveWordRows([row]);
    if (!result.ok) {
      toast(`ذخیره ناموفق بود: ${result.error}`, { type: 'error', timeout: 7000 });
      return false;
    }
    wordCache.putMany([row]);
    toast(successMessage, { type: 'success' });
    renderMeaning();
    refreshHistory();
    return true;
  }

  async function refreshHistory() {
    const result = await fetchWordHistory(surahNo, ayah.a, wordIndex, 8);
    if (!result.ok) {
      historyHost.replaceChildren(el('div', { class: 'field__hint', text: 'تاریخچه از سرور خوانده نشد.' }));
      return;
    }
    if (!result.rows.length) {
      historyHost.replaceChildren(el('div', { class: 'field__hint', text: 'تاریخچه‌ای روی سرور نیست.' }));
      return;
    }
    historyHost.replaceChildren(...result.rows.map((row) => el('div', { class: 'history-item' },
      el('span', { text: row.meaning }),
      el('span', { class: 'history-item__src', text: `${row.source === 'manual' ? 'دستی' : 'AI'} • ${row.model || '—'}` }),
      el('time', { text: timeAgo(row.created_at) }),
    )));
  }

  /* ---------------- AI proposal ---------------- */

  function renderProposal(proposal) {
    const input = el('input', {
      class: 'input',
      type: 'text',
      value: proposal.meaning,
      'aria-label': 'پیشنهاد هوش مصنوعی',
    });
    const status = el('div', { class: 'ai-status' },
      el('span', { text: `پیشنهاد ${proposal.model || 'مدل'} — تا تأیید شما ذخیره نمی‌شود.` }));

    const confirmBtn = el('button', {
      class: 'btn btn--primary btn--sm',
      type: 'button',
      on: {
        click: async () => {
          const check = validateMeaning(input.value, { source: word.core });
          if (!check.ok) {
            input.classList.add('is-invalid');
            toast(`پیشنهاد پذیرفته نشد: ${check.reason}`, { type: 'error' });
            return;
          }
          const ok = await persist({ meaning: check.value, source: 'ai', model: proposal.model }, 'پیشنهاد پس از تأیید شما ذخیره شد.');
          if (ok) closeSheet();
        },
      },
    }, icon('check'), 'تأیید و ذخیره');

    const rejectBtn = el('button', {
      class: 'btn btn--sm btn--ghost',
      type: 'button',
      on: { click: () => aiHost.replaceChildren() },
    }, 'رد کردن');

    aiHost.replaceChildren(el('div', { class: 'stack' },
      el('div', { class: 'section__title' }, el('span', { class: 'dot' }), 'پیشنهاد هوش مصنوعی'),
      status,
      input,
      el('div', { class: 'row' }, confirmBtn, rejectBtn),
    ));
  }

  async function runAI() {
    aiHost.replaceChildren(el('div', { class: 'ai-status' },
      el('span', { class: 'spinner' }),
      el('span', { text: 'در حال ترجمه با توجه به کل آیه…' }),
    ));

    const result = await translateAyah({
      surahNo,
      surahName,
      ayah,
      only: [wordIndex],
    });

    if (!result.ok) {
      aiHost.replaceChildren(el('div', { class: 'ai-status ai-status--error' },
        el('span', { text: result.error || 'ترجمه ناموفق بود.' }),
      ));
      return;
    }
    const item = result.items[0];
    if (!item) {
      aiHost.replaceChildren(el('div', { class: 'ai-status ai-status--error' },
        el('span', { text: 'مدل معنای معتبری نداد. یک بار دیگر تلاش کنید.' }),
      ));
      return;
    }
    renderProposal(item);
  }

  const aiButton = el('button', {
    class: 'btn btn--block',
    type: 'button',
    on: { click: runAI },
  }, icon('sparkles'), current ? 'ترجمهٔ دوباره با هوش مصنوعی' : 'ترجمه با هوش مصنوعی');

  /* ---------------- assemble ---------------- */

  root.append(
    el('div', { class: 'word-card__ar', text: word.display }),
    el('div', { class: 'word-card__ctx' },
      el('span', { class: 'meta', text: `آیهٔ ${faNum(ayah.a)} • ${surahName}` }),
      el('p', { class: 'ar', text: ayah.ar }),
      ayah.fa ? el('p', { class: 'fa', text: ayah.fa }) : null,
    ),
    meaningHost,
    el('div', { class: 'stack' },
      el('div', { class: 'section__title' }, el('span', { class: 'dot' }), 'ویرایش دستی'),
      el('div', { class: 'meaning-form' },
        manualInput,
        el('div', { class: 'row' },
          el('button', { class: 'btn btn--sm', type: 'button', on: { click: saveManual } }, icon('save'), 'ذخیره با تأیید من'),
        ),
      ),
    ),
    el('div', { class: 'stack' }, aiButton, aiHost),
    el('div', { class: 'stack' },
      el('div', { class: 'section__title' }, el('span', { class: 'dot' }), 'تاریخچهٔ همین واژه'),
      historyHost,
    ),
    el('div', { class: 'note-box' },
      'هیچ معنایی پیش از تأیید شما ثبت نمی‌شود. معنا باید دقیقاً همان معنای این واژه در همین آیه باشد؛ مثلاً «وبِمَعْصِيَتِي» ← «و به خاطر معصیت من».',
    ),
  );

  renderMeaning();
  refreshHistory();
}
