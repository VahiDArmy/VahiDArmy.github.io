/* AIFORGE — theme handling. */

export const THEMES = ['dark', 'light', 'oled'];

const META = { dark: '#07070c', light: '#f4f3fa', oled: '#000000' };

export function applyTheme(theme) {
  const next = THEMES.includes(theme) ? theme : 'dark';
  document.documentElement.dataset.theme = next;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', META[next]);
  return next;
}

export function cycleTheme(current) {
  const index = THEMES.indexOf(current);
  return THEMES[(index + 1) % THEMES.length];
}
