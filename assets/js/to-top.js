(() => {
  const link = document.querySelector('.to-top');
  const guide = document.querySelector('.reading-guide');
  if (!link || !guide) return;

  const observer = new IntersectionObserver(([entry]) => {
    link.hidden = entry.boundingClientRect.bottom > 0;
  });
  observer.observe(guide);
})();

(() => {
  const body = document.querySelector('.essay-body');
  const bar = document.querySelector('.reading-progress');
  if (!body || !bar) return;

  const consent = document.getElementById('analytics-choice');
  function update() {
    const { top, height } = body.getBoundingClientRect();
    const visibleBottom = window.innerHeight - (consent?.offsetHeight || 0);
    const fraction = (visibleBottom - top) / height;
    bar.style.transform = 'scaleX(' + Math.max(0, Math.min(1, fraction)) + ')';
  }

  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  const observer = new ResizeObserver(update);
  observer.observe(body);
  observer.observe(document.querySelector('.reading-guide'));
  observer.observe(document.body);
  update();
})();
