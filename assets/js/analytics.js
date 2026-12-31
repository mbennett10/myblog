(() => {
  const { id, origin } = document.currentScript.dataset;
  if (location.origin !== origin || !/^G-[A-Z0-9]+$/.test(id)) return;

  const panel = document.getElementById('analytics-choice');
  const settings = document.getElementById('analytics-settings');
  const key = 'mb-analytics-v1';
  let started = false;
  const language = document.documentElement.lang;
  const essay = document.querySelector('article[data-essay]');
  const context = { page_language: language };
  if (essay) {
    context.article_category = document.querySelector('meta[property="article:section"]')?.content;
    if (essay.dataset.series) context.article_series = essay.dataset.series;
  }
  let readTimer;
  let readSent = false;
  let choice;
  try { choice = localStorage.getItem(key); } catch { /* Ask on each page if storage is blocked. */ }

  function gtag() { window.dataLayer.push(arguments); }

  // Keep campaign labels only. Never forward arbitrary query strings or fragments.
  function campaignLocation() {
    const url = new URL(origin + location.pathname);
    const query = new URLSearchParams(location.search);
    for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'utm_id']) {
      const value = query.get(key);
      if (value && /^[\p{L}\p{N} ._~-]{1,100}$/u.test(value)) url.searchParams.set(key, value);
    }
    return url.href;
  }

  function trackShare(method) {
    gtag('event', 'share', {
      ...context, method, content_type: 'article', item_id: location.pathname,
      link_location: 'article_end'
    });
  }

  function copied() {
    gtag('event', 'copy_link', { ...context, link_location: 'article_end' });
  }

  function shared() { trackShare('native'); }

  function trackLink(event) {
    if (event.type === 'auxclick' && event.button !== 1) return;
    const link = event.target.closest('a[data-event], button[data-event]');
    if (!link || event.defaultPrevented) return;
    const { event: name, method, resource, location: placement } = link.dataset;
    if (name === 'share') return trackShare(method);
    const params = { ...context, link_location: placement };
    if (name === 'file_download') {
      Object.assign(params, {
        file_name: link.pathname.split('/').pop(), file_extension: 'pdf',
        resource_name: resource, link_url: link.origin + link.pathname
      });
    } else if (['language_switch', 'subscribe_click', 'rss_click'].includes(name)) {
      params.target_language = link.lang || language;
    }
    gtag('event', name, params);
  }

  function watchEssay() {
    if (!essay || readSent || readTimer) return;
    let visibleSeconds = 0;
    let reachedDepth = false;
    readTimer = setInterval(() => {
      if (document.hidden) return;
      const { top, bottom, height } = essay.getBoundingClientRect();
      if (!height || bottom <= 0 || top >= window.innerHeight) return;
      visibleSeconds++;
      if (top + height * 0.75 <= window.innerHeight) reachedDepth = true;
      if (visibleSeconds >= 30 && reachedDepth) {
        clearInterval(readTimer);
        readSent = true;
        gtag('event', 'essay_read', context);
      }
    }, 1000);
  }

  function start() {
    document.addEventListener('click', trackLink);
    document.addEventListener('auxclick', trackLink);
    document.addEventListener('article:copied', copied);
    document.addEventListener('article:shared', shared);
    watchEssay();
    if (started) return;
    started = true;
    window.dataLayer = window.dataLayer || [];
    gtag('consent', 'default', {
      analytics_storage: 'granted',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied'
    });
    gtag('js', new Date());
    gtag('config', id, {
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      ...context,
      page_location: campaignLocation(),
      page_referrer: document.referrer.split(/[?#]/)[0],
      content_group: language
    });
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
    document.head.appendChild(script);
  }

  function stop() {
    document.removeEventListener('click', trackLink);
    document.removeEventListener('auxclick', trackLink);
    document.removeEventListener('article:copied', copied);
    document.removeEventListener('article:shared', shared);
    clearInterval(readTimer);
    readTimer = undefined;
    window['ga-disable-' + id] = true;
    for (const cookie of document.cookie.split(';')) {
      const name = cookie.trim().split('=')[0];
      if (name === '_ga' || name === '_ga_' + id.slice(2)) {
        document.cookie = name + '=; Max-Age=0; Path=/';
        document.cookie = name + '=; Max-Age=0; Path=/; Domain=' + location.hostname;
      }
    }
  }

  if (choice === 'yes') start();
  // Keep focused links and the back-to-top button above the sticky panel.
  new ResizeObserver(() => {
    document.documentElement.style.setProperty('--consent-height', panel.offsetHeight + 'px');
  }).observe(panel);
  settings.hidden = false;
  panel.hidden = choice === 'yes' || choice === 'no';
  let fromSettings = false;
  settings.onclick = () => {
    fromSettings = true;
    panel.hidden = false;
    panel.focus();
  };
  for (const button of panel.querySelectorAll('button')) {
    button.onclick = () => {
      choice = button.dataset.choice;
      try { localStorage.setItem(key, choice); } catch { /* The choice applies to this page. */ }
      panel.hidden = true;
      panel.querySelector('details').open = false;
      if (fromSettings) settings.focus({ preventScroll: true });
      fromSettings = false;
      window['ga-disable-' + id] = choice !== 'yes';
      if (choice === 'yes') start();
      else stop();
    };
  }
  window.addEventListener('storage', event => {
    if (event.storageArea !== localStorage) return;
    if (event.key !== key && event.key !== null) return;
    if (event.newValue !== 'yes') stop();
    else { window['ga-disable-' + id] = false; start(); }
    panel.hidden = event.newValue !== null;
  });
})();
