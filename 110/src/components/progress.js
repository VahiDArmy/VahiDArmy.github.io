export function initProgress() {
  const bar = document.getElementById('bar');
  const toTop = document.getElementById('toTop');
  const rail = document.getElementById('rail');

  let ticking = false;
  let lastActive = -1;

  function doUpdate() {
    const doc = document.documentElement;
    const max = doc.scrollHeight - window.innerHeight;
    const pct = max > 0 ? (window.scrollY / max) * 100 : 0;
    bar.style.width = pct.toFixed(2) + '%';

    toTop.classList.toggle('on', window.scrollY > window.innerHeight * 0.85);

    const hasRail = rail.children.length > 0;
    rail.classList.toggle('on', hasRail && window.scrollY > window.innerHeight * 0.55);

    const verses = document.querySelectorAll('.verse');
    const railButtons = rail.querySelectorAll('button');
    const mid = window.innerHeight * 0.46;
    let active = -1;
    for (let i = 0; i < verses.length; i++) {
      const r = verses[i].getBoundingClientRect();
      if (r.top <= mid && r.bottom >= mid) { active = i; break; }
      if (r.top > mid) { if (active === -1) active = Math.max(0, i - 1); break; }
    }
    if (active === -1) active = Math.max(0, verses.length - 1);

    if (active !== lastActive) {
      if (lastActive >= 0 && railButtons[lastActive]) railButtons[lastActive].classList.remove('on');
      if (railButtons[active]) railButtons[active].classList.add('on');
      lastActive = active;
    }
  }

  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { doUpdate(); ticking = false; });
  }

  const refresh = () => requestAnimationFrame(() => {
    lastActive = -1;
    doUpdate();
  });

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  window.addEventListener('route:change', refresh);

  onScroll();
}
