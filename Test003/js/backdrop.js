export function initBackdrop() {
  const canvas = document.getElementById('backdrop');
  if (!canvas) return;
  
  const ctx = canvas.getContext('2d');
  let width = canvas.width = window.innerWidth;
  let height = canvas.height = window.innerHeight;
  
  const stars = [];
  const starCount = width < 720 ? 60 : 120;
  
  for (let i = 0; i < starCount; i++) {
    stars.push({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 1.5 + 0.5,
      phase: Math.random() * Math.PI * 2,
      speed: Math.random() * 0.02 + 0.01,
      color: Math.random() > 0.8 ? '#d8b26a' : '#ffffff'
    });
  }
  
  let time = 0;
  let rafId;
  let isRunning = true;

  function draw() {
    if (!isRunning) return;
    
    ctx.clearRect(0, 0, width, height);
    time += 1;
    
    stars.forEach(star => {
      const opacity = (Math.sin(time * star.speed + star.phase) + 1) / 2;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fillStyle = star.color;
      ctx.globalAlpha = opacity * 0.4;
      ctx.fill();
    });
    
    rafId = requestAnimationFrame(draw);
  }
  
  draw();

  window.addEventListener('resize', () => {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      isRunning = false;
      cancelAnimationFrame(rafId);
    } else {
      isRunning = true;
      draw();
    }
  });
}
