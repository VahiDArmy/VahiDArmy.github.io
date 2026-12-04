/* =========================================================================
   surahs.js — full index with live search and revelation filters
   ========================================================================= */

import { getManifest } from '../data.js';
import { esc, icon, toFa, debounce, emptyState } from '../ui.js';
import { normaliseEntry, surahCard } from '../cards.js';

const REVELATIONS = ['همه', 'مکی', 'مدنی'];

export async function mountSurahs(root, params, ctx) {
  const manifest = (await getManifest()).map(normaliseEntry).filter(Boolean);
  document.title = 'سوره‌ها · قرآن کریم';

  const state = {
    query: String(params.get('q') || ''),
    revelation: 'همه',
    view: 'grid'
  };

  root.innerHTML = `<div class="container">
    <div class="section__head" style="margin-top:clamp(20px,4vw,40px)">
      <div>
        <div class="section__eyebrow">فهرست</div>
        <h1 class="section__title">سوره‌های قرآن <small>· ${toFa(manifest.length || 114)} سوره</small></h1>
      </div>
      <a class="section__link" href="?page=home" data-nav>${icon('arrowLeft')} خانه</a>
    </div>

    <div class="panel">
      <div class="input-group">
        <div style="position:relative;flex:1">
          ${icon('search', 'search-inline')}
          <input class="input" id="surah-search" type="search" placeholder="نام فارسی، نام عربی، شماره یا معنی انگلیسی…"
                 value="${esc(state.query)}" autocomplete="off" aria-label="جستجوی سوره"
                 style="padding-inline-start:40px" />
        </div>
      </div>

      <div class="filters mt-2">
        ${REVELATIONS.map((label) => `<button class="chip" type="button" data-rev="${esc(label)}"
          aria-pressed="${state.revelation === label}">${esc(label)}</button>`).join('')}
        <span class="spacer"></span>
        <span class="tag" id="result-count"></span>
        <button class="chip" type="button" data-view-toggle>${icon('layers')} نمایش فشرده</button>
      </div>
    </div>

    <div class="surah-grid" id="surah-grid"></div>
    <div id="surah-empty" class="hidden"></div>
  </div>`;

  const grid = root.querySelector('#surah-grid');
  const empty = root.querySelector('#surah-empty');
  const count = root.querySelector('#result-count');
  const search = root.querySelector('#surah-search');
  const viewToggle = root.querySelector('[data-view-toggle]');

  const matches = (entry) => {
    const query = state.query.trim().toLowerCase();
    if (state.revelation !== 'همه' && entry.rev !== state.revelation) return false;
    if (!query) return true;
    const haystack = [
      String(entry.n),
      toFa(entry.n),
      entry.fa,
      entry.ar,
      entry.en,
      entry.rev
    ].join(' ').toLowerCase();
    return haystack.includes(query);
  };

  const draw = () => {
    const list = manifest.filter(matches);
    count.textContent = `${toFa(list.length)} سوره`;
    if (!list.length) {
      grid.innerHTML = '';
      empty.classList.remove('hidden');
      empty.innerHTML = emptyState({
        iconName: 'search',
        title: 'سوره‌ای پیدا نشد',
        text: 'املای دیگری را امتحان کنید، یا فیلتر مکّی/مدنی را بردارید.',
        action: '<button class="btn btn--ghost" type="button" data-reset>پاک کردن جستجو</button>'
      });
      empty.querySelector('[data-reset]')?.addEventListener('click', () => {
        state.query = '';
        state.revelation = 'همه';
        search.value = '';
        root.querySelectorAll('[data-rev]').forEach((chip) => {
          chip.setAttribute('aria-pressed', String(chip.dataset.rev === 'همه'));
        });
        draw();
      });
      return;
    }
    empty.classList.add('hidden');
    grid.innerHTML = list.map((entry) => surahCard(entry)).join('');
  };

  draw();

  search?.addEventListener('input', debounce(() => {
    state.query = search.value;
    draw();
  }, 140));

  search?.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    const first = manifest.filter(matches)[0];
    if (first) ctx.navigate(`?page=read&s=${first.n}`);
  });

  root.querySelectorAll('[data-rev]').forEach((chip) => {
    chip.addEventListener('click', () => {
      state.revelation = chip.dataset.rev;
      root.querySelectorAll('[data-rev]').forEach((other) => {
        other.setAttribute('aria-pressed', String(other === chip));
      });
      draw();
    });
  });

  viewToggle?.addEventListener('click', () => {
    state.view = state.view === 'grid' ? 'list' : 'grid';
    grid.style.gridTemplateColumns = state.view === 'list' ? '1fr' : '';
    viewToggle.innerHTML = state.view === 'list'
      ? `${icon('layers')} نمایش شبکه‌ای`
      : `${icon('layers')} نمایش فشرده`;
  });

  search?.focus({ preventScroll: true });
}
