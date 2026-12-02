/**
 * admin.js — AI model manager: free OpenRouter models, priority, enable/disable,
 * delete (tombstone), test, and syncing the shared `ai_models` catalogue.
 */
import { store } from './store.js';
import { openSheet, closeSheet, openDialog } from './sheet.js';
import {
  fetchFreeModels, mergeCatalogue, addModelById, removeModel, restoreModel,
  setModelEnabled, moveModel, testModel,
} from './openrouter.js';
import { pushModels, fetchModelCatalogue } from './supabase.js';
import { pendingQueue, wordCache } from './cache.js';
import { openReview } from './review.js';
import { el, icon, faNum, toast, debounce, cap } from './utils.js';

export function openAdmin() {
  const state = { filter: '', showBlocked: false, busy: false, expanded: new Set() };

  const body = el('div', { class: 'stack' });
  const sheet = openSheet({
    title: 'مدیریت هوش مصنوعی',
    sub: el('span', { text: 'مدل‌های رایگان OpenRouter، ترتیب اولویت و آمار' }),
    body,
    wide: true,
  });
  if (!sheet) return;

  function stats() {
    const models = store.get('models') || [];
    const active = models.filter((model) => store.isModelEnabled(model.id)).length;
    const missing = models.filter((model) => model.status === 'missing').length;
    const blocked = models.filter((model) => store.modelState(model.id).blocked).length;
    const primary = store.primaryModel();
    return { models, active, missing, blocked, primary };
  }

  function render() {
    const { models, active, missing, blocked, primary } = stats();
    const hasKey = Boolean(store.get('apiKey'));

    const banner = hasKey
      ? null
      : el('div', { class: 'ai-banner ai-banner--warn' },
          el('span', { class: 'ai-banner__icon' }, icon('key')),
          el('div', null,
            el('strong', { text: 'کلید OpenRouter ثبت نشده است. ' }),
            'برای ترجمهٔ واژه‌ها به کلید نیاز دارید؛ در تنظیمات آن را وارد کنید.',
            el('div', { style: { marginTop: '8px' } },
              el('button', {
                class: 'btn btn--sm', type: 'button',
                on: { click: () => { closeSheet(); window.dispatchEvent(new CustomEvent('qrn:open-settings')); } },
              }, 'رفتن به تنظیمات'),
            ),
          ),
        );

    const statsGrid = el('div', { class: 'stat-grid' },
      stat(faNum(models.length), 'مدل شناخته‌شده'),
      stat(faNum(active), 'فعال', 'accent'),
      stat(faNum(missing), 'در دسترس نیست', missing ? 'danger' : ''),
      stat(faNum(blocked), 'حذف‌شده', blocked ? 'gold' : ''),
      stat(faNum(pendingQueue.count()), 'در انتظار تأیید', 'gold'),
      stat(faNum(wordCache.totalWords()), 'معنای محلی', 'accent'),
    );

    const primaryLine = primary
      ? el('div', { class: 'ai-banner' },
          el('span', { class: 'ai-banner__icon' }, icon('sparkles')),
          el('div', null,
            el('strong', { text: 'مدل اصلی: ' }), primary.name,
            el('div', { class: 'model-row__id', text: primary.id }),
            el('div', { class: 'field__hint', text: 'اگر این مدل خطا بدهد، به ترتیب به مدل‌های بعدی فعال می‌رود.' }),
          ),
        )
      : el('div', { class: 'ai-banner ai-banner--error' },
          el('span', { class: 'ai-banner__icon' }, icon('warning')),
          el('div', null,
            el('strong', { text: 'هیچ مدل فعالی وجود ندارد. ' }),
            'با دکمهٔ «دریافت مدل‌های رایگان» فهرست را بگیرید و یک مدل را فعال کنید.',
          ),
        );

    const fetchBtn = el('button', {
      class: 'btn btn--primary',
      type: 'button',
      disabled: state.busy,
      on: { click: () => runFetch(fetchBtn) },
    }, state.busy ? el('span', { class: 'spinner' }) : icon('refresh'),
      state.busy ? 'در حال دریافت…' : 'دریافت مدل‌های رایگان');

    const addInput = el('input', {
      class: 'input input--mono model-toolbar__search',
      type: 'text',
      placeholder: 'افزودن دستی شناسهٔ مدل، مثلاً vendor/model:free',
      spellcheck: false,
      on: {
        keydown: (event) => {
          if (event.key !== 'Enter') return;
          event.preventDefault();
          const result = addModelById(addInput.value);
          if (!result.ok) return toast(result.error, { type: 'warn' });
          addInput.value = '';
          toast('مدل افزوده شد.', { type: 'success' });
          render();
        },
      },
    });

    const search = el('input', {
      class: 'input model-toolbar__search',
      type: 'search',
      placeholder: 'جستجو در مدل‌ها…',
      value: state.filter,
      on: {
        input: debounce((event) => {
          state.filter = event.target.value.trim().toLowerCase();
          renderList();
        }, 160),
      },
    });

    const blockedPill = el('button', {
      class: 'pill' + (state.showBlocked ? ' is-active' : ''),
      type: 'button',
      on: {
        click: () => { state.showBlocked = !state.showBlocked; render(); },
      },
    }, `حذف‌شده‌ها (${faNum(blocked)})`);

    const syncBtn = el('button', {
      class: 'btn btn--sm',
      type: 'button',
      title: 'ذخیرهٔ فهرست در جدول ai_models',
      on: {
        click: async (event) => {
          const button = event.currentTarget;
          button.disabled = true;
          const result = await pushModels(store.get('models') || []);
          button.disabled = false;
          if (!result.ok) toast(`ذخیره در Supabase ناموفق بود: ${result.error}`, { type: 'error' });
          else toast(`${faNum(result.inserted)} مدل در جدول ai_models ثبت شد.`, { type: 'success' });
        },
      },
    }, icon('database'), 'ذخیره در جدول مدل‌ها');

    const readCatalogueBtn = el('button', {
      class: 'btn btn--sm',
      type: 'button',
      on: {
        click: async (event) => {
          const button = event.currentTarget;
          button.disabled = true;
          const result = await fetchModelCatalogue();
          button.disabled = false;
          if (!result.ok) return toast(`خواندن جدول ناموفق: ${result.error}`, { type: 'error' });
          toast(`${faNum(result.rows.length)} ردیف در جدول ai_models هست.`, { type: 'info' });
        },
      },
    }, icon('database'), 'خواندن جدول');

    const listHost = el('div', { class: 'model-list' });
    renderList();

    function renderList() {
      const all = store.get('models') || [];
      const filtered = all.filter((model) => {
        const blockedModel = Boolean(store.modelState(model.id).blocked);
        if (blockedModel && !state.showBlocked) return false;
        if (state.filter) {
          const haystack = `${model.name} ${model.id}`.toLowerCase();
          if (!haystack.includes(state.filter)) return false;
        }
        return true;
      });

      if (!filtered.length) {
        listHost.replaceChildren(el('div', { class: 'empty' },
          el('span', { class: 'empty__icon' }, icon('sparkles')),
          el('strong', { text: all.length ? 'مدلی با این فیلتر نیست' : 'هنوز مدلی اضافه نشده' }),
          el('p', { text: 'دکمهٔ «دریافت مدل‌های رایگان» را بزنید تا همهٔ مدل‌های :free افزوده شوند.' }),
        ));
        return;
      }

      const byId = new Map(all.map((model) => [model.id, model]));
      const ordered = (store.get('modelOrder') || []).map((id) => byId.get(id)).filter(Boolean);
      const extras = all.filter((model) => !(store.get('modelOrder') || []).includes(model.id));
      const sequence = [...ordered, ...extras].filter((model) => filtered.includes(model));

      listHost.replaceChildren(...sequence.map((model) => renderRow(model)));
    }

    function renderRow(model) {
      const enabled = store.isModelEnabled(model.id);
      const blockedModel = Boolean(store.modelState(model.id).blocked);
      const isPrimary = primary?.id === model.id;
      const expanded = state.expanded.has(model.id);
      const mandatory = Boolean(model.reasoningMandatory || store.modelState(model.id).mandatory);

      const main = el('div', { class: 'model-row__main' },
        el('div', { class: 'model-row__name' },
          el('button', {
            class: 'btn--ghost',
            type: 'button',
            style: { padding: '0', fontWeight: '600', textAlign: 'start' },
            on: {
              click: () => {
                if (state.expanded.has(model.id)) state.expanded.delete(model.id);
                else state.expanded.add(model.id);
                render();
              },
            },
          }, model.name || model.id),
          isPrimary ? el('span', { class: 'badge badge--accent', text: 'اصلی' }) : null,
          blockedModel ? el('span', { class: 'badge badge--danger', text: 'حذف‌شده' }) : null,
          model.status === 'missing' ? el('span', { class: 'badge badge--warn', text: 'در دسترس نیست' }) : null,
          mandatory ? el('span', { class: 'badge badge--gold', text: 'استدلال اجباری' }) : null,
          model.reasoning && !mandatory ? el('span', { class: 'badge', text: 'استدلال' }) : null,
        ),
        el('span', { class: 'model-row__id', text: model.id }),
        el('div', { class: 'model-row__specs' },
          model.context ? el('span', { text: `${faNum(model.context)} توکن` }) : null,
          el('span', { text: model.modality || 'text->text' }),
          el('span', { text: 'رایگان' }),
        ),
      );

      const rows = [];

      if (expanded) {
        rows.push(el('dl', { class: 'model-detail', style: { gridColumn: '1 / -1' } },
          detail('شناسه', model.id),
          detail('طول زمینه', model.context ? faNum(model.context) + ' توکن' : '—'),
          detail('قیمت ورودی', priceLabel(model.promptPrice)),
          detail('قیمت خروجی', priceLabel(model.completionPrice)),
          detail('نوع ورودی', model.modality || '—'),
          detail('استدلال', model.reasoning ? (mandatory ? 'اجباری' : 'پشتیبانی می‌شود') : 'ندارد'),
          detail('وضعیت', blockedModel ? 'حذف‌شده' : model.status === 'missing' ? 'در دسترس نیست' : 'فعال در API'),
          detail('توضیح', cap(model.description || '—', 180)),
        ));
      }

      const actions = el('div', { class: 'model-row__actions' },
        el('div', { class: 'model-row__prio' },
          el('button', {
            type: 'button', title: 'بالا', 'aria-label': 'بالا بردن اولویت',
            on: { click: () => { moveModel(model.id, -1); render(); } },
          }, icon('chevronUp')),
          el('button', {
            type: 'button', title: 'پایین', 'aria-label': 'پایین بردن اولویت',
            on: { click: () => { moveModel(model.id, 1); render(); } },
          }, icon('chevronDown')),
        ),
        blockedModel
          ? el('button', {
              class: 'mini-btn', type: 'button', title: 'بازگرداندن',
              on: { click: () => { restoreModel(model.id); render(); } },
            }, icon('refresh'))
          : el('button', {
              class: 'switch', type: 'button', role: 'switch',
              'aria-checked': enabled ? 'true' : 'false',
              'aria-label': 'فعال یا غیرفعال',
              on: { click: () => { setModelEnabled(model.id, !enabled); render(); } },
            }),
        el('button', {
          class: 'mini-btn', type: 'button', title: 'آزمایش این مدل',
          on: { click: (event) => runTest(model.id, event.currentTarget) },
        }, icon('play')),
        el('button', {
          class: 'mini-btn', type: 'button', title: 'حذف از فهرست',
          on: {
            click: async () => {
              const ok = await openDialog({
                title: 'حذف مدل',
                message: `«${model.name || model.id}» از فهرست حذف و تا وقتی خودتان برنگردانید، با دریافت دوبارهٔ فهرست هم اضافه نمی‌شود.`,
                confirmLabel: 'حذف',
                danger: true,
              });
              if (!ok) return;
              removeModel(model.id);
              state.expanded.delete(model.id);
              render();
              toast('مدل حذف شد.', { type: 'info' });
            },
          },
        }, icon('trash')),
      );

      return el('div', {
        class: 'model-row' + (isPrimary ? ' is-primary' : '') + (enabled ? '' : ' is-off') +
          (model.status === 'missing' ? ' is-missing' : ''),
        style: { gridTemplateColumns: 'minmax(0, 1fr) auto' },
      }, main, actions, ...rows);
    }

    body.replaceChildren(
      ...(banner ? [banner] : []),
      primaryLine,
      statsGrid,
      el('div', { class: 'model-toolbar' }, fetchBtn, addInput),
      el('div', { class: 'model-toolbar' }, search, blockedPill, syncBtn, readCatalogueBtn),
      listHost,
      el('section', { class: 'section' },
        el('div', { class: 'section__title' }, el('span', { class: 'dot' }), 'صف تأیید'),
        el('div', { class: 'queue-box' },
          el('div', { class: 'queue-box__row' },
            el('span', { text: 'پیشنهادهای تأییدنشده' }),
            el('strong', { text: faNum(pendingQueue.count()) }),
          ),
          el('div', { class: 'queue-box__row' },
            el('span', { text: 'مدل آخرین درخواست' }),
            el('strong', { class: 'mono', style: { fontSize: '10px' }, text: store.get('lastModelUsed') || '—' }),
          ),
          el('div', { class: 'row' },
            el('button', {
              class: 'btn btn--sm btn--primary', type: 'button',
              disabled: pendingQueue.count() === 0,
              on: { click: () => { closeSheet(); openReview(); } },
            }, 'بررسی و تأیید'),
            el('button', {
              class: 'btn btn--sm btn--ghost', type: 'button',
              disabled: pendingQueue.count() === 0,
              on: {
                click: async () => {
                  const ok = await openDialog({
                    title: 'دور ریختن پیشنهادها',
                    message: 'همهٔ پیشنهادهای تأییدنشده پاک شوند؟',
                    confirmLabel: 'دور بریز',
                    danger: true,
                  });
                  if (!ok) return;
                  pendingQueue.clear();
                  render();
                },
              },
            }, 'دور ریختن'),
          ),
        ),
      ),
      el('div', { class: 'note-box' },
        'مدل‌ها از ',
        el('a', { class: 'link', href: 'https://openrouter.ai/models?max_price=0', target: '_blank', rel: 'noreferrer noopener' }, 'فهرست مدل‌های رایگان OpenRouter'),
        ' گرفته می‌شوند. فقط مدل‌هایی که قیمت ورودی و خروجی صفر دارند افزوده می‌شوند. اگر مدلی از API حذف شود، «در دسترس نیست» علامت می‌خورد ولی سابقه‌اش می‌ماند.',
      ),
    );

    sheet.setSub(el('span', {
      text: primary ? `مدل اصلی: ${primary.name}` : 'مدلی فعال نیست',
    }));
  }

  async function runFetch(button) {
    if (state.busy) return;
    state.busy = true;
    button.disabled = true;
    button.replaceChildren(el('span', { class: 'spinner' }), 'در حال دریافت…');

    const result = await fetchFreeModels();
    state.busy = false;

    if (!result.ok) {
      toast(result.error, { type: 'error' });
      render();
      return;
    }

    const merged = mergeCatalogue(result.models);
    toast(
      `${faNum(merged.total)} مدل رایگان بررسی شد — ${faNum(merged.newlyAdded)} مدل تازه افزوده شد.`,
      { type: 'success', timeout: 6000 },
    );
    render();
  }

  async function runTest(id, button) {
    if (button.disabled) return;
    button.disabled = true;
    button.replaceChildren(el('span', { class: 'spinner' }));
    const result = await testModel(id);
    button.disabled = false;
    button.replaceChildren(icon('play'));
    if (!result.ok) {
      toast(`آزمایش ${id} ناموفق: ${result.error}`, { type: 'error', timeout: 7000 });
      return;
    }
    toast(`${id} پاسخ داد (${faNum(Math.round(result.ms / 100) / 10)} ثانیه): ${cap(result.text, 60)}`, {
      type: 'success',
      timeout: 6000,
    });
  }

  function stat(value, label, tone = '') {
    return el('div', { class: 'stat' + (tone ? ` stat--${tone}` : '') },
      el('span', { class: 'stat__value', text: value }),
      el('span', { class: 'stat__label', text: label }),
    );
  }

  function detail(label, value) {
    return el('div', null, el('dt', { text: label }), el('dd', { text: value }));
  }

  function priceLabel(price) {
    if (price === undefined || price === null || price === '') return '—';
    if (String(price) === '0') return 'رایگان';
    return `$${price} / توکن`;
  }

  render();
}
