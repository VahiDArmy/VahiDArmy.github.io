/**
 * bookmarks.js — saved ayahs.
 */
import { store } from './store.js';
import { openSheet, closeSheet } from './sheet.js';
import { getIndex, getSurah } from './content.js';
import { el, icon, faNum, cap, toast, timeAgo } from './utils.js';

export function openBookmarks() {
  const body = el('div', { class: 'stack' },
    el('div', { class: 'skeleton', style: { height: '80px' } }),
    el('div', { class: 'skeleton', style: { height: '80px' } }),
  );

  const sheet = openSheet({
    title: 'نشان‌ها',
    sub: el('span', { text: 'آیه‌هایی که برای مرور دوباره نشان کرده‌اید' }),
    body,
    wide: true,
  });
  if (!sheet) return;

  const bookmarks = [...(store.get('bookmarks') || [])];
  if (!bookmarks.length) {
    body.replaceChildren(el('div', { class: 'empty' },
      el('span', { class: 'empty__icon' }, icon('bookmark')),
      el('strong', { text: 'هنوز آیه‌ای نشان نشده' }),
      el('p', { text: 'روی هر آیه دکمهٔ نشان را بزنید تا اینجا ذخیره شود.' }),
      el('button', {
        class: 'btn btn--sm', type: 'button',
        on: {
          click: () => {
            const last = store.get('lastRead') || { surah: 1 };
            closeSheet();
            window.location.hash = `#/s/${last.surah}`;
          },
        },
      }, 'رفتن به آخرین محل مطالعه'),
    ));
    return;
  }

  (async () => {
    const index = await getIndex().catch(() => []);
    const nameOf = (n) => index.find((item) => Number(item.n) === Number(n))?.fa || `سورهٔ ${n}`;
    const needed = [...new Set(bookmarks.map((item) => Number(item.surah)))];
    const surahs = new Map();
    await Promise.all(needed.map(async (number) => {
      try { surahs.set(number, await getSurah(number)); } catch { /* ignore */ }
    }));

    const items = bookmarks.map((bookmark) => {
      const surah = surahs.get(Number(bookmark.surah));
      const ayah = surah?.ayahs.find((entry) => entry.a === Number(bookmark.ayah));
      return el('div', { class: 'bookmark-item' },
        el('div', { class: 'bookmark-item__body' },
          el('div', { class: 'bookmark-item__ref' },
            `${nameOf(bookmark.surah)} • آیهٔ ${faNum(bookmark.ayah)} • ${timeAgo(bookmark.at)}`),
          el('div', { class: 'bookmark-item__ar', text: cap(ayah?.ar || '—', 160) }),
          ayah?.fa ? el('div', { class: 'field__hint', text: cap(ayah.fa, 140) }) : null,
        ),
        el('div', { class: 'bookmark-item__actions' },
          el('button', {
            class: 'btn btn--sm', type: 'button',
            on: {
              click: () => {
                closeSheet();
                window.location.hash = `#/s/${bookmark.surah}/a/${bookmark.ayah}`;
                setTimeout(() => {
                  document.getElementById(`a-${bookmark.ayah}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }, 220);
              },
            },
          }, icon('arrowStart'), 'بازکردن'),
          el('button', {
            class: 'mini-btn', type: 'button', title: 'حذف نشان',
            'aria-label': 'حذف نشان',
            on: {
              click: (event) => {
                store.toggleBookmark(Number(bookmark.surah), Number(bookmark.ayah));
                event.currentTarget.closest('.bookmark-item')?.remove();
                toast('نشان برداشته شد.', { type: 'info', timeout: 2000 });
                if (!store.get('bookmarks')?.length) openBookmarks();
              },
            },
          }, icon('trash')),
        ),
      );
    });

    body.replaceChildren(
      el('div', { class: 'field__hint', text: `${faNum(items.length)} آیهٔ نشان‌شده` }),
      ...items,
    );
  })().catch((err) => {
    console.error(err);
    body.replaceChildren(el('div', { class: 'empty' }, el('p', { text: 'بارگذاری نشان‌ها ناموفق بود.' })));
  });
}
