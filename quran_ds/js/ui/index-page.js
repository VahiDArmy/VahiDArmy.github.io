
```js
import { state } from '../state.js';
import { el, icon, replace } from '../utils/dom.js';
import { toFa } from '../utils/format.js';
import { loadSurah } from '../api/content.js';
import { savedCountBySurah } from '../api/saved-words.js';
import { toSurah } from '../router.js';
import { toastError } from './toast.js';

const SURAH_META = [
  [1, 'فاتحه', 'الفاتحة', 'The Opening', 'مکی', 7],
  [2, 'بقره', 'البقرة', 'The Cow', 'مدنی', 286],
  [3, 'آل‌عمران', 'آل عمران', 'Family of Imran', 'مدنی', 200],
  [4, 'نساء', 'النساء', 'The Women', 'مدنی', 176],
  [5, 'مائده', 'المائدة', 'The Table Spread', 'مدنی', 120],
  [6, 'انعام', 'الأنعام', 'The Cattle', 'مکی', 165],
  [7, 'اعراف', 'الأعراف', 'The Heights', 'مکی', 206],
  [8, 'انفال', 'الأنفال', 'The Spoils of War', 'مدنی', 75],
  [9, 'توبه', 'التوبة', 'The Repentance', 'مدنی', 129],
  [10, 'یونس', 'يونس', 'Jonah', 'مکی', 109],
  [11, 'هود', 'هود', 'Hud', 'مکی', 123],
  [12, 'یوسف', 'يوسف', 'Joseph', 'مکی', 111],
  [13, 'رعد', 'الرعد', 'The Thunder', 'مدنی', 43],
  [14, 'ابراهیم', 'إبراهيم', 'Abraham', 'مکی', 52],
  [15, 'حجر', 'الحجر', 'The Rocky Tract', 'مکی', 99],
  [16, 'نحل', 'النحل', 'The Bee', 'مکی', 128],
  [17, 'اسراء', 'الإسراء', 'The Night Journey', 'مکی', 111],
  [18, 'کهف', 'الكهف', 'The Cave', 'مکی', 110],
  [19, 'مریم', 'مريم', 'Mary', 'مکی', 98],
  [20, 'طه', 'طه', 'Ta-Ha', 'مکی', 135],
  [21, 'انبیاء', 'الأنبياء', 'The Prophets', 'مکی', 112],
  [22, 'حج', 'الحج', 'The Pilgrimage', 'مدنی', 78],
  [23, 'مؤمنون', 'المؤمنون', 'The Believers', 'مکی', 118],
  [24, 'نور', 'النور', 'The Light', 'مدنی', 64],
  [25, 'فرقان', 'الفرقان', 'The Criterion', 'مکی', 77],
  [26, 'شعراء', 'الشعراء', 'The Poets', 'مکی', 227],
  [27, 'نمل', 'النمل', 'The Ant', 'مکی', 93],
  [28, 'قصص', 'القصص', 'The Stories', 'مکی', 88],
  [29, 'عنکبوت', 'العنكبوت', 'The Spider', 'مکی', 69],
  [30, 'روم', 'الروم', 'The Romans', 'مکی', 60],
  [31, 'لقمان', 'لقمان', 'Luqman', 'مکی', 34],
  [32, 'سجده', 'السجدة', 'The Prostration', 'مکی', 30],
  [33, 'احزاب', 'الأحزاب', 'The Combined Forces', 'مدنی', 73],
  [34, 'سبأ', 'سبأ', 'Sheba', 'مکی', 54],
  [35, 'فاطر', 'فاطر', 'Originator', 'مکی', 45],
  [36, 'یس', 'يس', 'Ya Sin', 'مکی', 83],
  [37, 'صافات', 'الصافات', 'Those Who Set the Ranks', 'مکی', 182],
  [38, 'ص', 'ص', 'The Letter Sad', 'مکی', 88],
  [39, 'زمر', 'الزمر', 'The Troops', 'مکی', 75],
  [40, 'غافر', 'غافر', 'The Forgiver', 'مکی', 85],
  [41, 'فصلت', 'فصلت', 'Explained in Detail', 'مکی', 54],
  [42, 'شوری', 'الشورى', 'The Consultation', 'مکی', 53],
  [43, 'زخرف', 'الزخرف', 'The Ornaments of Gold', 'مکی', 89],
  [44, 'دخان', 'الدخان', 'The Smoke', 'مکی', 59],
  [45, 'جاثیه', 'الجاثية', 'The Crouching', 'مکی', 37],
  [46, 'احقاف', 'الأحقاف', 'The Sandhills', 'مکی', 35],
  [47, 'محمد', 'محمد', 'Muhammad', 'مدنی', 38],
  [48, 'فتح', 'الفتح', 'The Victory', 'مدنی', 29],
  [49, 'حجرات', 'الحجرات', 'The Rooms', 'مدنی', 18],
  [50, 'ق', 'ق', 'The Letter Qaf', 'مکی', 45],
  [51, 'ذاریات', 'الذاريات', 'The Winnowing Winds', 'مکی', 60],
  [52, 'طور', 'الطور', 'The Mount', 'مکی', 49],
  [53, 'نجم', 'النجم', 'The Star', 'مکی', 62],
  [54, 'قمر', 'القمر', 'The Moon', 'مکی', 55],
  [55, 'رحمن', 'الرحمن', 'The Beneficent', 'مدنی', 78],
  [56, 'واقعه', 'الواقعة', 'The Inevitable', 'مکی', 96],
  [57, 'حدید', 'الحديد', 'The Iron', 'مدنی', 29],
  [58, 'مجادله', 'المجادلة', 'The Pleading Woman', 'مدنی', 22],
  [59, 'حشر', 'الحشر', 'The Exile', 'مدنی', 24],
  [60, 'ممتحنه', 'الممتحنة', 'She That Is to Be Examined', 'مدنی', 13],
  [61, 'صف', 'الصف', 'The Ranks', 'مدنی', 14],
  [62, 'جمعه', 'الجمعة', 'Friday', 'مدنی', 11],
  [63, 'منافقون', 'المنافقون', 'The Hypocrites', 'مدنی', 11],
  [64, 'تغابن', 'التغابن', 'Mutual Disillusion', 'مدنی', 18],
  [65, 'طلاق', 'الطلاق', 'Divorce', 'مدنی', 12],
  [66, 'تحریم', 'التحريم', 'The Prohibition', 'مدنی', 12],
  [67, 'ملک', 'الملك', 'The Sovereignty', 'مکی', 30],
  [68, 'قلم', 'القلم', 'The Pen', 'مکی', 52],
  [69, 'حاقه', 'الحاقة', 'The Reality', 'مکی', 52],
  [70, 'معارج', 'المعارج', 'The Ascending Stairways', 'مکی', 44],
  [71, 'نوح', 'نوح', 'Noah', 'مکی', 28],
  [72, 'جن', 'الجن', 'The Jinn', 'مکی', 28],
  [73, 'مزمل', 'المزمل', 'The Enshrouded One', 'مکی', 20],
  [74, 'مدثر', 'المدثر', 'The Cloaked One', 'مکی', 56],
  [75, 'قیامه', 'القيامة', 'The Resurrection', 'مکی', 40],
  [76, 'انسان', 'الإنسان', 'Man', 'مدنی', 31],
  [77, 'مرسلات', 'المرسلات', 'The Emissaries', 'مکی', 50],
  [78, 'نبأ', 'النبأ', 'The Tidings', 'مکی', 40],
  [79, 'نازعات', 'النازعات', 'Those Who Drag Forth', 'مکی', 46],
  [80, 'عبس', 'عبس', 'He Frowned', 'مکی', 42],
  [81, 'تکویر', 'التكوير', 'The Overthrowing', 'مکی', 29],
  [82, 'انفطار', 'الإنفطار', 'The Cleaving', 'مکی', 19],
  [83, 'مطففین', 'المطففين', 'The Defrauding', 'مکی', 36],
  [84, 'انشقاق', 'الإنشقاق', 'The Splitting Open', 'مکی', 25],
  [85, 'بروج', 'البروج', 'The Mansions of the Stars', 'مکی', 22],
  [86, 'طارق', 'الطارق', 'The Morning Star', 'مکی', 17],
  [87, 'اعلی', 'الأعلى', 'The Most High', 'مکی', 19],
  [88, 'غاشیه', 'الغاشية', 'The Overwhelming', 'مکی', 26],
  [89, 'فجر', 'الفجر', 'The Dawn', 'مکی', 30],
  [90, 'بلد', 'البلد', 'The City', 'مکی', 20],
  [91, 'شمس', 'الشمس', 'The Sun', 'مکی', 15],
  [92, 'لیل', 'الليل', 'The Night', 'مکی', 21],
  [93, 'ضحی', 'الضحى', 'The Morning Hours', 'مکی', 11],
  [94, 'شرح', 'الشرح', 'The Relief', 'مکی', 8],
  [95, 'تین', 'التين', 'The Fig', 'مکی', 8],
  [96, 'علق', 'العلق', 'The Clot', 'مکی', 19],
  [97, 'قدر', 'القدر', 'The Power', 'مکی', 5],
  [98, 'بینه', 'البينة', 'The Clear Proof', 'مدنی', 8],
  [99, 'زلزله', 'الزلزلة', 'The Earthquake', 'مدنی', 8],
  [100, 'عادیات', 'العاديات', 'The Courser', 'مکی', 11],
  [101, 'قارعه', 'القارعة', 'The Calamity', 'مکی', 11],
  [102, 'تکاثر', 'التكاثر', 'The Rivalry in World Increase', 'مکی', 8],
  [103, 'عصر', 'العصر', 'The Declining Day', 'مکی', 3],
  [104, 'همزه', 'الهمزة', 'The Traducer', 'مکی', 9],
  [105, 'فیل', 'الفيل', 'The Elephant', 'مکی', 5],
  [106, 'قریش', 'قريش', 'Quraysh', 'مکی', 4],
  [107, 'ماعون', 'الماعون', 'The Small Kindnesses', 'مکی', 7],
  [108, 'کوثر', 'الكوثر', 'The Abundance', 'مکی', 3],
  [109, 'کافرون', 'الكافرون', 'The Disbelievers', 'مکی', 6],
  [110, 'نصر', 'النصر', 'The Divine Support', 'مدنی', 3],
  [111, 'مسد', 'المسد', 'The Palm Fiber', 'مکی', 5],
  [112, 'اخلاص', 'الإخلاص', 'The Sincerity', 'مکی', 4],
  [113, 'فلق', 'الفلق', 'The Daybreak', 'مکی', 5],
  [114, 'ناس', 'الناس', 'Mankind', 'مکی', 6],
].map(([n, fa, ar, en, rev, count]) => ({
  number: n, nameFa: fa, nameAr: ar, nameEn: en, revelation: rev, ayahCount: count,
}));

export function renderIndex(root) {
  const readState = state.get('readingState');
  const savedCounts = savedCountBySurah();

  const grid = el('div', { class: 'surah-grid' });

  for (const meta of SURAH_META) {
    const saved = savedCounts.get(String(meta.number)) || 0;
    const card = el(
      'button',
      {
        type: 'button',
        class: 'surah-card',
        onClick: () => toSurah(meta.number, 1),
        'aria-label': `سورهٔ ${meta.nameFa}`,
      },
      el('span', { class: 'surah-card__num' }, toFa(meta.number)),
      el(
        'div',
        { class: 'surah-card__body' },
        el('div', { class: 'surah-card__name-fa' }, `سورهٔ ${meta.nameFa}`),
        el('div', { class: 'surah-card__name-ar' }, meta.nameAr),
        el(
          'div',
          { class: 'surah-card__meta' },
          el('span', { class: `badge ${meta.revelation === 'مکی' ? 'badge--accent' : 'badge--info'}` }, meta.revelation),
          el('span', { class: 'badge' }, `${toFa(meta.ayahCount)} آیه`),
          saved > 0 ? el('span', { class: 'badge badge--success' }, `${toFa(saved)} واژه`) : null
        )
      ),
      el('span', { class: 'surah-card__end' }, icon('chevronLeft', 20))
    );
    grid.appendChild(card);
  }

  const nodes = [];

  if (readState && readState.surah) {
    const meta = SURAH_META[readState.surah - 1];
    nodes.push(
      el(
        'button',
        {
          type: 'button',
          class: 'continue-card',
          onClick: () => toSurah(readState.surah, readState.ayah || 1),
        },
        el('span', { class: 'continue-card__icon' }, icon('bookOpen', 24)),
        el(
          'div',
          { class: 'continue-card__body' },
          el('div', { class: 'continue-card__label' }, 'ادامهٔ تلاوت'),
          el('div', { class: 'continue-card__title' }, `سورهٔ ${meta?.nameFa || readState.surah}`),
          el('div', { class: 'continue-card__sub' },
            `آیهٔ ${toFa(readState.ayah || 1)} از ${toFa(meta?.ayahCount || 0)}`)
        ),
        el('span', { class: 'surah-card__end' }, icon('chevronLeft', 20))
      )
    );
  }

  const hero = el(
    'div',
    { style: { textAlign: 'center', padding: '20px 0 28px' } },
    el('div', { style: { fontFamily: 'var(--font-ar)', fontSize: '42px', color: 'var(--accent)', lineHeight: '1.3' } }, '۝'),
    el('div', { style: { fontSize: '14px', color: 'var(--text-muted)', marginTop: '4px' } }, 'قرآن کریم')
  );
  nodes.unshift(hero);

  nodes.push(grid);
  replace(root, ...nodes);
}

export async function prefetchFirstSurahs() {
  const toPrefetch = [1, 2, 3, 4, 5];
  for (const n of toPrefetch) {
    try { await loadSurah(n); } catch (e) { /* silent */ }
  }
}
