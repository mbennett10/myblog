(() => {
  const { id, origin } = document.currentScript.dataset;
  if (location.origin !== origin || !/^G-[A-Z0-9]+$/.test(id)) return;

  const panel = document.getElementById('analytics-choice');
  const settings = document.getElementById('analytics-settings');
  const key = 'mb-analytics-v1';
  let started = false;
  let choice;
  try { choice = localStorage.getItem(key); } catch { /* Ask on each page if storage is blocked. */ }

  function start() {
    if (started) return;
    started = true;
    window.dataLayer = window.dataLayer || [];
    function gtag() { window.dataLayer.push(arguments); }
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
      page_location: location.origin + location.pathname,
      content_group: document.documentElement.lang
    });
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
    document.head.appendChild(script);
  }

  function stop() {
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
  settings.hidden = false;
  panel.hidden = choice === 'yes' || choice === 'no';
  settings.onclick = () => {
    panel.hidden = false;
    panel.focus();
  };
  for (const button of panel.querySelectorAll('button')) {
    button.onclick = () => {
      choice = button.dataset.choice;
      try { localStorage.setItem(key, choice); } catch { /* The choice applies to this page. */ }
      panel.hidden = true;
      window['ga-disable-' + id] = choice !== 'yes';
      if (choice === 'yes') start();
      else stop();
    };
  }
  window.addEventListener('storage', event => {
    if (event.key !== key && event.key !== null) return;
    if (event.newValue !== 'yes') stop();
    else { window['ga-disable-' + id] = false; start(); }
    panel.hidden = event.newValue !== null;
  });
})();
