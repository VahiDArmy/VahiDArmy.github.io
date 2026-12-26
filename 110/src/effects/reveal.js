export function initReveal(verseNodes) {
  const verses = Array.from(verseNodes);
  if (!('IntersectionObserver' in window)) {
    verses.forEach(v => v.classList.add('in'));
    return () => {};
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.classList.add('in');
        io.unobserve(e.target);
      }
    });
  }, { threshold: 0.06, rootMargin: '0px 0px -6% 0px' });

  verses.forEach(v => io.observe(v));
  return () => io.disconnect();
}
