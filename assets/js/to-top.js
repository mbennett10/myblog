(() => {
  const link = document.querySelector('.to-top');
  const guide = document.querySelector('.reading-guide');
  if (!link || !guide) return;

  const observer = new IntersectionObserver(([entry]) => {
    link.hidden = entry.boundingClientRect.bottom > 0;
  });
  observer.observe(guide);
})();
