// The copy that a browser keeps for the next visit (sw.js): never an old file where there is a new one, and something to see without a connection.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const HOME = 'https://afar.test/',
  code = readFileSync(new URL('../site/sw.js', import.meta.url), 'utf8'),
  sum = text => createHash('sha256').update(text).digest('hex').slice(0, 8);

/** A place to keep copies in, that works like a browser's. */
function makeStore() {
  const kept = new Map(),
    urlOf = q => (typeof q === 'string' ? q : q.url),
    bare = url => url.split('?')[0],
    find = (q, { ignoreSearch } = {}) => [...kept.keys()].filter(k => (ignoreSearch ? bare(k) === bare(urlOf(q)) : k === urlOf(q)));
  return {
    kept,
    match: async (q, how) => kept.get(find(q, how)[0])?.clone(),
    put: async (q, r) => void kept.set(urlOf(q), new Response(await r.arrayBuffer(), { headers: r.headers })),
    delete: async q => kept.delete(urlOf(q)),
    keys: async (q, how) => (q ? find(q, how) : [...kept.keys()]).map(url => ({ url })),
  };
}
/** A browser with our worker, and a server with these files. `ask(path)` is what the page would get, `asked` what the server saw. */
function visit(server, store = makeStore()) {
  const on = {},
    asked = [],
    net = { down: false, slow: 0 },
    self = { location: { href: `${HOME}sw.js` }, addEventListener: (kind, f) => (on[kind] = f), skipWaiting() {}, clients: { claim: async () => {} } };
  const fetch = async q => {
    const url = typeof q === 'string' ? q : q.url,
      path = url.slice(HOME.length);
    asked.push(path);
    if (net.slow) await new Promise(done => setTimeout(done, net.slow));
    if (net.down) throw new TypeError('no connection');
    return path in server ? new Response(server[path]) : new Response('', { status: 404 });
  };
  new Function('self', 'caches', 'fetch', 'PATIENT', code.replace('PATIENCE = 2500', 'PATIENCE = 40').replace('FRESH = 5 * 60e3', 'FRESH = 0'))(self, { open: async () => store }, fetch);
  const send = async (kind, event) => {
    const jobs = [];
    let answer = null;
    on[kind]({ ...event, waitUntil: job => jobs.push(job), respondWith: r => (answer = r) });
    const r = answer && (await Promise.resolve(answer).then(async r => (r.ok ? r.text() : r.status), () => 'nothing'));
    for (let i = 0; i < jobs.length; i++) await jobs[i];
    return r;
  };
  return {
    store,
    net,
    asked,
    ask: (path, init) => send('fetch', { request: new Request(path.startsWith('http') ? path : HOME + path, init) }),
    tell: data => send('message', { data }),
  };
}
const A = 'js-aaaaaaaaaa/main.js',
  B = 'js-bbbbbbbbbb/main.js',
  site = (name, files) => ({ '': `page ${name}`, ...files, 'files.json': JSON.stringify(Object.fromEntries(Object.entries(files).filter(([f]) => !f.startsWith('js-')).map(([f, text]) => [f, sum(text)]))) });

test('the second visit asks only for the page and the list, and gets everything else from the copy', async () => {
  const files = site('one', { [A]: 'code', 'art/earth.webp': 'the Earth', 'data/satellites.json': 'orbits' }),
    first = visit(files),
    all = ['', A, 'art/earth.webp', 'data/satellites.json'];
  await first.tell({ release: 'aaaaaaaaaa', files: all.map(f => HOME + f) }); // the first time we only hear of it afterwards
  const second = visit(files, first.store);
  for (const f of all) assert.equal(await second.ask(f), files[f], f);
  assert.deepEqual(new Set(second.asked), new Set(['', 'files.json']));
});

test('whatever is new comes from the site, and takes the place of what was there', async () => {
  const before = site('one', { [A]: 'old code', 'art/earth.webp': 'the Earth', 'data/satellites.json': 'orbits' }),
    after = site('two', { [B]: 'new code', 'art/earth.webp': 'the Earth', 'data/satellites.json': 'new orbits' }),
    first = visit(before);
  await first.tell({ release: 'aaaaaaaaaa', files: ['', A, 'art/earth.webp', 'data/satellites.json'].map(f => HOME + f) });
  const second = visit(after, first.store);
  for (const f of ['', B, 'art/earth.webp', 'data/satellites.json']) assert.equal(await second.ask(f), after[f], f);
  assert.ok(!second.asked.includes('art/earth.webp'), 'this one is still the same');
  await second.tell({ release: 'bbbbbbbbbb', files: [] });
  const kept = [...first.store.kept.keys()].map(k => k.slice(HOME.length)).sort();
  assert.deepEqual(kept, ['', 'files.json', B, `art/earth.webp?${sum('the Earth')}`, `data/satellites.json?${sum('new orbits')}`].sort());
});

test('without a connection, or on a very slow one, there is still the last visit', async () => {
  const files = site('one', { [A]: 'code', 'data/satellites.json': 'orbits' }),
    first = visit(files);
  await first.tell({ release: 'aaaaaaaaaa', files: ['', A, 'data/satellites.json'].map(f => HOME + f) });
  const off = visit({}, first.store);
  off.net.down = true;
  for (const f of ['', A, 'data/satellites.json']) assert.equal(await off.ask(f), files[f], f);
  assert.equal(await off.ask('art/never-seen.webp'), 'nothing');
  const slow = visit(site('two', {}), first.store);
  slow.net.slow = 200;
  assert.equal(await slow.ask(''), 'page one', 'nobody waits for the new page');
  const third = visit({}, first.store);
  third.net.down = true;
  assert.equal(await third.ask(''), 'page two', 'but the next visit gets it');
});

test('a server that is in trouble, or behind, does no harm', async () => {
  const files = site('one', { 'art/earth.webp': 'the Earth' }),
    first = visit(files);
  await first.tell({ release: 'aaaaaaaaaa', files: ['', 'art/earth.webp'].map(f => HOME + f) });
  assert.equal(await visit({}, first.store).ask(''), 'page one', 'the page can’t be found for a moment');
  // The list is new, but the server still hands out the picture from before. That one must not be taken for the new one later.
  const late = { ...site('two', { 'art/earth.webp': 'a better Earth' }), 'art/earth.webp': 'the Earth' };
  assert.equal(await visit(late, first.store).ask('art/earth.webp'), 'the Earth');
  assert.equal(await visit(site('two', { 'art/earth.webp': 'a better Earth' }), first.store).ask('art/earth.webp'), 'a better Earth');
});

test('what is not ours goes its own way', async () => {
  const v = visit(site('one', { 'models/station.bin': 'a model' }));
  for (const url of ['https://cdn.esahubble.org/a.jpg', 'THIRD-PARTY.txt', 'js/main.js']) assert.equal(await v.ask(url), null, url);
  assert.equal(await v.ask('models/station.bin', { headers: { range: 'bytes=100-' } }), null, 'the rest of a file that broke off');
  assert.equal(await v.ask('', { method: 'POST' }), null);
  assert.deepEqual(v.asked, []);
});

test('on a home screen, every icon is there, and every shortcut leads somewhere', () => {
  const site = new URL('../site/', import.meta.url),
    app = JSON.parse(readFileSync(new URL('manifest.webmanifest', site), 'utf8')),
    share = readFileSync(new URL('js/app/share.js', site), 'utf8');
  for (const { src, sizes } of app.icons) {
    assert.ok(existsSync(new URL(src, site)), src);
    const png = readFileSync(new URL(src, site));
    assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, sizes, src);
  }
  for (const { url } of app.shortcuts) assert.match(share, new RegExp(`^    ${url.replace('./#', '')}[(:]`, 'm'), url);
});
