// ============================================================================
// principles.js — رندر کارت‌های اصول + تعامل
// ============================================================================

import { qs, el, toPersianDigits } from './utils.js';

export const PRINCIPLES = [
  {
    id: 'p1',
    num: 1,
    emoji: '🚪',
    accent: 'lime',
    title: 'اصل مشروعیت مکانی',
    titleEn: 'Principle of Spatial Legitimacy',
    tag: 'FOUNDATIONAL',
    body:
      'عمل در غرفهٔ توالت با درب بسته، مشروع است. حتی اگر صدا به کوریدور برسد، ' +
      'بار اجتماعی صدا خنثی می‌شود؛ چون ناظر منشأ صدا را به فضای مجاز نسبت می‌دهد.',
    formal:
      '<strong>صورت‌بندی:</strong> اگر مکان عمل ⊂ فضای مختص، آنگاه عمل هنجارمند است، ' +
      'مستقل از ادراک حسی ناظر.',
  },
  {
    id: 'p2',
    num: 2,
    emoji: '🚶',
    accent: 'cyan',
    title: 'اصل تداوم در ورود',
    titleEn: 'Principle of Continuity During Entry',
    tag: 'EXTENDED',
    body:
      'اگر فرد در حال ورود به غرفه باشد و درب کامل بسته نشده باشد، عمل همچنان ' +
      'در پوشش نیت سرویس‌محور است. نقص جزئی در مرز فیزیکی، حکم هنجاری را عوض نمی‌کند.',
    formal:
      '<strong>صورت‌بندی:</strong> اگر نیت سرویس‌محور قابل استنباط باشد، نقص جزئی ' +
      'در مرز فیزیکی، مشروعیت را نقض نمی‌کند.',
  },
  {
    id: 'p3',
    num: 3,
    emoji: '🧭',
    accent: 'lime',
    title: 'اصل مشروعیت مسیری',
    titleEn: 'Principle of Directional Legitimacy',
    tag: 'EXTENDED',
    body:
      'اگر فرد در کوریدور و در حال حرکت به سمت غرفه باشد، عمل در «مسیر سرویس‌محور» ' +
      'قرار می‌گیرد. با قبول تفاوت جزئی، حکم هنجاری همان است.',
    formal:
      '<strong>صورت‌بندی:</strong> اگر مسیر حرکت به سمت فضای مختص قابل استنباط باشد، ' +
      'عمل در پوشش نیت سرویس‌محور قرار می‌گیرد.',
  },
  {
    id: 'p4',
    num: 4,
    emoji: '👀',
    accent: 'amber',
    title: 'اصل نیت قابل استنباط',
    titleEn: 'Principle of Inferable Intent',
    tag: 'CRITICAL',
    body:
      'در محیط اداری بیرون از سرویس، عمل فقط تا وقتی در پوشش نیت سرویس‌محور قرار ' +
      'می‌گیرد که ناظر بتواند از موقعیت یا حرکت، آن نیت را استنباط کند. ' +
      'نیت درونی کافی نیست؛ باید در صحنه قابل استنباط باشد.',
    formal:
      '<strong>صورت‌بندی:</strong> اگر نیت واقعی موجود باشد اما هیچ نشانهٔ قابل ' +
      'استنباطی در صحنه نباشد، وضعیت هنجاری نامعین است.',
  },
  {
    id: 'p5',
    num: 5,
    emoji: '☠️',
    accent: 'danger',
    title: 'اصل ممنوعیت عادی‌سازی بدون قصد',
    titleEn: 'Principle of Prohibition of Unintentional Normalization',
    tag: 'FORBIDDEN',
    body:
      'اگر فرد بدون نیت سرویس‌محور و بدون مسیر قابل استنباط، در محیط اداری بنشیند ' +
      'و عمل کند، این دیگر «عادی‌سازی» و هنجارشکنی است و به آشفتگی (chaos) می‌انجامد.',
    formal:
      '<strong>صورت‌بندی:</strong> عادی‌سازی عمل در محیط اداری، بدون نیت سرویس‌محور ' +
      'قابل استنباط، ممنوع و موجب آشوب است.',
  },
];

export function renderPrinciples() {
  const grid = qs('#principles-grid');
  if (!grid) return;

  PRINCIPLES.forEach((p) => {
    const card = el('article', {
      class: 'principle-card',
      'data-accent': p.accent,
      'data-principle': p.id,
    });

    card.innerHTML = `
      <div class="principle-card-head">
        <div class="principle-num">PRINCIPLE ${toPersianDigits(p.num)}</div>
        <div class="principle-emoji">${p.emoji}</div>
      </div>
      <div class="principle-tag">${p.tag}</div>
      <h3 class="principle-title">${p.title}</h3>
      <div class="principle-title-en">${p.titleEn}</div>
      <p class="principle-body">${p.body}</p>
      <div class="principle-formal">${p.formal}</div>
    `;

    // اثرهوور موس
    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      card.style.setProperty('--mx', `${x}%`);
      card.style.setProperty('--my', `${y}%`);
    });

    // باز/بسته شدن
    card.addEventListener('click', () => {
      card.classList.toggle('is-expanded');
    });

    grid.appendChild(card);
  });
}
