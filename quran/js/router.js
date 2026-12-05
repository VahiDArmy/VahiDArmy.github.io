// =============================================================
// Client-side SPA Router — no full page refresh
// Uses hash routing for maximum compatibility with static GitHub Pages
// =============================================================
const Router = (function () {
  const routes = new Map();
  let current = null;
  let appEl = null;
  let onBeforeNavigate = null;
  let onAfterNavigate = null;
  let cleanup = null;      // returned by the active view; called when leaving it
  let navToken = 0;        // lets a slow, outdated navigation notice it was replaced

  function init(containerSelector = '#app') {
    appEl = document.querySelector(containerSelector);
    if (!appEl) {
      console.error('Router: #app container not found');
      return;
    }

    // Hash routing only needs hashchange. Listening to popstate as well made
    // every back/forward navigation run the route handler twice.
    window.addEventListener('hashchange', handleRoute);

    // Initial route
    handleRoute();
  }

  function register(path, handler) {
    // path examples: '/', '/work', '/browse', '/browse/:surah/:ayah', '/login'
    routes.set(path, handler);
  }

  function navigate(path, { replace = false, state = null } = {}) {
    const hash = path.startsWith('#') ? path : '#' + (path.startsWith('/') ? path : '/' + path);
    if (replace) {
      location.replace(hash);
    } else {
      location.hash = hash;
    }
  }

  // Splits "#/browse/2/255?x=1" into the path and its query string.
  function parseHash() {
    const raw = location.hash.slice(1) || '/';
    const q = raw.indexOf('?');
    let path = q === -1 ? raw : raw.slice(0, q);
    const query = new URLSearchParams(q === -1 ? '' : raw.slice(q + 1));
    if (!path.startsWith('/')) path = '/' + path;
    if (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1);
    return { path, query };
  }

  function getPath() {
    return parseHash().path;
  }

  function getQuery() {
    return parseHash().query;
  }

  function matchRoute(path) {
    // exact match first
    if (routes.has(path)) {
      return { handler: routes.get(path), params: {} };
    }

    // simple param matching: /browse/:surah/:ayah
    for (const [pattern, handler] of routes) {
      const patternParts = pattern.split('/');
      const pathParts = path.split('/');
      if (patternParts.length !== pathParts.length) continue;

      const params = {};
      let ok = true;
      for (let i = 0; i < patternParts.length; i++) {
        if (patternParts[i].startsWith(':')) {
          params[patternParts[i].slice(1)] = pathParts[i];
        } else if (patternParts[i] !== pathParts[i]) {
          ok = false;
          break;
        }
      }
      if (ok) return { handler, params };
    }

    // fallback
    if (routes.has('/')) return { handler: routes.get('/'), params: {} };
    return null;
  }

  async function handleRoute() {
    const { path, query } = parseHash();
    const match = matchRoute(path);
    const token = ++navToken;

    if (!match) {
      console.warn('No route for', path);
      navigate('/', { replace: true });
      return;
    }

    // Loading indicator
    document.documentElement.classList.add('is-navigating');
    if (typeof onBeforeNavigate === 'function') {
      try { await onBeforeNavigate(path, current); } catch (e) {}
    }

    // Update active nav
    document.querySelectorAll('[data-route]').forEach((el) => {
      const r = el.getAttribute('data-route');
      const isActive = path === r || (r !== '/' && path.startsWith(r));
      el.classList.toggle('active', isActive);
      if (el.tagName === 'A') {
        if (isActive) el.setAttribute('aria-current', 'page');
        else el.removeAttribute('aria-current');
      }
    });

    // Let the view we are leaving release timers, listeners, simulations…
    if (typeof cleanup === 'function') {
      try { cleanup(); } catch (e) { console.error('Route cleanup error:', e); }
    }
    cleanup = null;

    try {
      const result = await match.handler({ path, params: match.params, query, container: appEl });
      if (token === navToken) {
        cleanup = typeof result === 'function' ? result : null;
        current = path;
      } else if (typeof result === 'function') {
        // A newer navigation started while this view was loading.
        try { result(); } catch (e) {}
      }
    } catch (err) {
      console.error('Route handler error:', err);
      UI?.toast?.('خطا در بارگذاری صفحه');
    } finally {
      document.documentElement.classList.remove('is-navigating');
      if (typeof onAfterNavigate === 'function') {
        try { await onAfterNavigate(path); } catch (e) {}
      }
      // Smooth scroll to top on view change
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function setHooks({ before, after } = {}) {
    onBeforeNavigate = before || null;
    onAfterNavigate = after || null;
  }

  // Helper for links: <a href="#/browse" data-route="/browse">
  function interceptLinks() {
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href^="#/"]');
      if (!a) return;
      // allow middle-click / ctrl etc
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      const href = a.getAttribute('href');
      navigate(href.slice(1)); // remove #
    });
  }

  return {
    init,
    register,
    navigate,
    getPath,
    getQuery,
    setHooks,
    interceptLinks,
  };
})();
