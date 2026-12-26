const routes = [];
const app = () => document.getElementById('app');

export function addRoute(pattern, view) {
  const segs = pattern.split('/').filter(Boolean);
  routes.push({ segs, view });
}

function match(hash) {
  let path = hash.replace(/^#/, '');
  if (!path || path === '/') path = '/';
  const segments = path.split('/').filter(Boolean);

  for (const r of routes) {
    if (r.segs.length !== segments.length) continue;
    const params = {};
    let ok = true;
    for (let i = 0; i < r.segs.length; i++) {
      if (r.segs[i].startsWith(':')) params[r.segs[i].slice(1)] = decodeURIComponent(segments[i]);
      else if (r.segs[i] !== segments[i]) { ok = false; break; }
    }
    if (ok) return { view: r.view, params };
  }
  return null;
}

let unmount = null;

function render() {
  const hash = location.hash || '#/';

  if (unmount) {
    try { unmount(); } catch (err) { console.error(err); }
    unmount = null;
  }

  const host = app();
  host.innerHTML = '';
  window.scrollTo(0, 0);

  const m = match(hash);
  if (!m) {
    host.innerHTML = '<div style="padding:4rem 1.5rem;text-align:center;color:#f4ecdd">یافت نشد</div>';
    window.dispatchEvent(new CustomEvent('route:change'));
    return;
  }

  const result = m.view.mount(host, m.params);
  if (typeof result === 'function') unmount = result;

  window.dispatchEvent(new CustomEvent('route:change'));
}

export function navigate(hash) {
  if (location.hash !== hash) location.hash = hash;
}

export function start() {
  window.addEventListener('hashchange', render);
  render();
}
