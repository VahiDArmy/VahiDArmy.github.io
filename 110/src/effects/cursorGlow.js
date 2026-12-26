export function initCursorGlow() {
  const glow = document.getElementById('cursorGlow');
  let mx = window.innerWidth / 2, my = window.innerHeight / 2;
  let gx = mx, gy = my;
  let visible = false;

  window.addEventListener('pointermove', (e) => {
    mx = e.clientX;
    my = e.clientY;
    if (!visible) { visible = true; glow.style.opacity = '.42'; }
  }, { passive: true });

  window.addEventListener('pointerleave', () => {
    glow.style.opacity = '0';
    visible = false;
  });

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function step() {
    gx += (mx - gx) * 0.12;
    gy += (my - gy) * 0.12;
    glow.style.transform = `translate3d(${gx}px, ${gy}px, 0)`;
    requestAnimationFrame(step);
  }

  if (!reduce) requestAnimationFrame(step);
  else glow.style.transform = `translate3d(${gx}px, ${gy}px, 0)`;
}
