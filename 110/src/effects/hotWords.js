export function initHotWords(contentEl) {
  const setHot = (word, on) => {
    const i = word.dataset.i;
    if (i == null) return;
    const verse = word.closest('.verse');
    if (!verse) return;
    const pw = verse.querySelector('.pw[data-i="' + i + '"]');
    if (pw) pw.classList.toggle('hot', on);
  };

  const onOver = (e) => {
    if (e.pointerType !== 'mouse') return;
    const w = e.target.closest('.w');
    if (w) setHot(w, true);
  };
  const onOut = (e) => {
    if (e.pointerType !== 'mouse') return;
    const w = e.target.closest('.w');
    if (w) setHot(w, false);
  };

  contentEl.addEventListener('pointerover', onOver);
  contentEl.addEventListener('pointerout', onOut);

  let touchHot = null;
  let downPoint = null;

  const clearTouchHot = () => {
    if (!touchHot) return;
    touchHot.w.classList.remove('hot');
    touchHot.pw.classList.remove('hot');
    touchHot = null;
  };

  const onDown = (e) => {
    if (e.pointerType === 'mouse') return;
    downPoint = { x: e.clientX, y: e.clientY };
  };
  const onCancel = () => { downPoint = null; };
  const onUp = (e) => {
    if (e.pointerType === 'mouse' || !downPoint) return;
    const dx = e.clientX - downPoint.x;
    const dy = e.clientY - downPoint.y;
    downPoint = null;
    if (Math.hypot(dx, dy) > 12) return;

    const w = e.target.closest('.w');
    if (!w) { clearTouchHot(); return; }

    const i = w.dataset.i;
    const verse = w.closest('.verse');
    const pw = verse && verse.querySelector('.pw[data-i="' + i + '"]');
    if (!pw) return;

    if (touchHot && touchHot.w === w) { clearTouchHot(); return; }
    clearTouchHot();
    w.classList.add('hot');
    pw.classList.add('hot');
    touchHot = { w, pw };
  };
  const onDocDown = (e) => {
    if (e.pointerType === 'mouse') return;
    if (!e.target.closest('.w')) clearTouchHot();
  };

  contentEl.addEventListener('pointerdown', onDown);
  contentEl.addEventListener('pointercancel', onCancel);
  contentEl.addEventListener('pointerup', onUp, { passive: true });
  document.addEventListener('pointerdown', onDocDown, true);

  return () => {
    contentEl.removeEventListener('pointerover', onOver);
    contentEl.removeEventListener('pointerout', onOut);
    contentEl.removeEventListener('pointerdown', onDown);
    contentEl.removeEventListener('pointercancel', onCancel);
    contentEl.removeEventListener('pointerup', onUp);
    document.removeEventListener('pointerdown', onDocDown, true);
  };
}
