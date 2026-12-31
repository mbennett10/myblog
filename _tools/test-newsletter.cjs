// Run against a production build with jsdom installed. No external scripts execute.
const { JSDOM } = require('jsdom');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const read = path => fs.readFileSync((process.argv[2] || '_site') + path, 'utf8');
const origin = 'https://mattbennett.ca';
const analytics = read('/assets/js/analytics.js');
const consent = { 'mb-analytics-v1': 'yes' };

function visit(path, storage, action, query = '?via=mailerlite&email=private#private') {
  const w = new JSDOM(read(path + 'index.html'), {
    url: origin + path + query, referrer: 'https://example.org/private/token',
    runScripts: 'outside-only'
  }).window;
  const d = w.document;
  Object.defineProperty(d, 'currentScript', { value: d.querySelector('script[data-id]') });
  w.ResizeObserver = class { observe() {} };
  Object.assign(w.localStorage, storage);
  w.eval(analytics);
  w.addEventListener('click', e => e.preventDefault());
  if (action) d.querySelector(action).click();
  const events = w.dataLayer || [];
  if (d.currentScript.dataset.confirmation) {
    assert.equal(d.querySelector('meta[name=robots]').content, 'noindex');
    assert(!read('/sitemap.xml').includes(origin + path));
    assert.equal(w.location.href, origin + path);
    assert(!JSON.stringify(events).includes('private'));
  }
  const result = {
    storage: { ...w.localStorage },
    signups: events.filter(e => e[1] === 'newsletter_signup').map(e => e[2])
  };
  w.close();
  return result;
}

const en = '/subscribed/', fr = '/fr/abonnement-confirme/';
for (const [path, target, other, lang] of [
  ['/best-bible-reading-plan/', en, fr, 'en-CA'],
  ['/fr/meilleur-plan-lecture-bible/', fr, en, 'fr-CA']
]) {
  const link = '[data-location=download_invitation]';
  const pending = visit(path, consent, link);
  assert.equal(pending.signups.length, 0);
  assert.equal(visit(target, consent).signups.length, 0);
  assert.equal(visit(target, pending.storage, null, '').signups.length, 0);
  assert.equal(visit(other, pending.storage).signups.length, 0);
  const confirmed = visit(target, pending.storage);
  assert.equal(confirmed.signups.length, 1);
  const event = confirmed.signups[0];
  assert.equal(event.method, 'mailerlite');
  assert.equal(event.target_language, lang);
  assert.equal(event.signup_source_page, path);
  assert.equal(event.link_location, 'download_invitation');
  assert.equal(visit(target, confirmed.storage).signups.length, 0);
  const alternate = visit(path, consent, '[data-location=alternate_language]');
  assert.equal(visit(other, alternate.storage).signups.length, 1);
  const declined = visit(path, pending.storage, '[data-choice=no]');
  assert.deepEqual(declined.storage, { 'mb-analytics-v1': 'no' });
  assert.equal(visit(target, declined.storage).signups.length, 0);
  const key = 'mb-signup-v1-' + lang;
  pending.storage[key] = JSON.stringify({ time: 1 });
  assert.equal(visit(target, pending.storage).signups.length, 0);
  console.log('PASS', lang);
}
