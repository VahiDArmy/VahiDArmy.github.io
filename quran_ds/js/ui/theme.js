
```js
import { state } from '../state.js';
import { DEFAULT_SETTINGS } from '../config.js';
import { getItem, setItem } from '../utils/storage.js';

const THEMES = ['dark', 'light', 'sepia'];

export function applyTheme(theme) {
  const t = THEMES.includes(theme) ? theme : 'dark';
  document.documentElement.setAttribute('data-theme', t);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', t === 'dark' ? '#0b0d10' : t === 'light' ? '#f7f4ee' : '#ece3d0');
}

export function applySettings(settings) {
  applyTheme(settings.theme);
  document.documentElement.style.setProperty('--arabic-size', `${settings.arabicSize}px`);
  document.documentElement.style.setProperty('--arabic-lh', String(settings.arabicLineHeight));
  document.documentElement.style.setProperty('--persian-size', `${settings.persianSize}px`);
  document.documentElement.style.setProperty('--persian-lh', String(settings.persianLineHeight));
  document.body.classList.toggle('show-translation', Boolean(settings.translationVisible));
  document.body.classList.toggle('hide-ornaments', !settings.showOrnaments);
  document.body.classList.toggle('hide-saved-words', !settings.showSavedWords);
}

export function loadSettings() {
  const stored = getItem('settings', null);
  const merged = { ...DEFAULT_SETTINGS, ...(stored && typeof stored === 'object' ? stored : {}) };
  state.set('settings', merged);
  applySettings(merged);
  return merged;
}

export function updateSettings(patch) {
  const next = { ...state.get('settings'), ...patch };
  state.set('settings', next);
  setItem('settings', next);
  applySettings(next);
  return next;
}

export function toggleTheme() {
  const cur = state.get('settings').theme;
  const idx = THEMES.indexOf(cur);
  const next = THEMES[(idx + 1) % THEMES.length];
  updateSettings({ theme: next });
  return next;
}

export function toggleTranslation() {
  const next = !state.get('settings').translationVisible;
  updateSettings({ translationVisible: next });
  return next;
}

export { THEMES };
