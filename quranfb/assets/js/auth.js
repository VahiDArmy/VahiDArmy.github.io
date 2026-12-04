/* =========================================================================
   auth.js — session state + the sign-in / account sheet
   ========================================================================= */

import * as sb from './supabase.js';
import { openSheet, closeSheet, toast, icon, esc, emptyState } from './ui.js';

let session = null;
let booted = false;
let bootPromise = null;
const listeners = new Set();

export function currentSession() {
  return session;
}

export function currentUser() {
  return session?.user ?? null;
}

export function onSession(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function emit() {
  for (const listener of listeners) {
    try { listener(session); } catch (error) { console.warn(error); }
  }
}

function cleanUrl() {
  const url = new URL(window.location.href);
  let dirty = false;
  if (url.searchParams.has('code')) {
    url.searchParams.delete('code');
    dirty = true;
  }
  if (/access_token=|refresh_token=/.test(window.location.hash)) {
    dirty = true;
  }
  if (dirty) {
    const target = url.pathname + (url.search || '');
    window.history.replaceState(null, '', target);
  }
}

export function initAuth() {
  if (bootPromise) return bootPromise;
  bootPromise = (async () => {
    booted = true;
    try {
      session = await sb.getSession();
    } catch {
      session = null;
    }
    cleanUrl();

    sb.onAuthChange((nextSession) => {
      const had = Boolean(session);
      session = nextSession;
      cleanUrl();
      emit();
      if (!had && nextSession) toast('خوش آمدید؛ وارد شدید.', 'ok');
    });

    emit();
    return session;
  })();
  return bootPromise;
}

export function isBooted() {
  return booted;
}

/* ---- sheets ----------------------------------------------------------- */

function noCredentialsHtml() {
  return `
    <div class="form-note form-note--warn">
      برای ورود و ذخیرهٔ معانی، ابتدا نشانی و کلید قابل‌انتشار Supabase را در تنظیمات وارد کنید.
    </div>
    <a class="btn btn--gold btn--block mt-2" href="?page=settings" data-nav data-close>
      ${icon('settings')} رفتن به تنظیمات
    </a>`;
}

function signedInHtml() {
  const email = session?.user?.email || 'کاربر';
  return `
    <div class="wordresult">
      <div class="wordresult__label">حساب شما</div>
      <div class="wordresult__meaning" style="direction:ltr;font-family:var(--font-mono);font-size:.95rem">${esc(email)}</div>
      <div class="wordresult__meta">
        <span class="tag tag--ok">${icon('check')} وارد شده</span>
        <span>معانی ذخیره‌شده به این حساب تعلق دارند</span>
      </div>
    </div>
    <button class="btn btn--danger btn--block mt-2" type="button" data-sign-out>
      ${icon('logout')} خروج از حساب
    </button>`;
}

export function openAccountSheet() {
  openSheet({
    title: 'حساب کاربری',
    html: signedInHtml(),
    onMount(element) {
      element.querySelector('[data-sign-out]')?.addEventListener('click', async (event) => {
        const button = event.currentTarget;
        button.disabled = true;
        try {
          await sb.signOut();
          session = null;
          emit();
          closeSheet();
          toast('از حساب خارج شدید.', 'info');
        } catch (error) {
          button.disabled = false;
          toast(error?.message || 'خروج ناموفق بود.', 'bad');
        }
      });
    }
  });
}

export function openAuthSheet({ reason = '' } = {}) {
  if (session) {
    openAccountSheet();
    return;
  }

  if (!sb.hasCredentials()) {
    openSheet({ title: 'ورود', html: noCredentialsHtml() });
    return;
  }

  const html = `
    ${reason ? `<div class="form-note">${esc(reason)}</div>` : ''}
    <p class="panel__desc mt-2">
      با ایمیل وارد شوید؛ یک پیوند ورود یک‌بارمصرف برایتان فرستاده می‌شود — بدون رمز عبور.
    </p>
    <form data-auth-form novalidate>
      <div class="field">
        <label class="field__label" for="auth-email">ایمیل</label>
        <input class="input" id="auth-email" name="email" type="email" inputmode="email"
               autocomplete="email" dir="ltr" placeholder="you@example.com" required />
      </div>
      <button class="btn btn--gold btn--block" type="submit" data-auth-submit>
        ${icon('mail')} ارسال پیوند ورود
      </button>
      <p class="field__hint mt-2">
        پس از کلیک روی پیوند در ایمیل، دوباره به همین صفحه بازمی‌گردید و وارد می‌شوید.
      </p>
    </form>`;

  openSheet({
    title: 'ورود با ایمیل',
    html,
    onMount(element) {
      const form = element.querySelector('[data-auth-form]');
      form?.addEventListener('submit', async (event) => {
        event.preventDefault();
        const input = form.querySelector('#auth-email');
        const submit = form.querySelector('[data-auth-submit]');
        const email = String(input?.value || '').trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
          toast('ایمیل معتبر وارد کنید.', 'warn');
          input?.focus();
          return;
        }
        submit.disabled = true;
        submit.innerHTML = `<span class="loader"></span> در حال ارسال…`;
        try {
          await sb.signInWithEmail(email);
          const body = form.closest('.sheet__body');
          if (body) {
            body.innerHTML = `
              <div class="empty">
                <span class="empty__icon">${icon('mail')}</span>
                <h3 class="empty__title">پیوند ورود فرستاده شد</h3>
                <p class="empty__text">
                  ایمیل <span class="mono">${esc(email)}</span> را ببینید و روی پیوند ورود بزنید.
                  اگر نامه را نمی‌بینید، پوشهٔ هرزنامه را هم بررسی کنید.
                </p>
                <button class="btn btn--ghost" type="button" data-close>باشه</button>
              </div>`;
          }
        } catch (error) {
          submit.disabled = false;
          submit.innerHTML = `${icon('mail')} ارسال پیوند ورود`;
          toast(error?.message || 'ارسال پیوند ناموفق بود.', 'bad');
        }
      });
    }
  });
}

export function requireAuth(reason) {
  if (session) return true;
  openAuthSheet({ reason });
  return false;
}

export function userInitial() {
  const email = session?.user?.email || '';
  const letter = email.trim().charAt(0).toUpperCase();
  return letter || '?';
}
