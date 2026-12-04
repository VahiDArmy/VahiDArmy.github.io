/* =========================================================================
   home.js — hero, stats, featured surahs, AI showcase, surah grid preview
   ========================================================================= */

import { getManifest } from '../data.js';
import { getLastRead } from '../store.js';
import { esc, icon, toFa, faNumber } from '../ui.js';
import { normaliseEntry, surahCard, featuredCard } from '../cards.js';

const FEATURED = [36, 55, 18, 56, 67, 59, 12, 19];

export async function mountHome(root, params, ctx) {
  const manifest = (await getManifest()).map(normaliseEntry).filter(Boolean);
  const byNumber = new Map(manifest.map((entry) => [entry.n, entry]));
  const last = getLastRead();
  const lastEntry = last ? byNumber.get(last.s) : null;

  const totalAyahs = manifest.reduce((sum, entry) => sum + (entry.ayahs || 0), 0) || 6236;
  const meccan = manifest.filter((entry) => entry.rev === 'مکی').length;
  const medinan = manifest.filter((entry) => entry.rev === 'مدنی').length;

  const featured = FEATURED.map((n) => byNumber.get(n)).filter(Boolean);
  const preview = manifest.slice(0, 12);

  document.title = 'قرآن کریم · مصحف شخصی';

  root.innerHTML = `<div class="container">
    <section class="hero">
      <div class="hero__frame">
        <i class="ornament-corner ornament-corner--tl"></i>
        <i class="ornament-corner ornament-corner--tr"></i>
        <i class="ornament-corner ornament-corner--bl"></i>
        <i class="ornament-corner ornament-corner--br"></i>

        <div class="hero__basmala">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</div>
        <span class="hero__eyebrow">${icon('sparkles')} مصحف شخصی · راست‌به‌چپ · ترجمهٔ پنهان</span>
        <h1 class="hero__title">قرآن کریم</h1>
        <p class="hero__lead">
          متن کامل عربی با ترجمهٔ فارسی، و یک ویژگی که به‌آن نیاز دارید:
          فهم <strong>یک واژه در بافت همان آیه</strong> — نه فهرستی از معانی پراکنده.
        </p>

        <div class="hero__actions">
          <a class="btn btn--gold" href="?page=read&s=1" data-nav>
            ${icon('book')} شروع از فاتحه
          </a>
          ${lastEntry ? `<a class="btn btn--ghost" href="?page=read&s=${lastEntry.n}&a=${last?.a || 1}" data-nav>
            ${icon('pin')} ادامه: ${esc(lastEntry.fa)} · آیهٔ ${toFa(last?.a || 1)}
          </a>` : `<a class="btn btn--ghost" href="?page=surahs" data-nav>
            ${icon('layers')} فهرست سوره‌ها
          </a>`}
        </div>

        <form class="hero__search" id="hero-search" role="search">
          ${icon('search')}
          <input type="search" name="q" placeholder="نام یا شمارهٔ سوره…" autocomplete="off"
                 aria-label="جستجوی سوره" />
          <kbd>/</kbd>
        </form>
        <p class="hero__hint">
          یا از <a href="?page=surahs" data-nav>فهرست کامل سوره‌ها</a> آغاز کنید — همه‌چیز با صفحه‌کلید هم کار می‌کند.
        </p>
      </div>

      <div class="stats">
        <div class="stat">
          <div class="stat__value">${toFa(manifest.length || 114)}</div>
          <div class="stat__label">سوره</div>
        </div>
        <div class="stat">
          <div class="stat__value">${faNumber(totalAyahs)}</div>
          <div class="stat__label">آیه</div>
        </div>
        <div class="stat">
          <div class="stat__value">${toFa(meccan)}</div>
          <div class="stat__label">سورهٔ مکی</div>
        </div>
        <div class="stat">
          <div class="stat__value">${toFa(medinan)}</div>
          <div class="stat__label">سورهٔ مدنی</div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="section__head">
        <div>
          <div class="section__eyebrow">پرخوانده‌ها</div>
          <h2 class="section__title">از کجا شروع کنیم؟</h2>
        </div>
        <a class="section__link" href="?page=surahs" data-nav>همهٔ سوره‌ها ${icon('chevronLeft')}</a>
      </div>
      <div class="featured">
        ${featured.map(featuredCard).join('')}
      </div>
    </section>

    <section class="section">
      <div class="section__head">
        <div>
          <div class="section__eyebrow">هوش مصنوعی</div>
          <h2 class="section__title">معنای واژه، دقیقاً همان‌جایی که نشسته است</h2>
        </div>
        <a class="section__link" href="?page=settings" data-nav>مدیریت مدل‌ها ${icon('chevronLeft')}</a>
      </div>

      <div class="showcase">
        <div class="showcase__card showcase__card--bad">
          <span class="showcase__label">${icon('close')} ترجمهٔ بی‌بافت</span>
          <div class="showcase__ar">وَبِمَعْصِيَتِي</div>
          <div class="showcase__result">گناه، معصیت</div>
          <p class="showcase__note">
            دو واژهٔ پراکنده بدون «و»، بدون نسبت، بدون جای‌گاه در جمله —
            اگر این را در ترجمه بگذارید، کل آیه از هم می‌پاشد.
          </p>
        </div>
        <div class="showcase__card showcase__card--good">
          <span class="showcase__label">${icon('check')} ترجمهٔ در بافت آیه</span>
          <div class="showcase__ar">وَبِمَعْصِيَتِي</div>
          <div class="showcase__result">و به خاطر معصیت من</div>
          <p class="showcase__note">
            عیناً همان بخش از ترجمهٔ رسمی که این واژه را می‌رساند؛ حرف «و» و
            همهٔ اجزا سرِ جای خود می‌مانند. نه کم، نه زیاد.
          </p>
        </div>
      </div>

      <div class="showcase mt-2">
        <div class="showcase__card">
          <span class="showcase__label">${icon('book')} ۱ · لمس یک واژه</span>
          <p class="showcase__note">
            روی هر واژهٔ عربی بزنید؛ همان لحظه معنی آن در بافت آیه ساخته می‌شود —
            فقط برای همان واژه، روی همان آیه.
          </p>
        </div>
        <div class="showcase__card">
          <span class="showcase__label">${icon('layers')} ۲ · اعتبارسنجی خودکار</span>
          <p class="showcase__note">
            هر پاسخ با ترجمهٔ رسمی همان آیه مقایسه می‌شود؛ اگر عیناً در متن نباشد،
            یک بار دیگر با سخت‌گیری بیشتر پرسیده و در صورت نیاز نشانه‌گذاری می‌شود.
          </p>
        </div>
        <div class="showcase__card">
          <span class="showcase__label">${icon('bookmark')} ۳ · ذخیره و ترجمهٔ مجدد</span>
          <p class="showcase__note">
            معنی هر واژه ذخیره می‌شود تا بازگشت‌ها بی‌درنگ باشند؛
            و هر زمان خواستید «ترجمهٔ مجدد» همان واژه را دوباره می‌سازد.
          </p>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="section__head">
        <div>
          <div class="section__eyebrow">فهرست</div>
          <h2 class="section__title">سوره‌ها <small>· ${toFa(manifest.length || 114)} سوره</small></h2>
        </div>
        <a class="section__link" href="?page=surahs" data-nav>جستجو و فیلتر ${icon('chevronLeft')}</a>
      </div>
      <div class="surah-grid">
        ${preview.map((entry) => surahCard(entry)).join('')}
      </div>
      <div class="center mt-3">
        <a class="btn btn--ghost" href="?page=surahs" data-nav>${icon('layers')} دیدن همهٔ سوره‌ها</a>
      </div>
    </section>

    <section class="section">
      <div class="panel center">
        <span class="tag tag--gold">${icon('sparkles')} به‌درخواست شما</span>
        <h2 class="section__title mt-1">ترجمه پیش‌فرض پنهان است</h2>
        <p class="panel__desc mt-1" style="max-width:60ch;margin-inline:auto">
          ترجمهٔ فارسی به‌صورت پیش‌فرض دیده نمی‌شود؛ هر وقت خواستید، برای یک آیه
          یا برای همهٔ آیات نمایشش دهید. ترجمهٔ واژه‌به‌واژه هم فقط با انتخاب خودتان اجرا می‌شود.
        </p>
        <div class="row row--wrap" style="justify-content:center;margin-top:14px">
          <a class="btn btn--gold" href="?page=read&s=2" data-nav>${icon('book')} باز کردن بقره</a>
          <a class="btn btn--ghost" href="?page=saved" data-nav>${icon('bookmark')} کلمات ذخیره‌شده</a>
          <a class="btn btn--ghost" href="?page=settings" data-nav>${icon('settings')} تنظیمات</a>
        </div>
      </div>
    </section>
  </div>`;

  const form = root.querySelector('#hero-search');
  form?.addEventListener('submit', (event) => {
    event.preventDefault();
    const input = form.querySelector('input[name="q"]');
    const query = String(input?.value || '').trim();
    ctx.navigate(`?page=surahs${query ? '&q=' + encodeURIComponent(query) : ''}`);
  });
}
