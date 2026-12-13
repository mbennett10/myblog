(() => {
  const section = document.getElementById('bluesky');
  const controls = section.querySelector('.sky-controls');
  const button = controls.querySelector('button');
  const status = section.querySelector('[role="status"]');
  const list = document.getElementById('sky-posts');
  const ui = section.dataset;
  const profile = section.querySelector('header a').href;
  const actor = new URL(profile).pathname.split('/').filter(Boolean).pop();
  const locale = document.documentElement.lang;
  const language = locale.split('-')[0];
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });

  // The public feed uses a DID even when the article links use a handle.
  const excluded = new Set(JSON.parse(ui.exclude).map(url =>
    new URL(url).pathname.split('/').filter(Boolean).pop()
  ));

  function eligible({ post, reason }) {
    return !reason && post?.author?.handle === actor &&
      !post.record.reply && !post.labels?.length && !post.author.labels?.length &&
      !post.record.labels?.values?.length &&
      post.record.langs?.some(tag => tag.toLowerCase().split('-')[0] === language) &&
      !excluded.has(post.uri.split('/').pop());
  }

  function add(parent, tag, text) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    parent.append(node);
    return node;
  }

  function image(parent, src, alt, avatar = false) {
    if (!src?.startsWith('https://cdn.bsky.app/')) return;
    const img = add(parent, 'img');
    img.alt = alt || '';
    img.referrerPolicy = 'no-referrer';
    img.loading = 'lazy';
    if (avatar) img.width = img.height = 40;
    else img.className = 'sky-photo';
    img.src = src;
  }

  function card(parent, post) {
    const article = add(parent, 'article');
    const byline = add(article, 'div');
    byline.className = 'sky-author';
    image(byline, post.author.avatar, '', true);
    const name = add(byline, 'div');
    add(name, 'strong', post.author.displayName || post.author.handle);
    add(name, 'small', '@' + post.author.handle);
    const created = post.record.createdAt;
    add(article, 'time', date.format(new Date(created))).dateTime = created;
    if (post.record.text) add(article, 'p', post.record.text);
    for (const photo of post.embed?.images || post.embed?.media?.images || []) {
      image(article, photo.thumb, photo.alt);
    }
    const links = add(article, 'div');
    links.className = 'sky-links';
    const counts = [post.likeCount, post.repostCount, post.replyCount];
    const stats = add(links, 'span', '♡ ' + counts[0] + '  ↻ ' + counts[1] + '  ↩ ' + counts[2]);
    stats.title = ui.counts;
    stats.setAttribute('role', 'img');
    stats.setAttribute('aria-label', ui.counts.split(', ').map((s, i) => s + ' ' + counts[i]).join(', '));
    const link = add(links, 'a', ui.view + ' ↗');
    link.href = profile + '/post/' + encodeURIComponent(post.uri.split('/').pop());
    link.rel = 'noreferrer';
  }

  controls.hidden = false;
  button.addEventListener('click', async () => {
    button.disabled = true;
    status.textContent = status.dataset.loading;
    try {
      const url = new URL('https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed');
      url.search = new URLSearchParams({ actor, filter: 'posts_no_replies', limit: 100 });
      const response = await fetch(url, {
        credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(10000)
      });
      if (!response.ok) throw new Error('Unavailable');
      const { feed } = await response.json();
      const cards = document.createDocumentFragment();
      for (const item of feed.filter(eligible).slice(0, 3)) card(cards, item.post);
      list.replaceChildren(cards);
      controls.hidden = true;
      status.textContent = list.childElementCount ? '' : ui.empty;
    } catch {
      status.textContent = ui.error;
      button.disabled = false;
    }
  });
})();
