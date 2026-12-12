(() => {
  const section = document.getElementById('discussion');
  const button = section.querySelector('button');
  const status = section.querySelector('[role="status"]');
  const thread = document.getElementById('thread');
  const ui = section.dataset;
  const hidden = new Set(ui.hidden.split(','));
  const language = document.documentElement.lang;
  const relative = new Intl.RelativeTimeFormat(language, { numeric: 'auto' });
  const date = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' });
  const post = new URL(section.querySelector('[data-post]').href);
  const match = post.pathname.match(/^\/profile\/([\w.:-]+)\/post\/([\w.-]+)\/?$/);
  if (post.origin !== 'https://bsky.app' || !match) return;

  async function request(method, params) {
    const url = new URL('https://public.api.bsky.app/xrpc/' + method);
    url.search = new URLSearchParams(params);
    const response = await fetch(url, {
      credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) throw new Error('Unavailable');
    return response.json();
  }

  function element(tag, text) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    return node;
  }

  function timestamp(value) {
    const time = new Date(value);
    const seconds = Math.floor((Date.now() - time) / 1000);
    if (!Number.isFinite(seconds)) return element('span');
    const [scale, unit] = [[86400, 'day'], [3600, 'hour'], [60, 'minute'], [1, 'second']]
      .find(([size]) => seconds >= size) || [1, 'second'];
    const node = element('time', relative.format(-Math.max(0, Math.floor(seconds / scale)), unit));
    node.dateTime = time.toISOString();
    node.title = date.format(time);
    return node;
  }

  // Only public, unlabelled text. Ignore quoted posts, embeds and unavailable branches.
  function replies(branch, list, depth = 0) {
    for (const item of branch.replies || []) {
      const p = item.post;
      const author = p?.author;
      if (!author || !p.record?.text || item.blocked || item.notFound ||
          p.labels?.length || author.labels?.length || p.record.labels?.values?.length ||
          hidden.has(p.uri) || hidden.has(author.did) || p.record.reply?.parent?.uri !== branch.post.uri) continue;
      const row = element('li');
      const header = element('div');
      header.className = 'reply-author';
      if (author.avatar?.startsWith('https://cdn.bsky.app/')) {
        const photo = element('img');
        photo.alt = '';
        photo.loading = 'lazy';
        photo.referrerPolicy = 'no-referrer';
        photo.src = author.avatar;
        header.append(photo);
      }
      header.append(element('strong', author.displayName || author.handle),
        element('span', '@' + author.handle), timestamp(p.indexedAt));
      const link = element('a', ui.reply + ' ↗');
      link.href = 'https://bsky.app/profile/' + encodeURIComponent(author.did) +
        '/post/' + encodeURIComponent(p.uri.split('/').pop());
      link.rel = 'noopener noreferrer';
      link.target = '_blank';
      row.append(header, element('p', p.record.text), link);
      if (p.likeCount > 0) {
        const likes = element('span', '  ♡ ' + p.likeCount);
        likes.title = ui.likes;
        row.append(likes);
      }
      if (depth < 3 && item.replies?.length) {
        const children = element('ol');
        replies(item, children, depth + 1);
        if (children.childElementCount) row.append(children);
      }
      list.append(row);
    }
  }

  button.hidden = false;
  button.addEventListener('click', async () => {
    button.disabled = true;
    status.textContent = button.dataset.loading;
    try {
      const [, actor, key] = match;
      const did = actor.startsWith('did:') ? actor :
        (await request('com.atproto.identity.resolveHandle', { handle: actor })).did;
      const uri = 'at://' + did + '/app.bsky.feed.post/' + key;
      const result = await request('app.bsky.feed.getPostThread', { uri, depth: 4, parentHeight: 0 });
      if (result.thread?.post?.uri !== uri || result.thread.post.labels?.length ||
          result.thread.post.author?.labels?.length) throw new Error('Unavailable');
      const fragment = document.createDocumentFragment();
      replies(result.thread, fragment);
      thread.replaceChildren(fragment);
      status.textContent = thread.childElementCount ? '' : ui.empty;
      button.hidden = true;
    } catch {
      status.textContent = ui.error;
    } finally {
      button.disabled = false;
    }
  });
})();
