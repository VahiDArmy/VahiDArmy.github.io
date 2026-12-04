/* =========================================================================
   app.js — chrome, router, theme, keyboard, global wiring
   ========================================================================= */

import { CONFIG } from './config.js';
import { getSettings, patchSettings, onSettings, getLastRead } from './store.js';
import { icon, esc, closeSheet, isSheetOpen } from './ui.js';
import { initAuth, currentSession, onSession, openAuthSheet, openAccountSheet, userInitial } from './auth.js';
import { mountSurahs } from './views/surahs.js';
import { mountReader } from './views/reader.js';
import { mountSaved } from './views/saved.js';
import { mountSettings } from './views/settings.js';

const NAV = [
  { key: 'home', label: 'خانه', iconName: 'home' },
  { key: 'surahs', label: 'سوره‌ها', iconName: 'book' },
  { key: 'saved', label: 'ذخیره‌ها', iconName: 'bookmark' },
  { key: 'settings', label: 'تنظیمات', iconName: 'settings' }
];

const ROUTES = {
  surahs: mountSurahs,
  read: mountReader,
  saved: mountSaved,
  settings: mountSettings
};

let activePage = 'home';
let currentUnmount = null;
let progressTimer = 0;

/* ---- chrome ----------------------------------------------------------- */

function authChip() {
  const session = currentSession();
  if (session) {
    return `<button class="authchip" type="button" data-auth-button aria-label="حساب کاربری">
      <span class="authchip__dot">${esc(userInitial())}</span>
      <span class="authchip__label" dir="ltr">${esc(session.user?.email || 'حساب من')}</span>
    </button>`;
  }
  return `<button class="authchip" type="button" data-auth-button aria-label="ورود">
    <span class="authchip__dot">${icon('user')}</span>
    <span class="authchip__label">ورود</span>
  </button>`;
}

/* خانه همان محل آخرین مطالعه است؛ در نمایشگر، تب خانه فعال می‌شود. */
function isActive(page, key) {
  if (page === key) return true;
  return page === 'read' && key === 'home';
}

function headerHTML(page) {
  const settings = getSettings();
  const isLight = settings.theme === 'light';
  return `<div class="container topbar__inner">
    <a class="brand" href="?page=home" data-nav aria-label="${esc(CONFIG.appName)}">
      <span class="brand__mark"><span></span></span>
      <span class="brand__text">
        <span class="brand__name">${esc(CONFIG.appName)}</span>
        <span class="brand__sub">مصحف شخصی · RTL</span>
      </span>
    </a>

    <nav class="nav" aria-label="ناوبری">
      ${NAV.map((item) => `<a class="nav__link" href="?page=${item.key}" data-nav
        ${isActive(page, item.key) ? 'aria-current="page"' : ''}>${item.label}</a>`).join('')}
    </nav>

    <form class="topbar__search" id="global-search" role="search">
      ${icon('search')}
      <input type="search" name="q" placeholder="جستجوی سوره…" autocomplete="off"
             aria-label="جستجوی سوره" />
    </form>

    <button class="iconbtn" type="button" data-theme-toggle
            aria-label="${isLight ? 'حالت تاریک' : 'حالت روشن'}"
            title="${isLight ? 'حالت تاریک' : 'حالت روشن'}">
      ${icon(isLight ? 'moon' : 'sun')}
    </button>

    ${authChip()}
  </div>`;
}

function tabbarHTML(page) {
  return NAV.map((item) => `<a class="tabbar__link" href="?page=${item.key}" data-nav
    ${isActive(page, item.key) ? 'aria-current="page"' : ''}>
    ${icon(item.iconName)}
    <span>${item.label}</span>
  </a>`).join('');
}

function footerHTML() {
  return `<div class="container footer__inner">
    <div class="footer__brand">
      <span class="brand__mark"><span></span></span>
      <div class="brand__name">${esc(CONFIG.appName)}</div>
    </div>
    <div class="footer__links">
      <a href="?page=surahs" data-nav>فهرست سوره‌ها</a>
      <a href="?page=saved" data-nav>کلمات ذخیره‌شده</a>
      <a href="?page=settings" data-nav>تنظیمات و مدل‌ها</a>
    </div>
  </div>`;
}

function renderChrome(page) {
  const topbar = document.getElementById('topbar');
  const tabbar = document.getElementById('tabbar');
  const footer = document.getElementById('footer');
  if (topbar) topbar.innerHTML = headerHTML(page);
  if (tabbar) tabbar.innerHTML = tabbarHTML(page);
  if (footer) footer.innerHTML = footerHTML();
}

/* ---- theme / visual settings ----------------------------------------- */

export function applyVisuals() {
  const settings = getSettings();
  const html = document.documentElement;
  html.dataset.theme = settings.theme === 'light' ? 'light' : 'dark';
  html.dataset.quran = settings.quranFont === 'scheherazade' ? 'scheherazade' : 'amiri';
  html.style.setProperty('--read-scale', String(settings.scale || 1));
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', settings.theme === 'light' ? '#f4ede0' : '#07090e');
}

function toggleTheme() {
  const next = getSettings().theme === 'light' ? 'dark' : 'light';
  patchSettings({ theme: next });
  applyVisuals();
  renderChrome(activePage);
}

/* ---- router ----------------------------------------------------------- */

function currentParams() {
  return new URLSearchParams(window.location.search);
}

export function navigate(url, { replace = false } = {}) {
  let next;
  try {
    next = new URL(url, window.location.href);
  } catch {
    return;
  }
  if (next.origin !== window.location.origin) {
    window.location.assign(next.href);
    return;
  }
  const target = next.pathname + next.search;
  if (replace) window.history.replaceState(null, '', target);
  else window.history.pushState(null, '', target);
  render();
}

function startProgress() {
  const element = document.getElementById('progress');
  const bar = element?.firstElementChild;
  if (!element || !bar) return;
  window.clearTimeout(progressTimer);
  element.classList.add('is-on');
  bar.style.width = '12%';
  window.setTimeout(() => { bar.style.width = '46%'; }, 90);
  window.setTimeout(() => { bar.style.width = '72%'; }, 420);
}

function endProgress() {
  const element = document.getElementById('progress');
  const bar = element?.firstElementChild;
  if (!element || !bar) return;
  bar.style.width = '100%';
  progressTimer = window.setTimeout(() => {
    element.classList.remove('is-on');
    bar.style.width = '0%';
  }, 260);
}

/* موقعیت ادامهٔ مطالعه: آخرین آیهٔ خوانده‌شده، یا آغاز قرآن. */
function resumeTarget() {
  const last = getLastRead();
  const s = Number(last?.s);
  const a = Number(last?.a);
  return {
    s: Number.isInteger(s) && s >= 1 && s <= 114 ? s : 1,
    a: Number.isInteger(a) && a >= 1 ? a : 1
  };
}

export async function render() {
  let params = currentParams();
  const requested = params.get('page') || 'home';
  let page = Object.prototype.hasOwnProperty.call(ROUTES, requested) ? requested : 'home';

  /* خانه = آخرین آیهٔ خوانده‌شده؛ آدرس به همان جای خواندن تبدیل می‌شود. */
  if (page === 'home') {
    const target = resumeTarget();
    const url = `?page=read&s=${target.s}&a=${target.a}`;
    if (window.location.search !== url) {
      try { window.history.replaceState(null, '', url); } catch { /* ignore */ }
    }
    params = new URLSearchParams({ page: 'read', s: String(target.s), a: String(target.a) });
    page = 'read';
  }

  activePage = page;
  if (typeof currentUnmount === 'function') {
    try { currentUnmount(); } catch (error) { console.warn(error); }
  }
  currentUnmount = null;
  closeSheet();
  renderChrome(page);

  const root = document.getElementById('view');
  if (!root) return;
  window.scrollTo(0, 0);
  startProgress();

  try {
    const unmount = await ROUTES[page](root, params, { navigate, page });
    if (typeof unmount === 'function') currentUnmount = unmount;
  } catch (error) {
    console.error('[app] view failed', error);
    root.innerHTML = `<div class="container">
      <div class="empty mt-3">
        <span class="empty__icon">${icon('info')}</span>
        <h3 class="empty__title">این صفحه بارگذاری نشد</h3>
        <p class="empty__text">${esc(error?.message || 'خطای نامشخص')}</p>
        <a class="btn btn--ghost" href="?page=home" data-nav>بازگشت به خانه</a>
      </div>
    </div>`;
  }

  endProgress();
}

/* ---- global wiring ---------------------------------------------------- */

function bindGlobal() {
  document.addEventListener('click', (event) => {
    const navLink = event.target.closest('a[data-nav]');
    if (navLink && !event.metaKey && !event.ctrlKey && !event.shiftKey && event.button === 0) {
      event.preventDefault();
      if (navLink.hasAttribute('data-close')) closeSheet();
      navigate(navLink.getAttribute('href'));
      return;
    }

    if (event.target.closest('[data-theme-toggle]')) {
      toggleTheme();
      return;
    }

    const authButton = event.target.closest('[data-auth-button]');
    if (authButton) {
      if (currentSession()) openAccountSheet();
      else openAuthSheet();
    }
  });

  document.addEventListener('submit', (event) => {
    const form = event.target;
    if (form instanceof HTMLFormElement && form.id === 'global-search') {
      event.preventDefault();
      const input = form.querySelector('input[name="q"]');
      const query = String(input?.value || '').trim();
      navigate(`?page=surahs${query ? '&q=' + encodeURIComponent(query) : ''}`);
    }
  });

  document.addEventListener('keydown', (event) => {
    const tag = document.activeElement?.tagName?.toLowerCase();
    const typing = tag === 'input' || tag === 'textarea' || tag === 'select' ||
      document.activeElement?.isContentEditable;

    if (event.key === 'Escape' && isSheetOpen()) {
      closeSheet();
      return;
    }
    if (event.key === '/' && !typing) {
      const search = document.querySelector('#global-search input, #hero-search input');
      if (search) {
        event.preventDefault();
        search.focus();
        search.select?.();
      }
    }
  });

  window.addEventListener('popstate', () => render());

  onSettings(() => {
    applyVisuals();
    renderChrome(activePage);
  });

  onSession(() => {
    renderChrome(activePage);
  });
}

/* ---- boot ------------------------------------------------------------- */

async function boot() {
  applyVisuals();
  bindGlobal();
  await initAuth();
  await render();
}

boot();
