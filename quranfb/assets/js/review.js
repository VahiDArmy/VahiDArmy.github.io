/**
 * review.js — the confirmation gate.
 *
 * AI output is *never* written to Supabase on its own. Every proposal waits in
 * `pendingQueue` until the user reviews it here, optionally edits it, ticks it
 * and presses «ذخیرهٔ موارد تأییدشده». Unconfirmed items are simply discarded.
 */
import { pendingQueue, wordCache } from './cache.js';
import { saveWordRows } from './supabase.js';
import { validateMeaning } from './ai.js';
import { openSheet, closeSheet, openDialog } from './sheet.js';
import { el, icon, faNum, toast, on, cap } from './utils.js';
import { getIndex, getSurah } from './content.js';

const PAGE_SIZE = 60;

/* ------------------------------------------------------------------ */
/* Floating indicator                                                  */
/* ------------------------------------------------------------------ */

export function mountPendingIndicator() {
  const button = document.getElementById('pending-float');
  const label = document.getElementById('pending-float-text');
  if (!button || !label) return;

  const update = () => {
    const count = pendingQueue.count();
    button.hidden = count === 0;
    if (count) label.textContent = `${faNum(count)} کلمه در انتظار تأیید`;
  };

  button.addEventListener('click', () => openReview());
  on('pending:changed', update);
  on('words:changed', update);
  update();
}

/* ------------------------------------------------------------------ */
/* Review sheet                                                        */
/* ------------------------------------------------------------------ */

export function openReview() {
  const all = pendingQueue.list();
  if (!all.length) {
    toast('چیزی در انتظار تأیید نیست. اول ترجمهٔ واژه‌ها را با هوش مصنوعی بگیرید.', { type: 'info' });
    return;
  }

  const state = {
    selected: new Set(all.map((item) => item.key)),
    edits: new Map(),
    page: 0,
    saving: false,
  };

  const sheet = openSheet({
    title: 'تأیید ترجمه‌ها',
    sub: el('span', { text: `${faNum(all.length)} پیشنهاد آمادهٔ بررسی است — تا تأیید نکنید ذخیره نمی‌شود.` }),
    body: el('div', { class: 'stack' }),
    foot: el('div', { class: 'row', style: { width: '100%' } }),
    wide: true,
  });
  if (!sheet) return;

  const bodyHost = sheet.body;
  const footHost = sheet.foot;
  const groups = pendingQueue.grouped();
  const metaBySurah = new Map();
  const nameBySurah = new Map();

  const rows = [];
  for (const group of groups) {
    group.items.forEach((item, index) => {
      rows.push({ group, item, first: index === 0 });
    });
  }

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  state.page = Math.min(state.page, totalPages - 1);

  const currentValue = (item) => state.edits.get(item.key) ?? item.meaning;

  function renderToolbar() {
    const selectedCount = state.selected.size;
    return el('div', { class: 'review-toolbar' },
      el('button', {
        class: 'btn btn--sm btn--ghost', type: 'button',
        on: {
          click: () => {
            rows.forEach(({ item }) => state.selected.add(item.key));
            render();
          },
        },
      }, 'انتخاب همه'),
      el('button', {
        class: 'btn btn--sm btn--ghost', type: 'button',
        on: {
          click: () => {
            state.selected.clear();
            render();
          },
        },
      }, 'هیچ‌کدام'),
      el('button', {
        class: 'btn btn--sm btn--ghost', type: 'button',
        on: {
          click: async () => {
            const ok = await openDialog({
              title: 'دور ریختن همهٔ پیشنهادها',
              message: 'همهٔ پیشنهادهای تأییدنشده پاک می‌شوند. این کار برگشت‌پذیر نیست.',
              confirmLabel: 'دور بریز',
              cancelLabel: 'انصراف',
              danger: true,
            });
            if (!ok) return;
            pendingQueue.clear();
            closeSheet();
            toast('پیشنهادها دور ریخته شدند.', { type: 'info' });
          },
        },
      }, 'دور ریختن همه'),
      el('span', { class: 'review-toolbar__count', text: `${faNum(selectedCount)} از ${faNum(rows.length)} انتخاب شده` }),
    );
  }

  function renderFooter() {
    const count = state.selected.size;
    return el('div', { class: 'row', style: { width: '100%', gap: '8px' } },
      el('button', {
        class: 'btn btn--primary',
        type: 'button',
        disabled: count === 0 || state.saving,
        on: { click: () => saveSelected() },
      },
        state.saving ? el('span', { class: 'spinner' }) : icon('check'),
        state.saving ? 'در حال ذخیره…' : `ذخیرهٔ ${faNum(count)} مورد تأییدشده`,
      ),
      el('button', {
        class: 'btn btn--ghost',
        type: 'button',
        disabled: state.saving,
        on: { click: () => closeSheet() },
      }, 'بستن'),
    );
  }

  function renderRows() {
    const start = state.page * PAGE_SIZE;
    const slice = rows.slice(start, start + PAGE_SIZE);
    const fragment = [];

    for (const { group, item, first } of slice) {
      if (first) {
        const surahName = nameBySurah.get(group.surah) || `سورهٔ ${group.surah}`;
        const meta = metaBySurah.get(group.surah);
        const ayahData = meta?.ayahs?.find((ayah) => ayah.a === group.ayah);
        fragment.push(el('div', { class: 'review-group__head' },
          el('span', { class: 'review-group__ref', text: `${surahName} • آیهٔ ${faNum(group.ayah)}` }),
          el('span', { class: 'review-group__ar', text: cap(ayahData?.ar || group.fa || '', 110) }),
        ));
      }

      const checked = state.selected.has(item.key);
      const checkbox = el('input', {
        class: 'review-row__check',
        type: 'checkbox',
        checked,
        'aria-label': `انتخاب ${item.ar}`,
        on: {
          change: (event) => {
            if (event.target.checked) state.selected.add(item.key);
            else state.selected.delete(item.key);
            updateFoot();
            updateCount();
          },
        },
      });

      const input = el('input', {
        class: 'review-row__input',
        type: 'text',
        value: currentValue(item),
        dataset: { key: item.key },
        spellcheck: false,
        'aria-label': `معنای ${item.ar}`,
        on: {
          input: (event) => {
            const value = event.target.value;
            if (value === item.meaning) state.edits.delete(item.key);
            else state.edits.set(item.key, value);
            event.target.classList.remove('is-invalid');
            if (!state.selected.has(item.key)) {
              state.selected.add(item.key);
              checkbox.checked = true;
              updateCount();
            }
            updateFoot();
          },
        },
      });

      fragment.push(el('div', { class: 'review-row' + (checked ? '' : ' is-rejected'), dataset: { key: item.key } },
        checkbox,
        el('span', { class: 'review-row__ar', text: item.ar, title: item.model || '' }),
        input,
        el('button', {
          class: 'mini-btn review-row__drop',
          type: 'button',
          title: 'حذف از فهرست',
          'aria-label': 'حذف این پیشنهاد',
          on: {
            click: () => {
              pendingQueue.remove([item.key]);
              state.selected.delete(item.key);
              state.edits.delete(item.key);
              openReview();
            },
          },
        }, icon('close')),
      ));
    }

    return fragment;
  }

  function pager() {
    if (totalPages <= 1) return null;
    return el('div', { class: 'review-pager' },
      el('button', {
        class: 'btn btn--sm btn--ghost', type: 'button', disabled: state.page === 0,
        on: { click: () => { state.page -= 1; render(); } },
      }, 'قبلی'),
      el('span', { text: `صفحهٔ ${faNum(state.page + 1)} از ${faNum(totalPages)}` }),
      el('button', {
        class: 'btn btn--sm btn--ghost', type: 'button', disabled: state.page >= totalPages - 1,
        on: { click: () => { state.page += 1; render(); } },
      }, 'بعدی'),
    );
  }

  function updateCount() {
    const count = sheet.root.querySelector('.review-toolbar__count');
    if (count) count.textContent = `${faNum(state.selected.size)} از ${faNum(rows.length)} انتخاب شده`;
  }

  function updateFoot() {
    const current = sheet.foot;
    current.replaceChildren(...renderFooter().childNodes);
  }

  function render() {
    const intro = el('div', { class: 'review-intro' },
      el('span', { class: 'review-intro__icon' }, icon('check')),
      el('div', null,
        el('strong', { text: 'هیچ ترجمه‌ای بدون تأیید شما ذخیره نمی‌شود. ' }),
        'هر پیشنهاد را بخوانید، در صورت نیاز ویرایش کنید، تیک بزنید و سپس ذخیره کنید. تیک‌نخورده‌ها دور ریخته می‌شوند.',
      ),
    );

    bodyHost.replaceChildren(intro, renderToolbar(), ...renderRows(), pager() || el('span'));
    updateFoot();
  }

  async function saveSelected() {
    if (state.saving) return;
    const chosen = rows
      .filter(({ item }) => state.selected.has(item.key))
      .map(({ item }) => ({ item, value: currentValue(item) }));

    if (!chosen.length) {
      toast('هیچ موردی انتخاب نشده است.', { type: 'warn' });
      return;
    }

    const invalid = [];
    for (const { item, value } of chosen) {
      const check = validateMeaning(value, { source: item.ar });
      if (!check.ok) invalid.push({ item, reason: check.reason });
    }
    if (invalid.length) {
      const first = invalid[0];
      state.page = Math.min(totalPages - 1, Math.floor(rows.findIndex(({ item }) => item.key === first.item.key) / PAGE_SIZE));
      render();
      toast(`${faNum(invalid.length)} مورد معتبر نیست: ${first.reason}`, { type: 'error', timeout: 6000 });
      return;
    }

    state.saving = true;
    updateFoot();

    const records = chosen.map(({ item, value }) => ({
      surah: item.surah,
      ayah: item.ayah,
      word: item.word,
      meaning: value.trim(),
      source: 'ai',
      model: item.model || '',
    }));

    const result = await saveWordRows(records);

    if (!result.ok) {
      state.saving = false;
      updateFoot();
      toast(`ذخیره ناموفق بود: ${result.error}`, { type: 'error', timeout: 7000 });
      return;
    }

    wordCache.putMany(records);
    pendingQueue.remove(chosen.map(({ item }) => item.key));
    state.saving = false;

    toast(`${faNum(result.inserted)} ترجمه پس از تأیید شما ذخیره شد.`, { type: 'success' });

    if (pendingQueue.count() === 0) {
      closeSheet();
      return;
    }
    state.page = 0;
    const remaining = pendingQueue.list();
    state.selected = new Set(remaining.map((item) => item.key));
    state.edits.clear();
    openReview();
  }

  async function prepare() {
    const [index] = await Promise.all([getIndex().catch(() => [])]);
    for (const item of index) nameBySurah.set(Number(item.n), item.fa);
    const surahs = [...new Set(groups.map((group) => group.surah))];
    await Promise.all(surahs.map(async (number) => {
      try { metaBySurah.set(number, await getSurah(number)); } catch { /* ignore */ }
    }));
    render();
  }

  bodyHost.replaceChildren(el('div', { class: 'stack' },
    el('div', { class: 'skeleton', style: { height: '60px' } }),
    el('div', { class: 'skeleton', style: { height: '160px' } }),
  ));
  updateFoot();
  prepare().catch((err) => {
    console.error(err);
    bodyHost.replaceChildren(el('div', { class: 'empty' }, el('p', { text: 'بارگذاری پیشنهادها ناموفق بود.' })));
  });
}
