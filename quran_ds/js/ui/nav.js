
```js
import { state } from '../state.js';
import { el, icon, replace } from '../utils/dom.js';
import { toggleTheme } from './theme.js';
import { openSettingsModal } from './settings.js';
import { openAskModal } from './ask.js';
import { openModelsModal } from './models.js';
import { showContextMenu } from './context-menu.js';
import { toHome, toSurah } from '../router.js';
import { toFa } from '../utils/format.js';

let wired = false;

export function initNav() {
  if (wired) return;
  wired = true;

  const backBtn = document.getElementById('btn-back');
  const indexBtn = document.getElementById('btn-index');
  const askBtn = document.getElementById('btn-ask');
  const modelsBtn = document.getElementById('btn-models');
  const themeBtn = document.getElementById('btn-theme');
  const settingsBtn = document.getElementById('btn-settings');

  backBtn?.addEventListener('click', () => {
    const route = state.get('route');
    if (route.name === 'surah') toHome();
    else history.back();
  });

  indexBtn?.addEventListener('click', (e) => {
    const rect = indexBtn.getBoundingClientRect();
    openMenuAt(e, rect);
  });

  askBtn?.addEventListener('click', () => openAskModal());

  modelsBtn?.addEventListener('click', () => openModelsModal());

  themeBtn?.addEventListener('click', () => {
    const next = toggleTheme();
    const label = next === 'dark' ? 'تیره' : next === 'light' ? 'روشن' : 'کاغذی';
    import('./toast.js').then(({ toastInfo }) => toastInfo(`پوسته: ${label}`));
  });

  settingsBtn?.addEventListener('click', () => openSettingsModal());

  state.on('route', renderAppbar);
  renderAppbar(state.get('route'));
}

function openMenuAt(e, rect) {
  const route = state.get('route');
  const items = [
    { type: 'header', label: 'ناوبری' },
    { label: 'خانه', icon: 'bookOpen', onClick: () => toHome() },
    { label: 'ادامهٔ تلاوت', icon: 'arrowLeft', onClick: () => {
        const rs = state.get('readingState');
        if (rs) toSurah(rs.surah, rs.ayah);
        else toSurah(1, 1);
      } },
    '-',
    { type: 'header', label: 'ابزار' },
    { label: 'پرسش از هوش', icon: 'sparkles', onClick: () => openAskModal() },
    { label: 'مدل‌های هوش', icon: 'cpu', onClick: () => openModelsModal() },
    { label: 'تنظیمات', icon: 'settings', onClick: () => openSettingsModal() },
  ];
  if (route.name === 'surah') {
    items.splice(2, 0, {
      label: `سورهٔ ${toFa(route.params.surah)}`,
      icon: 'bookOpen',
      onClick: () => toSurah(route.params.surah, 1),
    });
  }
  showContextMenu(rect.left, rect.bottom + 6, items);
}

export function renderAppbar(route) {
  const backBtn = document.getElementById('btn-back');
  const title = document.getElementById('appbar-title');
  const showBack = route.name !== 'home';
  if (backBtn) backBtn.hidden = !showBack;
  if (!title) return;
  if (route.name === 'surah') {
    title.textContent = `سورهٔ ${toFa(route.params.surah)}`;
  } else {
    title.textContent = '';
  }
  document.title = route.name === 'surah' ? `سورهٔ ${toFa(route.params.surah)}` : 'قرآن';
}

export function setAppbarTitle(text) {
  const title = document.getElementById('appbar-title');
  if (title) title.textContent = text || '';
}
