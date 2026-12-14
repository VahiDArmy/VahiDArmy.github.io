/* =========================================================================
   backdrop.js — canvas starfield + drifting lattice + pointer parallax.
   Purely decorative; degrades to nothing on reduced motion.
   ========================================================================= */

import { prefersReducedMotion, rand, randInt, clamp, lerp } from './utils.js';

const STAR_COUNT_DESKTOP = 190;
const STAR_COUNT_MOBILE = 90;
const LATTICE_RADIUS = 210;

export function createBackdrop(canvas) {
  if (!canvas) return { start() {}, stop() {} };

  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return { start() {}, stop() {} };

  let width = 0;
  let height = 0;
  let dpr = 1;
  let stars = [];
  let nodes = [];
  let rafId = 0;
  let running = false;
  let reduced = prefersReducedMotion();

  const pointer = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
  const palette = ['#d8b26a', '#f2dca4', '#79d6cd', '#a99cff', '#c8cfe0'];

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth || window.innerWidth;
    height = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seed();
  }

  function seed() {
    const count = width < 720 ? STAR_COUNT_MOBILE : STAR_COUNT_DESKTOP;
    stars = new Array(count).fill(0).map(() => makeStar());
    nodes = new Array(randInt(5, 8)).fill(0).map(() => makeNode());
  }

  function makeStar() {
    return {
      x: rand(0, width),
      y: rand(0, height),
      r: rand(0.35, 1.55),
      a: rand(0.06, 0.55),
      phase: rand(0, Math.PI * 2),
      speed: rand(0.0004, 0.0016),
      drift: rand(-0.02, 0.02),
      depth: rand(0.2, 1),
      color: palette[randInt(0, palette.length - 1)],
    };
  }

  function makeNode() {
    return {
      x: rand(0.12, 0.88) * width,
      y: rand(0.12, 0.88) * height,
      vx: rand(-0.06, 0.06),
      vy: rand(-0.05, 0.05),
      r: rand(1.1, 2.6),
      a: rand(0.1, 0.34),
    };
  }

  function tick(time) {
    if (!running) return;

    ctx.clearRect(0, 0, width, height);

    pointer.x = lerp(pointer.x, pointer.tx, 0.045);
    pointer.y = lerp(pointer.y, pointer.ty, 0.045);

    const px = (pointer.x - 0.5) * 2;
    const py = (pointer.y - 0.5) * 2;

    // --- stars ---
    for (const s of stars) {
      const twinkle = 0.5 + 0.5 * Math.sin(time * s.speed + s.phase);
      const alpha = clamp(s.a * (0.35 + twinkle * 0.9), 0, 1);

      s.x += s.drift;
      if (s.x < -4) s.x = width + 4;
      if (s.x > width + 4) s.x = -4;

      const ox = px * 12 * s.depth;
      const oy = py * 12 * s.depth;

      ctx.beginPath();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = s.color;
      ctx.arc(s.x + ox, s.y + oy, s.r, 0, Math.PI * 2);
      ctx.fill();

      if (s.r > 1.15) {
        ctx.globalAlpha = alpha * 0.24;
        ctx.beginPath();
        ctx.arc(s.x + ox, s.y + oy, s.r * 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // --- lattice nodes ---
    ctx.globalAlpha = 1;
    for (const n of nodes) {
      n.x += n.vx;
      n.y += n.vy;
      if (n.x < 0 || n.x > width) n.vx *= -1;
      if (n.y < 0 || n.y > height) n.vy *= -1;
    }

    for (let i = 0; i < nodes.length; i += 1) {
      for (let j = i + 1; j < nodes.length; j += 1) {
        const a = nodes[i];
        const b = nodes[j];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const dist = Math.hypot(dx, dy);
        if (dist > LATTICE_RADIUS) continue;
        const strength = 1 - dist / LATTICE_RADIUS;
        ctx.beginPath();
        ctx.globalAlpha = strength * 0.1;
        ctx.strokeStyle = '#d8b26a';
        ctx.lineWidth = 0.6;
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }

    for (const n of nodes) {
      ctx.beginPath();
      ctx.globalAlpha = n.a * 0.7;
      ctx.fillStyle = '#f2dca4';
      ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = 1;
    rafId = requestAnimationFrame(tick);
  }

  function onPointerMove(evt) {
    pointer.tx = evt.clientX / window.innerWidth;
    pointer.ty = evt.clientY / window.innerHeight;
  }

  function onVisibility() {
    if (document.hidden) stop();
    else start();
  }

  function onResize() {
    resize();
  }

  function start() {
    if (running || reduced) return;
    running = true;
    rafId = requestAnimationFrame(tick);
  }

  function stop() {
    running = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
  }

  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;

  resize();
  if (ro) ro.observe(canvas);
  window.addEventListener('resize', onResize, { passive: true });
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);

  const mq = typeof matchMedia === 'function'
    ? matchMedia('(prefers-reduced-motion: reduce)')
    : null;

  if (mq) {
    const handler = (e) => {
      reduced = e.matches;
      if (reduced) stop();
      else start();
    };
    if (mq.addEventListener) mq.addEventListener('change', handler);
    else if (mq.addListener) mq.addListener(handler);
  }

  if (!reduced) start();

  return {
    start,
    stop,
    destroy() {
      stop();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('visibilitychange', onVisibility);
      if (ro) ro.disconnect();
    },
  };
}
