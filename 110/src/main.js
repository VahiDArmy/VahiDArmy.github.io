import { addRoute, start } from './router.js';
import { initStarfield } from './effects/starfield.js';
import { initCursorGlow } from './effects/cursorGlow.js';
import { initProgress } from './components/progress.js';
import { initTimer } from './components/timer.js';
import { initToTop } from './components/toTop.js';
import { istighfarView } from './views/istighfar.js';

initStarfield();
initCursorGlow();
initProgress();
initTimer();
initToTop();

addRoute('/', istighfarView);

start();
