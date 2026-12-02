
```js
import { state } from './state.js';

function parseHash(hash) {
  const raw = (hash || '').replace(/^#/, '');
  if (!raw || raw === '/') return { name: 'home', params: {} };
  const [pathPart, queryPart] = raw.split('?');
  const parts = pathPart.split('/').filter(Boolean);
  const params = {};
  if (queryPart) {
    for (const pair of queryPart.split('&')) {
      const [k, v] = pair.split('=');
      if (k) params[decodeURIComponent(k)] = decodeURIComponent(v ?? '');
    }
  }
  if (parts[0] === 'surah' && parts[1]) {
    const num = Number(parts[1]);
    return {
      name: 'surah',
      params: {
        surah: Number.isFinite(num) ? num : null,
        ayah: params.ayah ? Number(params.ayah) : null,
        word: params.word != null && params.word !== '' ? Number(params.word) : null,
      },
    };
  }
  return { name: 'home', params: {} };
}

export function currentRoute() {
  return parseHash(window.location.hash);
}

export function navigate(path, { replace = false } = {}) {
  const target = path.startsWith('#') ? path : `#${path}`;
  if (replace) {
    const url = `${window.location.pathname}${window.location.search}${target}`;
    window.history.replaceState(null, '', url);
    handleRouteChange();
  } else {
    if (window.location.hash === target) {
      handleRouteChange();
      return;
    }
    window.location.hash = target;
  }
}

export function toHome() {
  navigate('/');
}

export function toSurah(surah, ayah = null) {
  const base = `/surah/${surah}`;
  navigate(ayah ? `${base}?ayah=${ayah}` : base);
}

const listeners = new Set();

export function onRoute(handler) {
  listeners.add(handler);
  return () => listeners.delete(handler);
}

let lastKey = '';

function handleRouteChange() {
  const route = currentRoute();
  const key = JSON.stringify(route);
  if (key === lastKey) return;
  lastKey = key;
  state.set('route', route);
  for (const fn of listeners) {
    try { fn(route); } catch (err) { console.error(err); }
  }
}

export function startRouter() {
  window.addEventListener('hashchange', handleRouteChange);
  handleRouteChange();
}
