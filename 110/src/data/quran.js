const OWNER = 'vahidarmy';
const REPO = 'vahidarmy.github.io';
const BRANCH = 'master';

const LAST_READ_PATH = '110/last-read.json';
const WBW_DIR_PATH = '110/wbw';
const MODELS_CONFIG_PATH = '110/ai-models.json';

const LS_TOKEN = 'gh_pat_110';
const LS_LAST = 'last_read_110_v1';
const LS_SHA = 'gh_sha_110';
const LS_SCALE = 'q_font_scale_v1';
const LS_OR_KEY = 'or_key_110';
const LS_OR_MODEL = 'or_model_110';
const LS_FAILED_MODELS = 'quran_failed_models_v1';
const LS_CUSTOM_MODELS = 'quran_custom_models_v1';

const LS_GEMINI_KEY = 'gemini_key_110';
const LS_GEMINI_MODEL = 'gemini_model_110';
const LS_GEMINI_FAILED = 'gemini_failed_models_v1';
const LS_AI_PROVIDER = 'ai_provider_110';

const DEFAULT_OR_MODEL = 'openrouter/free';
const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
const GEMINI_BASE = 'https://generativelanguage.googleapis.com/v1beta';

export const SURAHS = [
  {number:1,name_fa:"فاتحه",name_ar:"سُوْرَةُ الْفَاتِحَةِ",name_en:"The Opening",revelation:"مکی",ayah_count:7},
  {number:2,name_fa:"بقره",name_ar:"سُوْرَةُ البَقَرَةِ",name_en:"The Cow",revelation:"مدنی",ayah_count:286},
  {number:3,name_fa:"آل عمران",name_ar:"سُوْرَةُ اٰلِ عِمْرٰنَ",name_en:"The Family of Imraan",revelation:"مدنی",ayah_count:200},
  {number:4,name_fa:"نساء",name_ar:"سُوْرَةُ النِّسَآءِ",name_en:"The Women",revelation:"مدنی",ayah_count:176},
  {number:5,name_fa:"مائده",name_ar:"سُوْرَةُ المَآئِدَةِ",name_en:"The Table",revelation:"مدنی",ayah_count:120},
  {number:6,name_fa:"انعام",name_ar:"سُوْرَةُ الْاَنْعَامِ",name_en:"The Cattle",revelation:"مکی",ayah_count:165},
  {number:7,name_fa:"اعراف",name_ar:"سُوْرَةُ الْاَعْرَافِ",name_en:"The Heights",revelation:"مکی",ayah_count:206},
  {number:8,name_fa:"انفال",name_ar:"سُوْرَةُ الْاَنْفَالِ",name_en:"The Spoils of War",revelation:"مدنی",ayah_count:75},
  {number:9,name_fa:"توبه",name_ar:"سُوْرَةُ التَّوْبَةِ",name_en:"The Repentance",revelation:"مدنی",ayah_count:129},
  {number:10,name_fa:"یونس",name_ar:"سُوْرَةُ يُوْنُسَ",name_en:"Jonas",revelation:"مکی",ayah_count:109},
  {number:11,name_fa:"هود",name_ar:"سُوْرَةُ هُوْدٍ",name_en:"Hud",revelation:"مکی",ayah_count:123},
  {number:12,name_fa:"یوسف",name_ar:"سُوْرَةُ يُوسُفَ",name_en:"Joseph",revelation:"مکی",ayah_count:111},
  {number:13,name_fa:"رعد",name_ar:"سُوْرَةُ الرَّعْدِ",name_en:"The Thunder",revelation:"مدنی",ayah_count:43},
  {number:14,name_fa:"ابراهیم",name_ar:"سُوْرَةُ اِبْرَاهِيْمَ",name_en:"Abraham",revelation:"مکی",ayah_count:52},
  {number:15,name_fa:"حجر",name_ar:"سُوْرَةُ الْحِجْرِ",name_en:"The Rock",revelation:"مکی",ayah_count:99},
  {number:16,name_fa:"نحل",name_ar:"سُوْرَةُ النَّحْلِ",name_en:"The Bee",revelation:"مکی",ayah_count:128},
  {number:17,name_fa:"اسراء",name_ar:"سُوْرَةُ الإِسۡرَاءِ",name_en:"The Night Journey",revelation:"مکی",ayah_count:111},
  {number:18,name_fa:"کهف",name_ar:"سُوْرَةُ الْكَهْفِ",name_en:"The Cave",revelation:"مکی",ayah_count:110},
  {number:19,name_fa:"مریم",name_ar:"سُوْرَةُ مَرْيَمَ",name_en:"Mary",revelation:"مکی",ayah_count:98},
  {number:20,name_fa:"طه",name_ar:"سُوْرَةُ طٰهٰ",name_en:"Taa-Haa",revelation:"مکی",ayah_count:135},
  {number:21,name_fa:"انبیاء",name_ar:"سُوْرَةُ الْاَنْۣبِيَآءِ",name_en:"The Prophets",revelation:"مکی",ayah_count:112},
  {number:22,name_fa:"حج",name_ar:"سُوْرَةُ الْحَجِّ",name_en:"The Pilgrimage",revelation:"مدنی",ayah_count:78},
  {number:23,name_fa:"مؤمنون",name_ar:"سُوْرَةُ الْمُؤْمِنُوْنَ",name_en:"The Believers",revelation:"مکی",ayah_count:118},
  {number:24,name_fa:"نور",name_ar:"سُوْرَةُ النُّوْرِ",name_en:"The Light",revelation:"مدنی",ayah_count:64},
  {number:25,name_fa:"فرقان",name_ar:"سُوْرَةُ الْفُرْقَانِ",name_en:"The Criterion",revelation:"مکی",ayah_count:77},
  {number:26,name_fa:"شعراء",name_ar:"سُوْرَةُ الشُّعَرَآءِ",name_en:"The Poets",revelation:"مکی",ayah_count:227},
  {number:27,name_fa:"نمل",name_ar:"سُوْرَةُ النَّمْلِ",name_en:"The Ant",revelation:"مکی",ayah_count:93},
  {number:28,name_fa:"قصص",name_ar:"سُوْرَةُ الْقَصَصِ",name_en:"The Stories",revelation:"مکی",ayah_count:88},
  {number:29,name_fa:"عنکبوت",name_ar:"سُوْرَةُ الْعَنْكَبُوْتِ",name_en:"The Spider",revelation:"مکی",ayah_count:69},
  {number:30,name_fa:"روم",name_ar:"سُوْرَةُ الرُّوْمِ",name_en:"The Romans",revelation:"مکی",ayah_count:60},
  {number:31,name_fa:"لقمان",name_ar:"سُوْرَةُ لُقْمَانَ",name_en:"Luqman",revelation:"مکی",ayah_count:34},
  {number:32,name_fa:"سجده",name_ar:"سُوْرَةُ السَّجْدَةِ",name_en:"The Prostration",revelation:"مکی",ayah_count:30},
  {number:33,name_fa:"احزاب",name_ar:"سُوْرَةُ الْاَحْزَابِ",name_en:"The Clans",revelation:"مدنی",ayah_count:73},
  {number:34,name_fa:"سبأ",name_ar:"سُوْرَةُ سَبَاٍ",name_en:"Sheba",revelation:"مکی",ayah_count:54},
  {number:35,name_fa:"فاطر",name_ar:"سُوْرَةُ فَاطِرٍ",name_en:"The Originator",revelation:"مکی",ayah_count:45},
  {number:36,name_fa:"یس",name_ar:"سُوْرَةُ يٰسٓ",name_en:"Yaseen",revelation:"مکی",ayah_count:83},
  {number:37,name_fa:"صافات",name_ar:"سُوْرَةُ الصَّافَّاتِ",name_en:"Those drawn up in Ranks",revelation:"مکی",ayah_count:182},
  {number:38,name_fa:"ص",name_ar:"سُوْرَةُ صٓ",name_en:"The letter Saad",revelation:"مکی",ayah_count:88},
  {number:39,name_fa:"زمر",name_ar:"سُوْرَةُ الزُّمَرِ",name_en:"The Groups",revelation:"مکی",ayah_count:75},
  {number:40,name_fa:"غافر",name_ar:"سُوْرَةُ الْمُؤْمِنِ",name_en:"The Forgiver",revelation:"مکی",ayah_count:85},
  {number:41,name_fa:"فصلت",name_ar:"سُوْرَةُ فُصِّلَتۡ",name_en:"Explained in detail",revelation:"مکی",ayah_count:54},
  {number:42,name_fa:"شوری",name_ar:"سُوْرَةُ الشُّوْرٰي",name_en:"Consultation",revelation:"مکی",ayah_count:53},
  {number:43,name_fa:"زخرف",name_ar:"سُوْرَةُ الزُّخْرُفِ",name_en:"Ornaments of gold",revelation:"مکی",ayah_count:89},
  {number:44,name_fa:"دخان",name_ar:"سُوْرَةُ الدُّخَانِ",name_en:"The Smoke",revelation:"مکی",ayah_count:59},
  {number:45,name_fa:"جاثیه",name_ar:"سُوْرَةُ الْجَاثِيَةِ",name_en:"Crouching",revelation:"مکی",ayah_count:37},
  {number:46,name_fa:"احقاف",name_ar:"سُوْرَةُ الْاَحْقَافِ",name_en:"The Dunes",revelation:"مکی",ayah_count:35},
  {number:47,name_fa:"محمد",name_ar:"سُوْرَةُ مُحَمَّدٍ",name_en:"Muhammad",revelation:"مدنی",ayah_count:38},
  {number:48,name_fa:"فتح",name_ar:"سُوْرَةُ الْفَتْحِ",name_en:"The Victory",revelation:"مدنی",ayah_count:29},
  {number:49,name_fa:"حجرات",name_ar:"سُوْرَةُ الْحُجُراتِ",name_en:"The Inner Apartments",revelation:"مدنی",ayah_count:18},
  {number:50,name_fa:"ق",name_ar:"سُوْرَةُ قٓ",name_en:"The letter Qaaf",revelation:"مکی",ayah_count:45},
  {number:51,name_fa:"ذاریات",name_ar:"سُوْرَةُ الذَّارِياتِ",name_en:"The Winnowing Winds",revelation:"مکی",ayah_count:60},
  {number:52,name_fa:"طور",name_ar:"سُوْرَةُ الطُّوْرِ",name_en:"The Mount",revelation:"مکی",ayah_count:49},
  {number:53,name_fa:"نجم",name_ar:"سُوْرَةُ النَّجْمِ",name_en:"The Star",revelation:"مکی",ayah_count:62},
  {number:54,name_fa:"قمر",name_ar:"سُوْرَةُ الْقَمَرِ",name_en:"The Moon",revelation:"مکی",ayah_count:55},
  {number:55,name_fa:"الرحمن",name_ar:"سُوْرَةُ الرَّحْمٰنِ",name_en:"The Beneficent",revelation:"مدنی",ayah_count:78},
  {number:56,name_fa:"واقعه",name_ar:"سُوْرَةُ الْوَاقِعَةِ",name_en:"The Inevitable",revelation:"مکی",ayah_count:96},
  {number:57,name_fa:"حدید",name_ar:"سُوْرَةُ الْحَدِيْدِ",name_en:"The Iron",revelation:"مدنی",ayah_count:29},
  {number:58,name_fa:"مجادله",name_ar:"سُوْرَةُ الْمُجَادَلَةِ",name_en:"The Pleading Woman",revelation:"مدنی",ayah_count:22},
  {number:59,name_fa:"حشر",name_ar:"سُوْرَةُ الْحَشْرِ",name_en:"The Exile",revelation:"مدنی",ayah_count:24},
  {number:60,name_fa:"ممتحنه",name_ar:"سُوْرَةُ الْمُمْتَحِنَةِ",name_en:"She that is to be examined",revelation:"مدنی",ayah_count:13},
  {number:61,name_fa:"صف",name_ar:"سُوْرَةُ الصَّفِّ",name_en:"The Ranks",revelation:"مدنی",ayah_count:14},
  {number:62,name_fa:"جمعه",name_ar:"سُوْرَةُ الْجُمُعَةِ",name_en:"Friday",revelation:"مدنی",ayah_count:11},
  {number:63,name_fa:"منافقون",name_ar:"سُوْرَةُ الْمُنَافِقُوْنَ",name_en:"The Hypocrites",revelation:"مدنی",ayah_count:11},
  {number:64,name_fa:"تغابن",name_ar:"سُوْرَةُ التَّغَابُنِ",name_en:"Mutual Disillusion",revelation:"مدنی",ayah_count:18},
  {number:65,name_fa:"طلاق",name_ar:"سُوْرَةُ الطَّلَاقِ",name_en:"Divorce",revelation:"مدنی",ayah_count:12},
  {number:66,name_fa:"تحریم",name_ar:"سُوْرَةُ التَّحْرِيْمِ",name_en:"The Prohibition",revelation:"مدنی",ayah_count:12},
  {number:67,name_fa:"ملک",name_ar:"سُوْرَةُ الْمُلْكِ",name_en:"The Sovereignty",revelation:"مکی",ayah_count:30},
  {number:68,name_fa:"قلم",name_ar:"سُوْرَةُ الْقَلَمِ",name_en:"The Pen",revelation:"مکی",ayah_count:52},
  {number:69,name_fa:"حاقه",name_ar:"سُوْرَةُ الْحَآقَّةِ",name_en:"The Reality",revelation:"مکی",ayah_count:52},
  {number:70,name_fa:"معارج",name_ar:"سُوْرَةُ الْمَعَارِجِ",name_en:"The Ascending Stairways",revelation:"مکی",ayah_count:44},
  {number:71,name_fa:"نوح",name_ar:"سُوْرَةُ نُوْحٍ",name_en:"Noah",revelation:"مکی",ayah_count:28},
  {number:72,name_fa:"جن",name_ar:"سُوْرَةُ الْجِنِّ",name_en:"The Jinn",revelation:"مکی",ayah_count:28},
  {number:73,name_fa:"مزمل",name_ar:"سُوْرَةُ الْمُزَّمِّلِ",name_en:"The Enshrouded One",revelation:"مکی",ayah_count:20},
  {number:74,name_fa:"مدثر",name_ar:"سُوْرَةُ الْمُدَّثِّرِ",name_en:"The Cloaked One",revelation:"مکی",ayah_count:56},
  {number:75,name_fa:"قیامت",name_ar:"سُوْرَةُ الْقِيَامَةِ",name_en:"The Resurrection",revelation:"مکی",ayah_count:40},
  {number:76,name_fa:"انسان",name_ar:"سُوْرَةُ الدَّهْرِ",name_en:"Man",revelation:"مدنی",ayah_count:31},
  {number:77,name_fa:"مرسلات",name_ar:"سُوْرَةُ الْمُرْسَلَاتِ",name_en:"The Emissaries",revelation:"مکی",ayah_count:50},
  {number:78,name_fa:"نبأ",name_ar:"سُوْرَةُ النَّبَاِ",name_en:"The Announcement",revelation:"مکی",ayah_count:40},
  {number:79,name_fa:"نازعات",name_ar:"سُوْرَةُ النَّازِعَاتِ",name_en:"Those who drag forth",revelation:"مکی",ayah_count:46},
  {number:80,name_fa:"عبس",name_ar:"سُوْرَةُ عَبَسَ",name_en:"He frowned",revelation:"مکی",ayah_count:42},
  {number:81,name_fa:"تکویر",name_ar:"سُوْرَةُ التَّكْوِيْرِ",name_en:"The Overthrowing",revelation:"مکی",ayah_count:29},
  {number:82,name_fa:"انفطار",name_ar:"سُوْرَةُ الْاِنْفِطَارِ",name_en:"The Cleaving",revelation:"مکی",ayah_count:19},
  {number:83,name_fa:"مطففین",name_ar:"سُوْرَةُ المُطَفِّفِيْنَ",name_en:"Defrauding",revelation:"مکی",ayah_count:36},
  {number:84,name_fa:"انشقاق",name_ar:"سُوْرَةُ الاِنْشِقَاقِ",name_en:"The Splitting Open",revelation:"مکی",ayah_count:25},
  {number:85,name_fa:"بروج",name_ar:"سُوْرَةُ الْبُرُوْجِ",name_en:"The Constellations",revelation:"مکی",ayah_count:22},
  {number:86,name_fa:"طارق",name_ar:"سُوْرَةُ الطَّارِقِ",name_en:"The Morning Star",revelation:"مکی",ayah_count:17},
  {number:87,name_fa:"اعلی",name_ar:"سُوْرَةُ الْاَعْلٰي",name_en:"The Most High",revelation:"مکی",ayah_count:19},
  {number:88,name_fa:"غاشیه",name_ar:"سُوْرَةُ الْغَاشِيَةِ",name_en:"The Overwhelming",revelation:"مکی",ayah_count:26},
  {number:89,name_fa:"فجر",name_ar:"سُوْرَةُ الْفَجْرِ",name_en:"The Dawn",revelation:"مکی",ayah_count:30},
  {number:90,name_fa:"بلد",name_ar:"سُوْرَةُ الْبَلَدِ",name_en:"The City",revelation:"مکی",ayah_count:20},
  {number:91,name_fa:"شمس",name_ar:"سُوْرَةُ الشَّمْسِ",name_en:"The Sun",revelation:"مکی",ayah_count:15},
  {number:92,name_fa:"لیل",name_ar:"سُوْرَةُ الَّيْلِ",name_en:"The Night",revelation:"مکی",ayah_count:21},
  {number:93,name_fa:"ضحی",name_ar:"سُوْرَةُ الضُّحٰي",name_en:"The Morning Hours",revelation:"مکی",ayah_count:11},
  {number:94,name_fa:"شرح",name_ar:"سُوْرَةُ الشَّرْحِ",name_en:"The Consolation",revelation:"مکی",ayah_count:8},
  {number:95,name_fa:"تین",name_ar:"سُوْرَةُ التِّيْنِ",name_en:"The Fig",revelation:"مکی",ayah_count:8},
  {number:96,name_fa:"علق",name_ar:"سُوْرَةُ الْعَلَقِ",name_en:"The Clot",revelation:"مکی",ayah_count:19},
  {number:97,name_fa:"قدر",name_ar:"سُوْرَةُ الْقَدْرِ",name_en:"The Power, Fate",revelation:"مکی",ayah_count:5},
  {number:98,name_fa:"بینه",name_ar:"سُوْرَةُ الْبَيِّنَةِ",name_en:"The Evidence",revelation:"مدنی",ayah_count:8},
  {number:99,name_fa:"زلزله",name_ar:"سُوْرَةُ الزِّلْزَالِ",name_en:"The Earthquake",revelation:"مدنی",ayah_count:8},
  {number:100,name_fa:"عادیات",name_ar:"سُوْرَةُ العٰدِيٰتِ",name_en:"The Chargers",revelation:"مکی",ayah_count:11},
  {number:101,name_fa:"قارعه",name_ar:"سُوْرَةُ الْقَارِعَةِ",name_en:"The Calamity",revelation:"مکی",ayah_count:11},
  {number:102,name_fa:"تکاثر",name_ar:"سُوْرَةُ التَّكَاثُرِ",name_en:"Competition",revelation:"مکی",ayah_count:8},
  {number:103,name_fa:"عصر",name_ar:"سُوْرَةُ الْعَصْرِ",name_en:"The Declining Day, Epoch",revelation:"مکی",ayah_count:3},
  {number:104,name_fa:"همزه",name_ar:"سُوْرَةُ الْهُمَزَةِ",name_en:"The Traducer",revelation:"مکی",ayah_count:9},
  {number:105,name_fa:"فیل",name_ar:"سُوْرَةُ الْفِيْلِ",name_en:"The Elephant",revelation:"مکی",ayah_count:5},
  {number:106,name_fa:"قریش",name_ar:"سُوْرَةُ قُرَيْشٍ",name_en:"Quraysh",revelation:"مکی",ayah_count:4},
  {number:107,name_fa:"ماعون",name_ar:"سُوْرَةُ الْمَاعُوْنِ",name_en:"Almsgiving",revelation:"مکی",ayah_count:7},
  {number:108,name_fa:"کوثر",name_ar:"سُوْرَةُ الْكَوْثَرِ",name_en:"Abundance",revelation:"مکی",ayah_count:3},
  {number:109,name_fa:"کافرون",name_ar:"سُوْرَةُ الْكَافِرُوْنَ",name_en:"The Disbelievers",revelation:"مکی",ayah_count:6},
  {number:110,name_fa:"نصر",name_ar:"سُوْرَةُ النَّصْرِ",name_en:"Divine Support",revelation:"مدنی",ayah_count:3},
  {number:111,name_fa:"مسد",name_ar:"سُوْرَةُ المَسَدِ",name_en:"The Palm Fibre",revelation:"مکی",ayah_count:5},
  {number:112,name_fa:"اخلاص",name_ar:"سُوْرَةُ الْاِخْلَاصِ",name_en:"Sincerity",revelation:"مکی",ayah_count:4},
  {number:113,name_fa:"فلق",name_ar:"سُوْرَةُ الْفَلَقِ",name_en:"The Dawn",revelation:"مکی",ayah_count:5},
  {number:114,name_fa:"ناس",name_ar:"سُوْرَةُ النَّاسِ",name_en:"Mankind",revelation:"مکی",ayah_count:6}
];

export function getSurahs() { return SURAHS; }
export function getSurahMeta(n) { return SURAHS.find(s => s.number === Number(n)) || null; }

export function getToken() {
  try { return localStorage.getItem(LS_TOKEN) || ''; } catch { return ''; }
}
export function setToken(t) {
  try {
    if (t && t.trim()) localStorage.setItem(LS_TOKEN, t.trim());
    else localStorage.removeItem(LS_TOKEN);
  } catch {}
}

export function getOpenRouterKey() {
  try { return localStorage.getItem(LS_OR_KEY) || ''; } catch { return ''; }
}
export function setOpenRouterKey(k) {
  try {
    if (k && k.trim()) localStorage.setItem(LS_OR_KEY, k.trim());
    else localStorage.removeItem(LS_OR_KEY);
  } catch {}
}

export function getOpenRouterModel() {
  try {
    const m = localStorage.getItem(LS_OR_MODEL);
    if (m && m.trim()) return m.trim();
  } catch {}
  return DEFAULT_OR_MODEL;
}
export function setOpenRouterModel(m) {
  try {
    if (m && m.trim()) localStorage.setItem(LS_OR_MODEL, m.trim());
    else localStorage.removeItem(LS_OR_MODEL);
  } catch {}
}

/* ── Google Gemini direct API ── */
export function getGeminiKey() {
  try { return localStorage.getItem(LS_GEMINI_KEY) || ''; } catch { return ''; }
}
export function setGeminiKey(k) {
  try {
    if (k && k.trim()) localStorage.setItem(LS_GEMINI_KEY, k.trim());
    else localStorage.removeItem(LS_GEMINI_KEY);
  } catch {}
}

export function getGeminiModel() {
  try {
    const m = localStorage.getItem(LS_GEMINI_MODEL);
    if (m && m.trim()) return m.trim();
  } catch {}
  return DEFAULT_GEMINI_MODEL;
}
export function setGeminiModel(m) {
  try {
    if (m && m.trim()) localStorage.setItem(LS_GEMINI_MODEL, m.trim());
    else localStorage.removeItem(LS_GEMINI_MODEL);
  } catch {}
}

export function getAIProvider() {
  try {
    const p = localStorage.getItem(LS_AI_PROVIDER);
    if (p === 'gemini' || p === 'openrouter') return p;
  } catch {}
  return 'openrouter';
}
export function setAIProvider(p) {
  try {
    if (p === 'gemini' || p === 'openrouter') localStorage.setItem(LS_AI_PROVIDER, p);
    else localStorage.removeItem(LS_AI_PROVIDER);
  } catch {}
}

function getActiveAIKey() {
  return getAIProvider() === 'gemini' ? getGeminiKey() : getOpenRouterKey();
}

export function hasAIKey() {
  return !!getActiveAIKey();
}

export function getAIKeyMissingMessage() {
  return getAIProvider() === 'gemini'
    ? 'برای تولید معانی، ابتدا از «تنظیمات» کلید Google Gemini را وارد کنید'
    : 'برای تولید معانی، ابتدا از «تنظیمات» کلید OpenRouter را وارد کنید';
}

export function getActiveModelId() {
  return getAIProvider() === 'gemini' ? getGeminiModel() : getOpenRouterModel();
}

export function getFontScale() {
  try {
    const v = parseFloat(localStorage.getItem(LS_SCALE));
    if (Number.isFinite(v) && v >= 0.75 && v <= 1.6) return v;
  } catch {}
  return 1;
}
export function setFontScale(v) {
  const clamped = Math.min(1.6, Math.max(0.75, Math.round(v * 100) / 100));
  try { localStorage.setItem(LS_SCALE, String(clamped)); } catch {}
  return clamped;
}

/* ── Failed / deactivated models (OpenRouter) ── */
export function getFailedModels() {
  try {
    const arr = JSON.parse(localStorage.getItem(LS_FAILED_MODELS) || '[]');
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}
export function setFailedModels(arrOrSet) {
  try {
    let arr = [];
    if (arrOrSet instanceof Set) arr = Array.from(arrOrSet);
    else if (Array.isArray(arrOrSet)) arr = arrOrSet;
    arr = arr.filter(x => typeof x === 'string' && x.trim());
    if (arr.length) localStorage.setItem(LS_FAILED_MODELS, JSON.stringify(arr));
    else localStorage.removeItem(LS_FAILED_MODELS);
  } catch {}
}
export function addFailedModel(m) {
  const id = String(m || '').trim();
  if (!id || id === 'openrouter/free' || id === 'openrouter/auto') return;
  if (getAIProvider() === 'gemini') {
    if (id.includes('/')) return;
    addGeminiFailedModel(id);
    return;
  }
  if (!id.includes('/')) return;
  try {
    const s = getFailedModels();
    s.add(id);
    localStorage.setItem(LS_FAILED_MODELS, JSON.stringify(Array.from(s)));
  } catch {}
}
export function clearFailedModels() {
  try { localStorage.removeItem(LS_FAILED_MODELS); } catch {}
}

/* ── Failed / deactivated models (Gemini) ── */
export function getGeminiFailedModels() {
  try {
    const arr = JSON.parse(localStorage.getItem(LS_GEMINI_FAILED) || '[]');
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}
export function setGeminiFailedModels(arrOrSet) {
  try {
    let arr = [];
    if (arrOrSet instanceof Set) arr = Array.from(arrOrSet);
    else if (Array.isArray(arrOrSet)) arr = arrOrSet;
    arr = arr.filter(x => typeof x === 'string' && x.trim());
    if (arr.length) localStorage.setItem(LS_GEMINI_FAILED, JSON.stringify(arr));
    else localStorage.removeItem(LS_GEMINI_FAILED);
  } catch {}
}
export function addGeminiFailedModel(m) {
  const id = String(m || '').trim();
  if (!id) return;
  try {
    const s = getGeminiFailedModels();
    s.add(id);
    localStorage.setItem(LS_GEMINI_FAILED, JSON.stringify(Array.from(s)));
  } catch {}
}
export function clearGeminiFailedModels() {
  try { localStorage.removeItem(LS_GEMINI_FAILED); } catch {}
}

/* ── Custom models management (OpenRouter) ── */
export function getCustomModels() {
  try {
    const arr = JSON.parse(localStorage.getItem(LS_CUSTOM_MODELS) || '[]');
    return Array.isArray(arr) ? arr.filter(x => typeof x === 'string' && x.trim()) : [];
  } catch { return []; }
}
export function setCustomModels(arr) {
  try {
    const clean = Array.isArray(arr)
      ? arr.filter(x => typeof x === 'string' && x.trim()).map(x => x.trim())
      : [];
    if (clean.length) localStorage.setItem(LS_CUSTOM_MODELS, JSON.stringify(clean));
    else localStorage.removeItem(LS_CUSTOM_MODELS);
  } catch {}
}

/* ── GitHub persistence for model config ── */
export async function loadModelsConfigFromGitHub() {
  const url = `https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/${MODELS_CONFIG_PATH}?t=${Date.now()}`;
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return null;
    const d = await res.json();
    if (!d || typeof d !== 'object') return null;
    if (typeof d.model === 'string' && d.model.trim()) setOpenRouterModel(d.model.trim());
    if (Array.isArray(d.failed)) setFailedModels(d.failed);
    if (Array.isArray(d.custom)) setCustomModels(d.custom);
    if (typeof d.geminiModel === 'string' && d.geminiModel.trim()) setGeminiModel(d.geminiModel.trim());
    if (Array.isArray(d.geminiFailed)) setGeminiFailedModels(d.geminiFailed);
    if (d.provider === 'gemini' || d.provider === 'openrouter') setAIProvider(d.provider);
    return d;
  } catch {
    return null;
  }
}

export async function saveModelsConfigToGitHub(cfg) {
  const model = (cfg && cfg.model) ? String(cfg.model).trim() : getOpenRouterModel();
  const failed = (cfg && Array.isArray(cfg.failed)) ? cfg.failed : Array.from(getFailedModels());
  const custom = (cfg && Array.isArray(cfg.custom)) ? cfg.custom : getCustomModels();
  const geminiModel = (cfg && cfg.geminiModel) ? String(cfg.geminiModel).trim() : getGeminiModel();
  const geminiFailed = (cfg && Array.isArray(cfg.geminiFailed)) ? cfg.geminiFailed : Array.from(getGeminiFailedModels());
  const provider = (cfg && (cfg.provider === 'gemini' || cfg.provider === 'openrouter')) ? cfg.provider : getAIProvider();

  setOpenRouterModel(model);
  setFailedModels(failed);
  setCustomModels(custom);
  setGeminiModel(geminiModel);
  setGeminiFailedModels(geminiFailed);
  setAIProvider(provider);

  const token = getToken();
  if (!token) return false;

  const shaKey = 'gh_ai_models_sha_110';
  return putRepoFile(
    MODELS_CONFIG_PATH,
    { model, failed, custom, geminiModel, geminiFailed, provider },
    `ai-models: ${provider} — ${provider === 'gemini' ? geminiModel : model}`,
    shaKey
  );
}

const surahCache = new Map();

export async function fetchSurah(n, signal) {
  const key = Number(n);
  if (surahCache.has(key)) return surahCache.get(key);

  const cacheKey = `quran_surah_${key}_v1`;
  try {
    const cached = sessionStorage.getItem(cacheKey);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (parsed && Array.isArray(parsed.ayahs)) {
        surahCache.set(key, parsed);
        return parsed;
      }
    }
  } catch {}

  const res = await fetch(`./content/${key}.json`, { signal });
  if (!res.ok) throw new Error('HTTP ' + res.status + ' در دریافت content/' + key + '.json');
  const data = await res.json();
  surahCache.set(key, data);

  try {
    const str = JSON.stringify(data);
    if (str.length < 1500000) sessionStorage.setItem(cacheKey, str);
  } catch {}

  return data;
}

export function tokenizeArabic(ar) {
  return String(ar || '').trim().split(/\s+/).filter(Boolean);
}

export function isValidWbwAyah(ar, glosses) {
  const tokens = tokenizeArabic(ar);
  if (!Array.isArray(glosses) || glosses.length !== tokens.length) return false;
  return glosses.every(g => typeof g === 'string');
}

export function countValidWbwAyahs(surahData, wbw) {
  if (!surahData || !Array.isArray(surahData.ayahs) || !wbw || !wbw.ayahs) return 0;
  let c = 0;
  for (const a of surahData.ayahs) {
    if (isValidWbwAyah(a.ar, wbw.ayahs[String(a.v)])) c++;
  }
  return c;
}

export function isValidWbwForSurah(surahData, wbw, requireAll = false) {
  if (!surahData || !Array.isArray(surahData.ayahs) || !wbw || typeof wbw !== 'object' || !wbw.ayahs) return false;
  const valid = countValidWbwAyahs(surahData, wbw);
  if (requireAll) return valid === surahData.ayahs.length;
  return valid > 0;
}

export function normalizeWbw(surahData, raw) {
  if (!surahData || !Array.isArray(surahData.ayahs) || !raw || typeof raw !== 'object' || !raw.ayahs) return null;
  const ayahs = {};
  let validCount = 0;
  for (const a of surahData.ayahs) {
    const g = raw.ayahs[String(a.v)];
    if (isValidWbwAyah(a.ar, g)) {
      ayahs[String(a.v)] = g.map(x => String(x == null ? '' : x).trim());
      validCount++;
    }
  }
  if (!validCount) return null;
  const meta = (raw.meta && typeof raw.meta === 'object') ? { ...raw.meta } : {};
  return { number: Number(surahData.number), ayahs, meta };
}

const wbwCache = new Map();

export function getLocalWbw(n) {
  const key = Number(n);
  if (wbwCache.has(key)) return wbwCache.get(key);
  try {
    const raw = localStorage.getItem(`quran_wbw_${key}_v1`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.ayahs) {
      wbwCache.set(key, parsed);
      return parsed;
    }
  } catch {}
  return null;
}

export function saveLocalWbw(n, data) {
  const key = Number(n);
  wbwCache.set(key, data);
  try {
    localStorage.setItem(`quran_wbw_${key}_v1`, JSON.stringify(data));
  } catch {}
}

export async function fetchWbw(n, surahData, signal) {
  const key = Number(n);

  const local = getLocalWbw(key);
  if (local) {
    const norm = normalizeWbw(surahData, local);
    if (norm) return norm;
  }

  try {
    const res = await fetch(`./wbw/${key}.json?t=${Date.now()}`, { signal, cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      const norm = normalizeWbw(surahData, data);
      if (norm) {
        saveLocalWbw(key, norm);
        return norm;
      }
    }
  } catch (e) {
    if (e && e.name === 'AbortError') throw e;
  }

  return null;
}

/* ── Free models fetching (OpenRouter) ── */
let freeModelsMetaCache = null;

async function fetchFreeModelsMeta(signal) {
  if (freeModelsMetaCache && freeModelsMetaCache.length) return freeModelsMetaCache;
  try {
    const res = await fetch('https://openrouter.ai/api/v1/models', { signal });
    if (!res.ok) return null;
    const json = await res.json();

    const list = (json.data || []).filter(m => {
      const p = m.pricing || {};
      const isFree = (String(p.prompt) === '0' || p.prompt === 0) &&
                     (String(p.completion) === '0' || p.completion === 0);
      if (!isFree) return false;
      if (!m.id || m.id.startsWith('openrouter/')) return false;
      const arch = m.architecture || {};
      const modality = String(arch.modality || '');
      if (modality && !modality.includes('->text')) return false;
      return true;
    }).map(m => {
      const params = Array.isArray(m.supported_parameters) ? m.supported_parameters : [];
      const top = m.top_provider || {};
      return {
        id: m.id,
        name: m.name || m.id,
        context_length: Number(m.context_length) || 0,
        max_completion: Number(top.max_completion_tokens) || Number(m.max_completion_tokens) || 0,
        isReasoning: params.includes('reasoning')
      };
    });

    list.sort((a, b) => a.id.localeCompare(b.id));

    if (list.length) freeModelsMetaCache = list;
    return list;
  } catch (e) {
    if (e && e.name === 'AbortError') throw e;
    return null;
  }
}

export async function getFreeModelsForSelect(signal) {
  try {
    const list = await fetchFreeModelsMeta(signal);
    if (!list) return [];
    return list.map(m => ({ id: m.id, name: m.name }));
  } catch {
    return [];
  }
}

export async function getFreeModelsDetailed(signal) {
  const list = await fetchFreeModelsMeta(signal);
  if (list === null) throw new Error('دریافت لیست مدل‌ها از OpenRouter ناموفق بود');
  return list.map(m => ({ ...m }));
}

export function clearFreeModelsCache() {
  freeModelsMetaCache = null;
}

/* ── Gemini models list ── */
let geminiModelsCache = null;

export function clearGeminiModelsCache() {
  geminiModelsCache = null;
}

export async function getGeminiModelsDetailed({ force = false, signal } = {}) {
  const key = getGeminiKey();
  if (!key) throw new Error('کلید Google Gemini در تنظیمات وارد نشده است');

  if (!force && geminiModelsCache && geminiModelsCache.length) {
    return geminiModelsCache.map(m => ({ ...m }));
  }

  const url = `${GEMINI_BASE}/models?pageSize=1000&key=${encodeURIComponent(key)}`;
  let res;
  try {
    res = await fetch(url, { signal });
  } catch (e) {
    if (e && e.name === 'AbortError') throw e;
    throw new Error('خطای شبکه/CORS در اتصال به Google Gemini: ' + (e && e.message ? e.message : String(e)));
  }

  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    let detail = txt.slice(0, 260);
    try {
      const j = JSON.parse(txt);
      if (j && j.error && j.error.message) detail = j.error.message;
    } catch {}
    throw new Error(`Gemini HTTP ${res.status}: ${detail || res.statusText || 'بدون توضیح'}`);
  }

  const json = await res.json();
  const list = (json.models || [])
    .filter(m => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
    .map(m => {
      const id = String(m.name || '').replace(/^models\//, '');
      return {
        id,
        name: m.displayName || id,
        description: m.description || '',
        inputTokenLimit: Number(m.inputTokenLimit) || 0,
        outputTokenLimit: Number(m.outputTokenLimit) || 0,
        thinking: !!m.thinking
      };
    })
    .filter(m => m.id && !/embedding|aqa|tts|imagen|veo|audio|live/i.test(m.id))
    .sort((a, b) => a.id.localeCompare(b.id));

  if (list.length) geminiModelsCache = list;
  return list.map(m => ({ ...m }));
}

async function pickModel(signal) {
  if (getAIProvider() === 'gemini') {
    const failed = getGeminiFailedModels();
    const configured = (getGeminiModel() || DEFAULT_GEMINI_MODEL).trim();
    if (configured && !failed.has(configured)) return configured;

    try {
      const list = await getGeminiModelsDetailed({ signal });
      let avail = list.filter(m => !failed.has(m.id));
      if (!avail.length) {
        clearGeminiFailedModels();
        avail = list;
      }
      if (avail.length) return avail[0].id;
    } catch (e) {
      if (e && e.name === 'AbortError') throw e;
    }
    return configured || DEFAULT_GEMINI_MODEL;
  }

  const failed = getFailedModels();
  const configured = (getOpenRouterModel() || DEFAULT_OR_MODEL).trim();

  if (configured && configured !== 'openrouter/free' && configured !== 'openrouter/auto' && !failed.has(configured)) {
    return configured;
  }

  const list = await fetchFreeModelsMeta(signal);
  if (list && list.length) {
    let avail = list.filter(m => !failed.has(m.id));
    if (!avail.length) {
      clearFailedModels();
      avail = list;
    }
    return avail[0].id;
  }

  if (configured && configured !== 'openrouter/free' && !failed.has(configured)) {
    return configured;
  }
  return 'openrouter/free';
}

/* ── Robust markup / reasoning-aware extraction ── */
function decodeEntities(s) {
  return String(s || '')
    .replace(/&quot;/g, '"')
    .replace(/&#34;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ');
}

function stripThinkTags(s) {
  return String(s || '')
    .replace(/<think[\s\S]*?<\/think>/gi, '')
    .replace(/<reasoning[\s\S]*?<\/reasoning>/gi, '')
    .replace(/<analysis[\s\S]*?<\/analysis>/gi, '');
}

function findBalancedCandidates(text) {
  const out = [];
  const s = String(text || '');
  const stack = [];
  const pairs = { '{': '}', '[': ']' };
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '{' || ch === '[') {
      stack.push({ ch, idx: i });
    } else if (ch === '}' || ch === ']') {
      if (stack.length && pairs[stack[stack.length - 1].ch] === ch) {
        const top = stack.pop();
        if (stack.length === 0) {
          out.push(s.slice(top.idx, i + 1));
        }
      } else {
        stack.length = 0;
      }
    }
  }
  return out;
}

function tryParseJsonCandidate(cand) {
  let t = String(cand || '').trim();
  if (!t) return null;
  try { return JSON.parse(t); } catch {}
  t = t.replace(/,\s*([}\]])/g, '$1');
  try { return JSON.parse(t); } catch {}
  if (t.includes("'") && !t.includes('"')) {
    try { return JSON.parse(t.replace(/'/g, '"')); } catch {}
  }
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
    try {
      const inner = JSON.parse(t.startsWith("'") ? '"' + t.slice(1, -1) + '"' : t);
      if (typeof inner === 'string') {
        try { return JSON.parse(inner); } catch {}
      }
    } catch {}
  }
  return null;
}

function isWaqfOrPunct(tok) {
  const t = String(tok || '').trim();
  if (!t) return true;
  if (/[\u0621-\u064A\u066E-\u06D3\u06FA-\u06FF]/.test(t)) return false;
  return true;
}

function validateGlossArray(arr, tokens) {
  if (!Array.isArray(arr) || arr.length !== tokens.length) return null;
  const out = [];
  let sameAsTokens = true;
  for (let i = 0; i < arr.length; i++) {
    let g = arr[i];
    if (g && typeof g === 'object') {
      g = g.fa ?? g.persian ?? g.meaning ?? g.gloss ?? g.translation ?? g.text ?? '';
    }
    g = String(g == null ? '' : g).trim();
    if (g !== tokens[i]) sameAsTokens = false;
    if (!g && !isWaqfOrPunct(tokens[i])) return null;
    if (g.length > 80 || /[\r\n]/.test(g)) return null;
    out.push(g);
  }
  if (sameAsTokens) return null;
  return out;
}

function extractGlossesFromText(raw, ayahNumber, tokens) {
  if (!raw) return null;
  const expectedLen = tokens.length;
  const ayahKey = String(ayahNumber);
  let text = String(raw);
  if (/&quot;|&#34;|&lt;|&gt;|&amp;/.test(text)) text = decodeEntities(text);

  const candidates = [];

  const fenceRe = /```(?:json|javascript|js|text)?\s*([\s\S]*?)```/gi;
  let m;
  while ((m = fenceRe.exec(text)) !== null) {
    if (m[1] && m[1].trim()) candidates.push(m[1].trim());
  }

  const noThink = stripThinkTags(text).trim();
  if (noThink) candidates.push(noThink);

  findBalancedCandidates(noThink).forEach(c => candidates.push(c));
  if (noThink !== text.trim()) {
    findBalancedCandidates(text).forEach(c => candidates.push(c));
  }

  candidates.push(text.trim());

  let bestMismatch = '';

  const evaluate = (obj) => {
    if (obj == null) return null;
    if (typeof obj === 'string') {
      const inner = tryParseJsonCandidate(obj);
      if (inner) return evaluate(inner);
      return null;
    }
    if (Array.isArray(obj)) {
      const validated = validateGlossArray(obj, tokens);
      if (validated) return validated;
      if (!bestMismatch) bestMismatch = `آرایه ${obj.length} عضوی نامعتبر (انتظار ${expectedLen})`;
      return null;
    }
    if (typeof obj === 'object') {
      if (obj.ayahs && typeof obj.ayahs === 'object') {
        if (Object.prototype.hasOwnProperty.call(obj.ayahs, ayahKey)) {
          const inner = evaluate(obj.ayahs[ayahKey]);
          if (inner) return inner;
        }
      }
      if (Object.prototype.hasOwnProperty.call(obj, ayahKey)) {
        const inner = evaluate(obj[ayahKey]);
        if (inner) return inner;
      }
      for (const k of ['glosses', 'meanings', 'words', 'result', 'translation']) {
        if (Object.prototype.hasOwnProperty.call(obj, k)) {
          const inner = evaluate(obj[k]);
          if (inner) return inner;
        }
      }
      const keys = Object.keys(obj);
      if (keys.length === 1) {
        const inner = evaluate(obj[keys[0]]);
        if (inner) return inner;
      }
    }
    return null;
  };

  for (const cand of candidates) {
    if (!cand) continue;
    const parsed = tryParseJsonCandidate(cand);
    const res = evaluate(parsed);
    if (res) return res;
  }

  if (bestMismatch) throw new Error(`پاسخ نامعتبر: ${bestMismatch}`);
  return null;
}

async function parseSseStream(res, onStream) {
  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let reasoning = '';
  let content = '';
  let finishReason = null;
  let streamError = null;
  let actualModel = null;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop();

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || !trimmed.startsWith('data:')) continue;
      const dataStr = trimmed.slice(5).trim();
      if (!dataStr || dataStr === '[DONE]') continue;

      let chunk;
      try { chunk = JSON.parse(dataStr); } catch { continue; }

      if (chunk.error) {
        streamError = chunk.error;
        continue;
      }

      if (chunk.model) actualModel = chunk.model;

      const choice = chunk.choices && chunk.choices[0];
      if (!choice) continue;
      if (choice.finish_reason) finishReason = choice.finish_reason;

      const delta = choice.delta || {};
      const rDelta = delta.reasoning || delta.reasoning_content || delta.thinking || '';
      const cDelta = typeof delta.content === 'string' ? delta.content : '';

      if (rDelta) reasoning += rDelta;
      if (cDelta) content += cDelta;

      if ((rDelta || cDelta || chunk.model) && typeof onStream === 'function') {
        onStream({ reasoning, content, rDelta, cDelta, finishReason, model: actualModel });
      }
    }
  }

  return { reasoning, content, finishReason, streamError, actualModel };
}

/* ── Google Gemini single call ── */
async function callGeminiOnce(ayahNumber, tokens, model, apiKey, signal, onStream) {
  const systemPrompt = [
    'You are a precise Arabic-to-Persian word-by-word gloss engine for a SINGLE Quranic ayah.',
    'You receive a JSON array of Arabic tokens.',
    'Return ONLY a valid JSON array of Persian word glosses (1-3 words each) with the EXACT same length and order as the input tokens.',
    'Never merge, split, drop, or reorder tokens.',
    'For standalone waqf/punctuation symbols (ۚ ۖ ۗ ۞ ۛ) return an empty string "".',
    'Output the JSON array directly without extra explanation.'
  ].join(' ');

  const userText = JSON.stringify(tokens);

  const buildBody = (withSchema) => {
    const gen = { temperature: 0.1 };
    if (withSchema) {
      gen.responseMimeType = 'application/json';
      gen.responseSchema = { type: 'ARRAY', items: { type: 'STRING' } };
    }
    return {
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: 'user', parts: [{ text: userText }] }],
      generationConfig: gen
    };
  };

  let withSchema = true;
  let res = null;

  for (let attempt = 0; attempt < 2; attempt++) {
    const url = `${GEMINI_BASE}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey)}`;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildBody(withSchema)),
        signal
      });
    } catch (e) {
      if (e && e.name === 'AbortError') throw e;
      throw new Error('خطای شبکه/CORS در اتصال به Google Gemini: ' + (e && e.message ? e.message : String(e)));
    }

    if (res.ok) break;

    const txt = await res.text().catch(() => '');
    let detail = txt.slice(0, 260);
    try {
      const j = JSON.parse(txt);
      if (j && j.error) {
        detail = (j.error.code ? `[${j.error.code}] ` : '') + (j.error.message || JSON.stringify(j.error));
      }
    } catch {}

    if (res.status === 400 && withSchema && /responseSchema|response_schema|responseMimeType|response_mime_type|schema/i.test(txt)) {
      withSchema = false;
      continue;
    }

    const err = new Error(`Gemini HTTP ${res.status}: ${detail || res.statusText || 'بدون توضیح'}`);
    err.status = res.status;
    throw err;
  }

  let reasoning = '';
  let content = '';
  let finishReason = null;
  let blockReason = null;
  const actualModel = model;

  const consume = (chunk) => {
    if (!chunk || typeof chunk !== 'object') return;
    if (chunk.error) {
      throw new Error('Gemini: ' + (chunk.error.message || JSON.stringify(chunk.error)));
    }
    if (chunk.promptFeedback && chunk.promptFeedback.blockReason) {
      blockReason = chunk.promptFeedback.blockReason;
    }

    const cand = chunk.candidates && chunk.candidates[0];
    if (!cand) return;
    if (cand.finishReason) finishReason = cand.finishReason;

    const parts = (cand.content && cand.content.parts) || [];
    let rDelta = '';
    let cDelta = '';
    for (const p of parts) {
      const t = typeof p.text === 'string' ? p.text : '';
      if (!t) continue;
      if (p.thought === true) rDelta += t;
      else cDelta += t;
    }

    if (rDelta) reasoning += rDelta;
    if (cDelta) content += cDelta;

    if ((rDelta || cDelta) && typeof onStream === 'function') {
      onStream({ reasoning, content, rDelta, cDelta, finishReason, model: actualModel });
    }
  };

  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (ct.includes('application/json')) {
    let j;
    try { j = await res.json(); } catch { throw new Error('پاسخ Gemini JSON نبود'); }
    const chunks = Array.isArray(j) ? j : [j];
    chunks.forEach(consume);
  } else if (res.body) {
    const reader = res.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop();
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const dataStr = trimmed.slice(5).trim();
        if (!dataStr || dataStr === '[DONE]') continue;
        let chunk;
        try { chunk = JSON.parse(dataStr); } catch { continue; }
        consume(chunk);
      }
    }
  }

  if (blockReason) {
    const err = new Error(`Gemini پاسخ را مسدود کرد: ${blockReason}`);
    err.model = actualModel;
    err.isModelFailure = true;
    throw err;
  }

  if (!content && !reasoning) {
    const err = new Error(`پاسخ خالی از مدل ${actualModel}${finishReason ? ` (finish=${finishReason})` : ''}`);
    err.model = actualModel;
    err.isModelFailure = true;
    throw err;
  }

  let glosses = null;
  try {
    glosses = extractGlossesFromText(content, ayahNumber, tokens);
  } catch (e) {
    // try reasoning fallback below
  }

  let usedFallbackReasoning = false;
  if (!glosses && reasoning) {
    try {
      glosses = extractGlossesFromText(reasoning, ayahNumber, tokens);
      if (glosses) usedFallbackReasoning = true;
    } catch (e) {
      // ignore
    }
  }

  if (!glosses) {
    const rLen = reasoning.length;
    const cLen = content.length;
    let msg;
    if (finishReason === 'MAX_TOKENS') {
      msg = `پاسخ نامعتبر (finish=MAX_TOKENS، استدلال=${rLen}، پاسخ=${cLen})`;
    } else if (!content.trim()) {
      msg = `پاسخ خالی از مدل ${actualModel} (استدلال=${rLen}، finish=${finishReason || 'نامشخص'})`;
    } else {
      msg = `JSON معتبر/طول درست استخراج نشد (پاسخ=${cLen}، استدلال=${rLen})`;
    }
    const err = new Error(msg);
    err.model = actualModel;
    err.isModelFailure = true;
    throw err;
  }

  if (usedFallbackReasoning && typeof onStream === 'function') {
    onStream({ reasoning, content, rDelta: '', cDelta: '', finishReason, model: actualModel, fallbackFromReasoning: true });
  }

  return { glosses, model: actualModel };
}

async function callModelOnce(ayahNumber, tokens, model, apiKey, signal, onStream) {
  if (getAIProvider() === 'gemini') {
    return callGeminiOnce(ayahNumber, tokens, model, apiKey, signal, onStream);
  }

  const systemPrompt = [
    'You are a precise Arabic-to-Persian word-by-word gloss engine for a SINGLE Quranic ayah.',
    'You receive a JSON object with one key (the ayah number) whose value is an array of Arabic tokens.',
    'Return ONLY a valid JSON object with the exact same single key.',
    'The value must be an array of Persian word glosses (1-3 words each) with the EXACT same length and order as the input tokens.',
    'Never merge, split, drop, or reorder tokens.',
    'For standalone waqf/punctuation symbols (ۚ ۖ ۗ ۞ ۛ) return an empty string "".',
    'Output the JSON directly without extra explanation.'
  ].join(' ');

  const batch = { [String(ayahNumber)]: tokens };
  let maxTokens = 32768;

  for (let tAttempt = 0; tAttempt < 4; tAttempt++) {
    let res;
    try {
      res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model,
          temperature: 0.1,
          max_tokens: maxTokens,
          stream: true,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: JSON.stringify(batch) }
          ]
        }),
        signal
      });
    } catch (e) {
      if (e && e.name === 'AbortError') throw e;
      throw new Error('خطای شبکه/CORS در اتصال به OpenRouter: ' + (e && e.message ? e.message : String(e)));
    }

    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      let detail = txt.slice(0, 260);
      try {
        const j = JSON.parse(txt);
        if (j && j.error) {
          detail = (j.error.code ? `[${j.error.code}] ` : '') + (j.error.message || JSON.stringify(j.error));
        }
      } catch {}

      if (res.status === 400 && /max_tokens|max_completion_tokens|maximum context|too large/i.test(txt)) {
        const m1 = txt.match(/max_completion_tokens[:\s"]*(\d+)/i) ||
                   txt.match(/max_tokens[:\s"]*(\d+)/i) ||
                   txt.match(/maximum[^\d]*(\d+)/i);
        const limit = m1 ? parseInt(m1[1], 10) : null;
        if (limit && limit < maxTokens && limit >= 1024) {
          maxTokens = Math.min(limit, 32768);
          continue;
        }
        if (maxTokens > 4096) {
          maxTokens = Math.floor(maxTokens / 2);
          continue;
        }
      }

      const err = new Error(`OpenRouter HTTP ${res.status}: ${detail || res.statusText || 'بدون توضیح'}`);
      err.status = res.status;
      throw err;
    }

    const ct = (res.headers.get('content-type') || '').toLowerCase();
    let reasoning = '';
    let content = '';
    let finishReason = null;
    let streamError = null;
    let actualModel = model;

    if (res.body && (ct.includes('text/event-stream') || !ct.includes('application/json'))) {
      const out = await parseSseStream(res, onStream);
      reasoning = out.reasoning;
      content = out.content;
      finishReason = out.finishReason;
      streamError = out.streamError;
      if (out.actualModel) actualModel = out.actualModel;
    }

    if (!content && !reasoning && res.body && ct.includes('application/json')) {
      let json;
      try { json = await res.json(); } catch { throw new Error('پاسخ OpenRouter JSON نبود'); }
      if (json && json.error) {
        throw new Error('OpenRouter: ' + (json.error.message || JSON.stringify(json.error)));
      }
      if (json && json.model) actualModel = json.model;
      const choice = json && json.choices && json.choices[0];
      if (choice) {
        finishReason = choice.finish_reason || null;
        content = (choice.message && choice.message.content) || '';
        reasoning = (choice.message && (choice.message.reasoning || choice.message.reasoning_content)) || '';
        if (typeof onStream === 'function') {
          onStream({ reasoning, content, rDelta: '', cDelta: content, finishReason, model: actualModel });
        }
      }
    }

    if (streamError) {
      const msg = streamError.message || JSON.stringify(streamError);
      const err = new Error('OpenRouter stream error: ' + msg);
      err.model = actualModel;
      throw err;
    }

    if (!content && !reasoning) {
      const err = new Error(`پاسخ خالی از مدل ${actualModel}`);
      err.model = actualModel;
      err.isModelFailure = true;
      throw err;
    }

    let glosses = null;
    try {
      glosses = extractGlossesFromText(content, ayahNumber, tokens);
    } catch (e) {
      // try reasoning fallback
    }

    let usedFallbackReasoning = false;
    if (!glosses && reasoning) {
      try {
        glosses = extractGlossesFromText(reasoning, ayahNumber, tokens);
        if (glosses) usedFallbackReasoning = true;
      } catch (e) {
        // ignore
      }
    }

    if (!glosses) {
      const rLen = reasoning.length;
      const cLen = content.length;
      let msg;
      if (finishReason === 'length') {
        msg = `پاسخ نامعتبر (finish=length، استدلال=${rLen}، پاسخ=${cLen})`;
      } else if (!content.trim()) {
        msg = `پاسخ خالی از مدل ${actualModel} (استدلال=${rLen}، finish=${finishReason || 'نامشخص'})`;
      } else {
        msg = `JSON معتبر/طول درست استخراج نشد (پاسخ=${cLen}، استدلال=${rLen})`;
      }
      const err = new Error(msg);
      err.model = actualModel;
      err.isModelFailure = true;
      throw err;
    }

    if (usedFallbackReasoning && typeof onStream === 'function') {
      onStream({ reasoning, content, rDelta: '', cDelta: '', finishReason, model: actualModel, fallbackFromReasoning: true });
    }

    return { glosses, model: actualModel };
  }

  throw new Error('سقف توکن معتبر از طرف مدل اعلام نشد');
}

export async function generateWbwForSingleAyah(ayahObj, existingWbw, { signal, onStream, excludeModel } = {}) {
  const apiKey = getActiveAIKey();
  if (!apiKey) throw new Error(getAIKeyMissingMessage());

  if (excludeModel) addFailedModel(excludeModel);

  const tokens = tokenizeArabic(ayahObj.ar);
  const tried = [];
  let lastErr = null;

  for (let attempt = 0; attempt < 6; attempt++) {
    const modelToUse = await pickModel(signal);
    if (tried.includes(modelToUse)) {
      addFailedModel(modelToUse);
      continue;
    }
    tried.push(modelToUse);

    if (typeof onStream === 'function') {
      onStream({ reasoning: '', content: '', model: modelToUse, status: `تلاش با مدل: ${modelToUse}` });
    }

    try {
      const res = await callModelOnce(ayahObj.v, tokens, modelToUse, apiKey, signal, onStream);
      const actualModel = res.model || modelToUse;

      const out = {
        number: Number(ayahObj.a),
        ayahs: { ...((existingWbw && existingWbw.ayahs) || {}) },
        meta: { ...((existingWbw && existingWbw.meta) || {}), [String(ayahObj.v)]: actualModel }
      };
      out.ayahs[String(ayahObj.v)] = res.glosses;
      return { glosses: res.glosses, wbw: out, model: actualModel };
    } catch (e) {
      if (e && e.name === 'AbortError') throw e;
      lastErr = e;
      const failedModel = e.model || modelToUse;
      addFailedModel(failedModel);
      if (typeof onStream === 'function') {
        onStream({
          reasoning: '', content: '',
          model: failedModel,
          status: `مدل ${failedModel} ناموفق بود — چرخش به مدل بعدی`,
          error: e.message
        });
      }
      await new Promise(r => setTimeout(r, 150));
    }
  }

  throw new Error(lastErr && lastErr.message ? lastErr.message : 'همه مدل‌ها ناموفق بودند');
}

export async function generateWbwVerseByVerse(surahData, { existingWbw, onProgress, onAyah, onStartAyah, onStream, signal } = {}) {
  const apiKey = getActiveAIKey();
  if (!apiKey) throw new Error(getAIKeyMissingMessage());

  const ayahs = surahData.ayahs || [];
  const total = ayahs.length;
  const out = {
    number: Number(surahData.number),
    ayahs: { ...((existingWbw && existingWbw.ayahs) || {}) },
    meta: { ...((existingWbw && existingWbw.meta) || {}) }
  };

  let done = countValidWbwAyahs(surahData, out);
  if (typeof onProgress === 'function') onProgress(done, total);

  for (let i = 0; i < ayahs.length; i++) {
    if (signal && signal.aborted) throw new DOMException('Aborted', 'AbortError');
    const a = ayahs[i];
    const key = String(a.v);

    if (isValidWbwAyah(a.ar, out.ayahs[key])) {
      continue;
    }

    if (typeof onStartAyah === 'function') onStartAyah(a.v, i);

    const tokens = tokenizeArabic(a.ar);
    let glosses = null;
    let actualModelUsed = null;
    let lastErr = null;
    const tried = [];

    for (let attempt = 0; attempt < 6 && !glosses; attempt++) {
      const modelToUse = await pickModel(signal);
      if (tried.includes(modelToUse)) {
        addFailedModel(modelToUse);
        continue;
      }
      tried.push(modelToUse);

      if (typeof onStream === 'function') {
        onStream(a.v, { reasoning: '', content: '', model: modelToUse, status: `تلاش با مدل: ${modelToUse}` });
      }

      try {
        const res = await callModelOnce(
          a.v,
          tokens,
          modelToUse,
          apiKey,
          signal,
          typeof onStream === 'function' ? (payload) => onStream(a.v, payload) : undefined
        );
        glosses = res.glosses;
        actualModelUsed = res.model || modelToUse;
      } catch (e) {
        if (e && e.name === 'AbortError') throw e;
        lastErr = e;
        const failedModel = e.model || modelToUse;
        addFailedModel(failedModel);
        if (typeof onStream === 'function') {
          onStream(a.v, {
            reasoning: '', content: '',
            model: failedModel,
            status: `مدل ${failedModel} ناموفق بود — چرخش به مدل بعدی`,
            error: e.message
          });
        }
        await new Promise(r => setTimeout(r, 150));
      }
    }

    if (!glosses) {
      const err = lastErr || new Error('خطا در آیه ' + a.v);
      err.partial = out;
      err.ayah = a.v;
      throw err;
    }

    out.ayahs[key] = glosses;
    if (actualModelUsed) out.meta[key] = actualModelUsed;
    done++;
    if (typeof onAyah === 'function') onAyah(a.v, glosses, out);
    if (typeof onProgress === 'function') onProgress(done, total);

    if (i < ayahs.length - 1) {
      await new Promise(r => setTimeout(r, 900));
    }
  }

  return out;
}

async function putRepoFile(repoPath, dataObj, message, shaCacheKey) {
  const token = getToken();
  if (!token) return false;

  const apiUrl = `https://api.github.com/repos/${OWNER}/${REPO}/contents/${repoPath}`;
  const headers = {
    'Authorization': `Bearer ${token}`,
    'Accept': 'application/vnd.github+json',
    'Content-Type': 'application/json'
  };

  const contentB64 = btoa(unescape(encodeURIComponent(JSON.stringify(dataObj, null, 2) + '\n')));

  const attempt = async (sha) => {
    const body = { message, content: contentB64, branch: BRANCH };
    if (sha) body.sha = sha;
    try {
      const res = await fetch(apiUrl, {
        method: 'PUT',
        headers,
        body: JSON.stringify(body)
      });
      if (res.ok) {
        try {
          const j = await res.json();
          if (j && j.content && j.content.sha) {
            try { localStorage.setItem(shaCacheKey, j.content.sha); } catch {}
          }
        } catch {}
        return true;
      }
    } catch {}
    return false;
  };

  let sha = '';
  try { sha = localStorage.getItem(shaCacheKey) || ''; } catch {}

  if (sha) {
    if (await attempt(sha)) return true;
    try { localStorage.removeItem(shaCacheKey); } catch {}
    sha = '';
  }

  try {
    const g = await fetch(`${apiUrl}?ref=${BRANCH}&t=${Date.now()}`, { headers, cache: 'no-store' });
    if (g.ok) {
      const j = await g.json();
      sha = j.sha || '';
      if (sha) {
        try { localStorage.setItem(shaCacheKey, sha); } catch {}
      }
    } else if (g.status === 404) {
      sha = '';
      try { localStorage.removeItem(shaCacheKey); } catch {}
    } else {
      return false;
    }
  } catch {
    return false;
  }

  return await attempt(sha);
}

export async function saveWbwToGitHub(n, wbwData) {
  const repoPath = `${WBW_DIR_PATH}/${Number(n)}.json`;
  const shaKey = `gh_wbw_sha_110_${Number(n)}`;
  return putRepoFile(repoPath, wbwData, `wbw: surah ${n}`, shaKey);
}

export function getLocalLastRead() {
  try {
    const raw = localStorage.getItem(LS_LAST);
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (!d || !d.surah || !d.ayah) return null;
    return { surah: Number(d.surah), ayah: Number(d.ayah), updatedAt: d.updatedAt || '' };
  } catch {
    return null;
  }
}

function saveLocalLastRead(surah, ayah) {
  const payload = {
    surah: Number(surah),
    ayah: Number(ayah),
    updatedAt: new Date().toISOString()
  };
  try { localStorage.setItem(LS_LAST, JSON.stringify(payload)); } catch {}
  return payload;
}

async function fetchRemoteLastRead() {
  try {
    const res = await fetch('./last-read.json?t=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) return null;
    const d = await res.json();
    if (!d || !d.surah || !d.ayah) return null;
    return { surah: Number(d.surah), ayah: Number(d.ayah), updatedAt: d.updatedAt || '' };
  } catch {
    return null;
  }
}

export async function syncLastReadOnLoad() {
  const local = getLocalLastRead();
  const remote = await fetchRemoteLastRead();

  if (!remote) return local;
  if (!local) {
    try { localStorage.setItem(LS_LAST, JSON.stringify(remote)); } catch {}
    return remote;
  }

  const lt = Date.parse(local.updatedAt || 0) || 0;
  const rt = Date.parse(remote.updatedAt || 0) || 0;

  if (rt > lt) {
    try { localStorage.setItem(LS_LAST, JSON.stringify(remote)); } catch {}
    return remote;
  }

  return local;
}

let writeTimer = null;
let pendingWrite = null;
let writing = false;
let lastSentKey = '';

export function saveLastRead(surah, ayah, immediate = false) {
  saveLocalLastRead(surah, ayah);
  pendingWrite = { surah: Number(surah), ayah: Number(ayah) };
  const key = `${pendingWrite.surah}:${pendingWrite.ayah}`;
  if (key === lastSentKey && !writing) return;
  clearTimeout(writeTimer);
  if (immediate) {
    flushLastReadWrite(true);
  } else {
    writeTimer = setTimeout(() => flushLastReadWrite(false), 1200);
  }
}

export async function flushLastReadWrite(keepalive = false) {
  if (!pendingWrite || writing) return;
  const token = getToken();
  if (!token) return;

  const target = pendingWrite;
  const key = `${target.surah}:${target.ayah}`;
  if (key === lastSentKey) return;

  writing = true;
  pendingWrite = null;

  const ok = await putLastRead(target.surah, target.ayah, token, keepalive);
  writing = false;

  if (ok) {
    lastSentKey = key;
  } else {
    if (!pendingWrite) pendingWrite = target;
    clearTimeout(writeTimer);
    writeTimer = setTimeout(() => flushLastReadWrite(false), 2500);
  }

  if (pendingWrite && `${pendingWrite.surah}:${pendingWrite.ayah}` !== lastSentKey) {
    clearTimeout(writeTimer);
    writeTimer = setTimeout(() => flushLastReadWrite(false), 1200);
  }
}

async function putLastRead(surah, ayah, token, keepalive) {
  const apiUrl = `https://api.github.com/repos/${OWNER}/${REPO}/contents/${LAST_READ_PATH}`;
  const headers = {
    'Authorization': `Bearer ${token}`,
    'Accept': 'application/vnd.github+json',
    'Content-Type': 'application/json'
  };

  const payload = {
    surah: Number(surah),
    ayah: Number(ayah),
    updatedAt: new Date().toISOString()
  };
  const contentB64 = btoa(unescape(encodeURIComponent(JSON.stringify(payload, null, 2) + '\n')));

  const attempt = async (sha) => {
    const body = {
      message: `last-read: ${payload.surah}:${payload.ayah}`,
      content: contentB64,
      branch: BRANCH
    };
    if (sha) body.sha = sha;
    try {
      const res = await fetch(apiUrl, {
        method: 'PUT',
        headers,
        body: JSON.stringify(body),
        keepalive: !!keepalive
      });
      if (res.ok) {
        try {
          const j = await res.json();
          if (j && j.content && j.content.sha) {
            try { localStorage.setItem(LS_SHA, j.content.sha); } catch {}
          }
        } catch {}
        return true;
      }
    } catch {}
    return false;
  };

  let sha = '';
  try { sha = localStorage.getItem(LS_SHA) || ''; } catch {}

  if (sha) {
    if (await attempt(sha)) return true;
    try { localStorage.removeItem(LS_SHA); } catch {}
    sha = '';
  }

  try {
    const g = await fetch(`${apiUrl}?ref=${BRANCH}&t=${Date.now()}`, {
      headers,
      cache: 'no-store'
    });
    if (g.ok) {
      const j = await g.json();
      sha = j.sha || '';
      if (sha) {
        try { localStorage.setItem(LS_SHA, sha); } catch {}
      }
    } else if (g.status === 404) {
      sha = '';
      try { localStorage.removeItem(LS_SHA); } catch {}
    } else {
      return false;
    }
  } catch {
    return false;
  }

  return await attempt(sha);
}
