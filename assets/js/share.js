(() => {
  const section = document.querySelector('.post-share');
  const copy = section.querySelector('[data-copy]');
  const native = section.querySelector('[data-native]');
  const status = section.querySelector('[role="status"]');
  const manual = section.querySelector('label');
  const input = manual.querySelector('input');
  const data = { title: section.dataset.title, url: input.value };
  let timer;

  function showLink() {
    status.textContent = '';
    manual.hidden = false;
    input.focus();
    input.select();
  }

  copy.hidden = false;
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(data.url);
      section.dispatchEvent(new Event('article:copied', { bubbles: true }));
      manual.hidden = true;
      status.textContent = status.dataset.copied;
      clearTimeout(timer);
      timer = setTimeout(() => { status.textContent = ''; }, 3000);
    } catch {
      showLink();
    }
  });

  if (navigator.share && (!navigator.canShare || navigator.canShare(data))) {
    native.hidden = false;
    native.addEventListener('click', async () => {
      try {
        await navigator.share(data);
        section.dispatchEvent(new Event('article:shared', { bubbles: true }));
      } catch (error) {
        if (error.name !== 'AbortError') showLink();
      }
    });
  }
})();
