export function initStarfield() {
  const cv = document.getElementById('stars');
  if (!cv) return;
  const ctx = cv.getContext('2d');

  let W = 0, H = 0;
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  let stars = [];
  let shooters = [];
  const t0 = performance.now();

  function makeSprite(rgb) {
    const s = document.createElement('canvas');
    s.width = s.height = 32;
    const c = s.getContext('2d');
    const g = c.createRadialGradient(16,16,0,16,16,16);
    g.addColorStop(0, `rgba(${rgb},1)`);
    g.addColorStop(.4, `rgba(${rgb},.5)`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g;
    c.fillRect(0,0,32,32);
    return s;
  }

  const SPRITES = {
    40: makeSprite('255,228,178'),
    210: makeSprite('190,224,255'),
    0: makeSprite('238,240,255')
  };

  function initStars() {
    const count = Math.round(Math.min(W * H / 14000, 220));
    stars = [];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: Math.random() * W,
        y: Math.random() * H,
        r: Math.random() * 1.2 + 0.25,
        ph: Math.random() * Math.PI * 2,
        sp: Math.random() * 0.9 + 0.25,
        vy: Math.random() * 0.05 + 0.008,
        vx: (Math.random() - 0.5) * 0.02,
        hue: Math.random() < 0.16 ? 40 : (Math.random() < 0.5 ? 210 : 0)
      });
    }
  }

  function resize() {
    W = window.innerWidth;
    H = window.innerHeight;
    cv.width = Math.floor(W * DPR);
    cv.height = Math.floor(H * DPR);
    cv.style.width = W + 'px';
    cv.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    initStars();
  }
  window.addEventListener('resize', resize);
  resize();

  function spawnShooter() {
    const fromTopLeft = Math.random() < 0.5;
    const x = fromTopLeft ? Math.random() * W * 0.5 : W * 0.5 + Math.random() * W * 0.5;
    const y = Math.random() * H * 0.35;
    const dir = fromTopLeft ? 1 : -1;
    shooters.push({
      x, y,
      vx: dir * (5 + Math.random() * 4),
      vy: 2.2 + Math.random() * 1.8,
      life: 0,
      max: 55 + Math.random() * 35,
      len: 90 + Math.random() * 90
    });
  }

  function draw(now) {
    const t = (now - t0) / 1000;
    ctx.clearRect(0, 0, W, H);

    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      s.y += s.vy;
      s.x += s.vx;
      if (s.y > H + 4) { s.y = -4; s.x = Math.random() * W; }
      if (s.x < -4) s.x = W + 4;
      if (s.x > W + 4) s.x = -4;

      const tw = 0.55 + 0.45 * Math.sin(t * s.sp + s.ph);
      const a = 0.18 + tw * 0.62;

      let col;
      if (s.hue === 40) col = `rgba(255,228,178,${a})`;
      else if (s.hue === 210) col = `rgba(190,224,255,${a})`;
      else col = `rgba(238,240,255,${a})`;

      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();

      if (s.r > 1.05) {
        const sp = SPRITES[s.hue];
        const sz = s.r * 12;
        ctx.globalAlpha = 0.30 * tw;
        ctx.drawImage(sp, s.x - sz/2, s.y - sz/2, sz, sz);
        ctx.globalAlpha = 1;
      }
    }

    if (Math.random() < 0.0045 && shooters.length < 2) spawnShooter();

    for (let i = shooters.length - 1; i >= 0; i--) {
      const sh = shooters[i];
      sh.life++;
      sh.x += sh.vx;
      sh.y += sh.vy;

      const fade = 1 - sh.life / sh.max;
      if (fade <= 0 || sh.x < -200 || sh.x > W + 200 || sh.y > H + 200) {
        shooters.splice(i, 1);
        continue;
      }

      const nx = sh.x - sh.vx * (sh.len / 8);
      const ny = sh.y - sh.vy * (sh.len / 8);

      const grad = ctx.createLinearGradient(sh.x, sh.y, nx, ny);
      grad.addColorStop(0, `rgba(255,246,224,${0.85 * fade})`);
      grad.addColorStop(0.4, `rgba(200,230,255,${0.35 * fade})`);
      grad.addColorStop(1, 'rgba(255,255,255,0)');

      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sh.x, sh.y);
      ctx.lineTo(nx, ny);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(sh.x, sh.y, 1.8, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,245,${fade})`;
      ctx.fill();
    }
  }

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function loop(now) {
    draw(now);
    requestAnimationFrame(loop);
  }

  if (!reduce) requestAnimationFrame(loop);
  else draw(performance.now());
}
