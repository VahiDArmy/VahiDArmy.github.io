export function initTimer() {
  const timerEl = document.getElementById('timer');
  const timerTxt = document.getElementById('timerTxt');

  let running = false;
  let accumulated = 0;
  let startedAt = 0;
  let autoPaused = false;

  const fmtTime = (sec) => {
    const s = Math.floor(sec);
    const m = Math.floor(s / 60);
    const ss = s % 60;
    const h = Math.floor(m / 60);
    const mm = m % 60;
    const p = n => String(n).padStart(2, '0');
    return h > 0 ? `${h}:${p(mm)}:${p(ss)}` : `${p(m)}:${p(ss)}`;
  };

  const elapsedMs = () => accumulated + (running ? performance.now() - startedAt : 0);

  const render = () => {
    timerTxt.textContent = fmtTime(elapsedMs() / 1000);
    timerEl.classList.toggle('running', running);
    timerEl.setAttribute('aria-pressed', running ? 'true' : 'false');
  };

  const start = () => {
    if (running) return;
    startedAt = performance.now();
    running = true;
    autoPaused = false;
    render();
  };

  const pause = () => {
    if (!running) return;
    accumulated += performance.now() - startedAt;
    running = false;
    autoPaused = false;
    render();
  };

  timerEl.addEventListener('click', (e) => {
    e.preventDefault();
    if (running) pause(); else start();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (running) {
        accumulated += performance.now() - startedAt;
        running = false;
        autoPaused = true;
        render();
      }
    } else if (autoPaused) {
      startedAt = performance.now();
      running = true;
      autoPaused = false;
      render();
    }
  });

  render();
  setInterval(() => { if (running) render(); }, 200);
  setTimeout(() => timerEl.classList.add('on'), 1200);
}
