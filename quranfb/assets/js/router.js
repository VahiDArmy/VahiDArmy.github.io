/**
 * router.js — hash routing: #/s/<surah>[/a/<ayah>]
 */
import { store } from './store.js';

export function parseRoute(hash = window.location.hash) {
  const match = /^#\/s\/(\d{1,3})(?:\/a\/(\d{1,3}))?/.exec(hash || '');
  if (match) {
    const surah = Number(match[1]);
    const ayah = match[2] ? Number(match[2]) : null;
    if (surah >= 1 && surah <= 114) {
      return { name: 'surah', surah, ayah };
    }
  }
  return { name: 'home' };
}

export function startRouter(onRoute) {
  let lastHash = null;

  const dispatch = () => {
    const route = parseRoute();
    if (route.name === 'home') {
      const last = store.get('lastRead') || { surah: 1, ayah: null };
      const target = `#/s/${last.surah || 1}${last.ayah ? `/a/${last.ayah}` : ''}`;
      if (window.location.hash !== target) {
        window.history.replaceState(null, '', target);
      }
      onRoute({ name: 'surah', surah: Number(last.surah) || 1, ayah: last.ayah || null });
      lastHash = window.location.hash;
      return;
    }
    if (window.location.hash === lastHash) return;
    lastHash = window.location.hash;
    onRoute(route);
  };

  window.addEventListener('hashchange', dispatch);
  dispatch();

  return {
    navigate(route) {
      const hash = route.ayah ? `#/s/${route.surah}/a/${route.ayah}` : `#/s/${route.surah}`;
      if (window.location.hash === hash) dispatch();
      else window.location.hash = hash;
    },
  };
}
