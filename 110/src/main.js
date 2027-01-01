import { addRoute, start } from './router.js';
import { initStarfield } from './effects/starfield.js';
import { initCursorGlow } from './effects/cursorGlow.js';
import { initProgress } from './components/progress.js';
import { initTimer } from './components/timer.js';
import { initToTop } from './components/toTop.js';
import { initSettingsModal } from './components/settingsModal.js';
import { initAiModelsModal } from './components/aiModelsModal.js';
import { istighfarView } from './views/istighfar.js';
import { quranListView } from './views/quranList.js';
import { quranReaderView } from './views/quranReader.js';
import { getPendingExternalAnswer } from './data/deepseek.js';

initStarfield();
initCursorGlow();
initProgress();
initTimer();
initToTop();
initSettingsModal();
initAiModelsModal();

addRoute('/', istighfarView);
addRoute('/quran', quranListView);
addRoute('/quran/:surah', quranReaderView);
addRoute('/quran/:surah/:ayah', quranReaderView);

start();

/* اگر صفحه از لینک پاسخ دیپ‌سیک باز شده باشد، مستقیم به همان آیه برو */
const pendingAnswer = getPendingExternalAnswer();
if (pendingAnswer && pendingAnswer.surah) {
  const target = `#/quran/${pendingAnswer.surah}/${pendingAnswer.ayah}`;
  const cur = location.hash || '#/';
  if (!cur.startsWith(`#/quran/${pendingAnswer.surah}`)) {
    location.hash = target;
  }
}
