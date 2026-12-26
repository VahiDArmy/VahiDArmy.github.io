import { DATA } from '../data/istighfar.js';
import { buildVerseCard } from '../components/verseCard.js';
import { initReveal } from '../effects/reveal.js';
import { initHotWords } from '../effects/hotWords.js';
import { initRail } from '../components/rail.js';

const HERO = `
<header class="hero">
  <div class="hero-rings" aria-hidden="true">
    <div class="ring r1"></div>
    <div class="ring r2"></div>
    <div class="ring r3"></div>
    <div class="ring r4"></div>
  </div>

  <div class="hero-inner">
    <div class="kicker">مُناجات</div>
    <h1 class="hero-title" dir="rtl">أَسْتَغْفِرُ اللَّهَ</h1>
    <p class="hero-sub">دعای استغفار &nbsp;·&nbsp; <b>۲۹</b> فراز &nbsp;·&nbsp; <b>۸۷۶</b> واژه</p>

    <div class="hero-orn" aria-hidden="true">
      <svg width="260" height="22" viewBox="0 0 260 22" fill="none">
        <line x1="0" y1="11" x2="98" y2="11" stroke="#f2cf96" stroke-opacity=".28"/>
        <line x1="162" y1="11" x2="260" y2="11" stroke="#f2cf96" stroke-opacity=".28"/>
        <path d="M130 2 L134 7 L139 11 L134 15 L130 20 L126 15 L121 11 L126 7 Z" fill="#f2cf96" fill-opacity=".85"/>
        <circle cx="108" cy="11" r="1.6" fill="#f2cf96" fill-opacity=".55"/>
        <circle cx="152" cy="11" r="1.6" fill="#f2cf96" fill-opacity=".55"/>
        <circle cx="118" cy="11" r="1" fill="#7fe3ff" fill-opacity=".6"/>
        <circle cx="142" cy="11" r="1" fill="#7fe3ff" fill-opacity=".6"/>
      </svg>
    </div>

    <a class="scroll-cue" href="#content" data-scroll-cue>
      <span>فرود آی</span>
      <span class="bar"></span>
    </a>
  </div>
</header>`;

const FOOTER = `
<footer>
  <div class="f-orn"></div>
  <div class="f-ar" dir="rtl">رَبَّنَا اغْفِرْ لَنَا</div>
  <div>پایانِ فرازهای بیست‌ونه‌گانه</div>
</footer>`;

export const istighfarView = {
  mount(host) {
    document.title = 'دعای استغفار — فرازهای ۲۹‌گانه';

    host.innerHTML = `${HERO}<main id="content"></main>${FOOTER}`;

    const content = host.querySelector('#content');
    DATA.forEach((words, si) => content.appendChild(buildVerseCard(words, si)));

    const verses = host.querySelectorAll('.verse');
    const cleanupReveal = initReveal(verses);
    const cleanupHot = initHotWords(content);
    const cleanupRail = initRail(verses);

    const cue = host.querySelector('[data-scroll-cue]');
    const onCue = (e) => {
      e.preventDefault();
      content.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    cue.addEventListener('click', onCue);

    return () => {
      cleanupReveal();
      cleanupHot();
      cleanupRail();
      cue.removeEventListener('click', onCue);
    };
  }
};
