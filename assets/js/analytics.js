(() => {
  const { id, origin, confirmation } = document.currentScript.dataset;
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

  const signupKey = lang => 'mb-signup-v1-' + lang;
  const languages = ['en-CA', 'fr-CA'];
  const maxAge = 7 * 86400000;
  const redirected = confirmation && new URLSearchParams(location.search).get('via') === 'mailerlite';
  if (confirmation && (location.search || location.hash)) {
    history.replaceState(history.state, '', location.pathname);
  }

  function rememberSignup(params) {
    const source = new URL(document.querySelector('link[rel=canonical]').href).pathname;
    try {
      localStorage.setItem(signupKey(params.target_language), JSON.stringify({
        time: Date.now(), source, placement: params.link_location,
        category: context.article_category, series: context.article_series
      }));
    } catch { /* Storage is optional. */ }
  }

  // A redirect is a browser-side signal, not proof of subscriber status.
  function checkSignup(lang) {
    const pending = signupKey(lang);
    try {
      const raw = localStorage.getItem(pending);
      if (!raw) return;
      const signup = JSON.parse(raw);
      const age = Date.now() - signup.time;
      const valid = age >= 0 && age <= maxAge;
      if (valid && !(redirected && lang === language)) return;
      localStorage.removeItem(pending);
      if (!valid || localStorage.getItem(key) !== 'yes') return;
      gtag('event', 'newsletter_signup', {
        ...context, method: 'mailerlite', target_language: lang,
        signup_source_page: signup.source, link_location: signup.placement,
        article_category: signup.category, article_series: signup.series
      });
    } catch { /* Skip attribution when storage is unavailable or malformed. */ }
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
      if (name === 'subscribe_click') rememberSignup(params);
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
      page_referrer: confirmation ? '' : document.referrer.split(/[?#]/)[0],
      content_group: language
    });
    for (const lang of languages) {
      if (navigator.locks) navigator.locks.request(signupKey(lang), () => checkSignup(lang));
      else checkSignup(lang);
    }
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
    document.head.appendChild(script);
  }

  function stop() {
    try { languages.forEach(lang => localStorage.removeItem(signupKey(lang))); } catch { /* Storage blocked. */ }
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
