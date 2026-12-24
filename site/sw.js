// Keeps a copy of what a visit has loaded, so that the next one opens at once, and most of it even without a connection. A browser that can't do
// this loads everything as it always did. This file has no release in its name, since the browser looks for a newer one by itself.

const STORE = 'afar',
  LIST = 'files.json', // the name of every file, with a short sum of what is in it. Made with each release, see tools/stamp.mjs
  PATIENCE = 2500, // how long to wait for something new when we have a copy, in milliseconds
  FRESH = 5 * 60e3; // how long the list will do before we ask for it again
const home = new URL('./', self.location.href).href;

/** What kind of file an address leads to, and its path. Anything that is not ours, or can't be told apart from an older one, is none of our business. */
function kindOf(url) {
  if (!url.startsWith(home)) return [];
  const path = url.slice(home.length).replace(/[?#].*/, '');
  if (path === '' || path === 'index.html') return ['page', ''];
  if (/^(js|style)-[0-9a-f]{10}\b/.test(path)) return ['code', path];
  return /^(art|data|fonts|models)\//.test(path) ? ['file', path] : [];
}

/** The page, or the list: what the network has, or our copy if that takes too long. `later` keeps us awake until something is done. */
async function newest(path, request, later) {
  const store = await caches.open(STORE),
    copy = await store.match(home + path);
  let kept;
  const fresh = fetch(request).then(r => {
    if (r.ok) kept = store.put(home + path, r.clone());
    return r;
  });
  later(fresh.then(() => kept));
  if (!copy) return fresh;
  const r = await Promise.race([fresh, new Promise(done => setTimeout(done, PATIENCE))]).catch(() => null);
  return r?.ok ? r : copy;
}
let list,
  asked = 0;
/** The sum of every file, as of now. One question for all of them, where a browser would ask about each. */
function sums(later) {
  if (Date.now() - asked > FRESH) {
    asked = Date.now();
    list = newest(LIST, new Request(home + LIST, { cache: 'no-cache' }), later)
      .then(r => (r.ok ? r.json() : {}))
      .catch(() => ({}));
  }
  return list;
}
/** Keep a copy under the sum of what really came: for some minutes after a release, a server may still hand out the file from before. */
async function keep(path, r) {
  const store = await caches.open(STORE),
    body = await r.arrayBuffer(),
    sum = [...new Uint8Array(await crypto.subtle.digest('SHA-256', body), 0, 4)].map(b => b.toString(16).padStart(2, '0')).join(''),
    own = `${home}${path}?${sum}`;
  await store.put(own, new Response(body, { headers: { 'content-type': r.headers.get('content-type') ?? '' } }));
  for (const { url } of await store.keys(home + path, { ignoreSearch: true })) if (url !== own) await store.delete(url);
}

const ANSWER = {
  page: newest,
  /** A piece of the program. The release is in its name, so it never changes. */
  async code(path, request, later) {
    const store = await caches.open(STORE),
      copy = await store.match(home + path);
    if (copy) return copy;
    const r = await fetch(request);
    if (r.status === 200) later(store.put(home + path, r.clone()));
    return r;
  },
  /** A picture, a model or a list of data: our copy, if it still is what the site has. */
  async file(path, request, later) {
    const store = await caches.open(STORE),
      sum = (await sums(later))[path],
      copy = sum && (await store.match(`${home}${path}?${sum}`));
    if (copy) return copy;
    try {
      const r = await fetch(request);
      if (r.status === 200 && sum) later(keep(path, r.clone()));
      return r;
    } catch (e) {
      const old = await store.match(home + path, { ignoreSearch: true });
      if (old) return old; // without a connection, one from before is better than none
      throw e;
    }
  },
};
/** Keep us awake for something, whether it works out or not. */
const holding = event => job => event.waitUntil(Promise.resolve(job).catch(() => {}));

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const { request } = e;
  if (request.method !== 'GET' || request.headers.has('range')) return;
  const [kind, path] = kindOf(request.url);
  if (kind) e.respondWith(ANSWER[kind](path, request, holding(e)));
});

/** The page tells us what it had loaded before we were there to see it, and which release it is. What only older ones needed can go. */
async function catchUp({ release, files }) {
  const store = await caches.open(STORE),
    now = await sums(() => {});
  for (const { url } of await store.keys()) {
    const [kind, path] = kindOf(url),
      of = path?.match(/^(?:js|style)-([0-9a-f]{10})/)?.[1];
    if (kind === 'code' ? of !== release : kind === 'file' && Object.keys(now).length && !now[path]) await store.delete(url);
  }
  for (const url of files) {
    const [kind, path] = kindOf(url),
      jobs = [];
    if (!kind) continue;
    const r = await ANSWER[kind](path, new Request(url, { cache: 'force-cache' }), job => jobs.push(job)).catch(() => null);
    await Promise.allSettled(jobs);
    r?.body?.cancel().catch(() => {}); // the copy is all that we wanted
  }
}
self.addEventListener('message', e => e.waitUntil(catchUp(e.data)));
