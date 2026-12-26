// The page and its data hang together: no dead buttons, missing files or half-written lists.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SHOWERS, STORMS } from '../site/js/meteors.js';
import { BECAME, KINDS } from '../site/js/board.js';

const site = fileURLToPath(new URL('../site/', import.meta.url)),
  read = path => readFileSync(join(site, path), 'utf8'),
  data = name => JSON.parse(read(`data/${name}.json`)),
  files = (dir, end) =>
    readdirSync(join(site, dir), { recursive: true })
      .filter(f => f.endsWith(end) && !f.startsWith('vendor'))
      .map(f => join(dir, f));
const scripts = files('js', '.js'),
  page = read('index.html');

test('every button does something', () => {
  const controls = read('js/app/controls.js'),
    table = controls.slice(
      controls.indexOf('const DO = {'),
      controls.indexOf("document.addEventListener('click'"),
    ),
    known = new Set(
      [...table.matchAll(/^ {2}(?:async )?(\w+)[(:]/gm), ...table.matchAll(/^ {2}(\w+),$/gm)].map(m => m[1]),
    );
  const used = new Set();
  for (const text of [page, ...scripts.map(read)]) {
    for (const [, what] of text.matchAll(/data-do="([a-z]+)[":]/g)) used.add(what);
    for (const [, what] of text.matchAll(/\b(?:link|button)\((?:'[^']*'|`[^`]*`|[^,'`]+), ['`]([a-z]+)[:'`]/g))
      used.add(what);
  }
  assert.ok(used.size > 15 && known.size > 20);
  for (const what of used) assert.ok(known.has(what), `nothing handles "${what}"`);
});

test('every shower a button names is a real one', () => {
  const keys = [...Object.keys(SHOWERS), ...Object.keys(STORMS)];
  for (const key of keys) assert.ok(!key.includes(':'), `a button would cut "${key}" in two`);
  const named = scripts.flatMap(s => [...read(s).matchAll(/shower:([\w/:]+)['"`]/g)].map(m => m[1]));
  assert.ok(named.length);
  for (const key of named) assert.ok(keys.includes(key), `there is no shower "${key}"`);
});

test('every file the page asks for exists', () => {
  for (const [, path] of page.matchAll(/(?:src|href)="(?!https?:|#)([^"]+)"/g))
    assert.ok(existsSync(join(site, path)), path);
  for (const s of scripts)
    for (const [, path] of read(s).matchAll(/(?:from|import) '(\.[^']+)'/g))
      assert.ok(existsSync(join(site, dirname(s), path)), `${s} asks for ${path}`);
});

test('the page never asks for an id that is not there', () => {
  const all = page + scripts.filter(s => s.includes('app/cards/')).map(read).join('\n');
  for (const s of scripts)
    for (const [, id] of read(s).matchAll(/\$\('#([\w-]+)[ ']/g)) assert.ok(all.includes(`id="${id}"`), `${s} looks for #${id}`);
});

test('satellites: every column is the same length', () => {
  const d = data('satellites');
  assert.ok(d.count > 10000);
  for (const [key, column] of Object.entries(d))
    if (Array.isArray(column)) assert.equal(column.length, d.count, key);
  assert.ok(d.id.includes(25544), 'the Space Station is in there');
});

test('spacecraft: every track is inside its file', () => {
  const { craft } = data('spacecraft'),
    numbers = statSync(join(site, 'data/spacecraft.bin')).size / 4;
  assert.ok(craft.length > 30);
  for (const { key, track } of craft) if (track) assert.ok(track.offset + track.n * 6 <= numbers, key);
});

test('photos: each has a place in the sky or says it has none', () => {
  const { photos } = data('photos');
  assert.ok(photos.length > 1000);
  for (const p of photos) {
    assert.ok(p.id && p.title && (p.tel === 'w' || p.tel === 'h'));
    assert.ok(Date.parse(p.date + 'T12:00Z') > Date.parse('1990-04-24'), `${p.id} was taken on ${p.date}`);
    if (p.ra !== undefined)
      assert.ok(p.ra >= 0 && p.ra <= 360 && Math.abs(p.dec) <= 90 && p.sw > 0 && p.sh > 0, p.id);
  }
});

test('stars: brightest first, starting with Sirius', () => {
  const b = readFileSync(join(site, 'data/stars.bin')),
    star = i => ({
      ra: (b.readUInt16LE(i * 8) / 65535) * 360,
      dec: (b.readInt16LE(i * 8 + 2) / 32767) * 90,
      mag: b.readInt16LE(i * 8 + 4) / 1000,
    });
  assert.equal(b.length % 8, 0);
  assert.ok(Math.abs(star(0).ra - 101.29) < 0.02 && Math.abs(star(0).dec + 16.72) < 0.02);
  for (let i = 1; i < b.length / 8; i++) assert.ok(star(i).mag >= star(i - 1).mag);
});

test('nebulae and galaxies: nothing twice, and the famous ones in the right place', () => {
  const list = data('objects'),
    codes = list.map(o => o[1].replaceAll(' ', '')),
    at = code => list[codes.indexOf(code)].slice(3, 5);
  assert.equal(new Set(codes).size, codes.length);
  // From SIMBAD.
  for (const [code, ra, dec] of [
    ['M4', 245.897, -26.526],
    ['M31', 10.685, 41.269],
    ['M42', 83.82, -5.39],
    ['NGC4565', 189.087, 25.987],
  ]) {
    assert.ok(Math.hypot((at(code)[0] - ra) * Math.cos((dec * Math.PI) / 180), at(code)[1] - dec) < 0.12, code);
  }
});

test('names on the ground: widest first, and the famous ones in the right place', () => {
  const names = data('names'),
    letters = data('letters');
  assert.ok(Object.keys(names).length >= 20 && names.moon.length > 1800 && names.mars.length > 1800 && letters.length > 5000);
  for (const [world, list] of Object.entries(names))
    list.forEach(([name, code, lat, lon, km], i) => {
      assert.ok(name && /^[A-Z]{2}$/.test(code) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && km >= 0, `${name} (${world})`);
      assert.ok(!i || km <= list[i - 1][4], `${name} (${world})`);
    });
  for (const [name, lat, lon, km] of letters) assert.ok(/ \p{Lu}{1,2}( (Inner|Outer))?$/u.test(name) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && km > 0, name);
  // From the gazetteer of the International Astronomical Union.
  for (const [world, name, lat, lon, km] of [
    ['moon', 'Tycho', -43.3, -11.22, 85],
    ['mars', 'Olympus Mons', 18.65, -133.8, 610],
    ['mercury', 'Caloris Planitia', 31.65, 161.98, 1500],
    ['pluto', 'Sputnik Planitia', 19.51, 178.69, 1492],
    ['miranda', 'Alonso', -44, -7.4, 25],
    ['titania', 'Gertrude', -15.8, -72.9, 326],
    ['mimas', 'Herschel', -1.38, -111.76, 139],
  ]) {
    const [, , a, o, wide] = names[world].find(n => n[0] === name);
    assert.ok(Math.abs(a - lat) < 0.5 && Math.abs(o - lon) < 0.5 && Math.abs(wide / km - 1) < 0.05, `${name}: ${a}, ${o}, ${wide} km`);
  }
});

test('storms and the solar wind are in order', () => {
  const { storms } = data('storms'),
    wind = data('wind');
  assert.ok(storms.every((s, i) => !i || s.start >= storms[i - 1].start));
  assert.equal(wind.v.length, wind.d.length);
  assert.ok(wind.v.filter(Boolean).every(v => v > 100 && v < 4000));
});

test('launches: each has its rocket, its pad and its time', () => {
  const { at, launches, rockets, pads, places, companies, before = [] } = data('liftoffs'),
    within = (value, most) => Number.isFinite(value) && Math.abs(value) <= most;
  assert.ok(launches.length >= 20 && launches.some(l => l.at > Date.parse(at)) && launches.some(l => l.at < Date.parse(at)));
  assert.equal(new Set(launches.map(l => l.id)).size, launches.length);
  launches.forEach((l, i) => {
    assert.ok(l.id && l.slug && l.name && l.status && rockets[l.rocket]?.name && pads[l.pad] && (!l.by || companies[l.by]?.name), l.slug);
    assert.ok(Number.isFinite(l.at) && (!i || l.at >= launches[i - 1].at), l.slug);
  });
  for (const p of Object.values(pads)) assert.ok(p.name && within(p.lat, 90) && within(p.lon, 180) && places[p.at]?.name, p.name);
  for (const [name, number, when, rocket, pad] of before) assert.ok(name && number && Number.isFinite(when) && rockets[rocket] && pads[pad], name);
});

test('the board: every post has a kind, a title and a time', () => {
  const { at, posts } = data('board');
  assert.ok(Date.parse(at) > Date.UTC(2026, 11, 1));
  assert.equal(new Set(posts.map(p => p.n)).size, posts.length);
  for (const { n, kind, title, words, ms, became } of posts) {
    assert.ok(Object.hasOwn(KINDS, kind) && title && typeof words === 'string' && ms > Date.UTC(2026, 0, 1), `post ${n}`);
    assert.ok(!became || Object.hasOwn(BECAME, became), `post ${n}`);
  }
});

test('everything the page needs to start is asked for at once', () => {
  const needed = new Set();
  (function follow(path) {
    if (needed.has(path)) return;
    needed.add(path);
    for (const [, next] of read(path).matchAll(/(?:from|import)\s*'(\.[^']+)'/g)) follow(join(dirname(path), next));
  })('js/main.js');
  const listed = [...page.matchAll(/rel="modulepreload" href="([^"]+)"/g)].map(m => m[1]),
    run = [...page.matchAll(/<script type="module" src="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual([...listed, ...run].sort(), [...needed].sort());
});

test('whatever a script asks of another is there', () => {
  // One missing name, and the page would not start at all.
  const offered = path => {
    const code = read(path),
      names = [...code.matchAll(/^export (?:async )?(?:function\*?|const|let|class) ([\w$]+)/gm)].map(m => m[1]);
    for (const [, more] of code.matchAll(/^export const .*,\n((?: {2}\w+ = .*[,;].*\n)+)/gm)) names.push(...[...more.matchAll(/^ {2}(\w+) = /gm)].map(m => m[1]));
    for (const [, list] of code.matchAll(/^export \{([^}]+)\}/gm)) names.push(...list.split(',').map(n => n.trim().split(/\s+as\s+/).pop()));
    return new Set(names);
  };
  for (const path of scripts)
    for (const [, list, from] of read(path).matchAll(/^(?:import|export) \{([^}]+)\} from '(\.[^']+)'/gm)) {
      const there = join(dirname(path), from);
      if (there.includes('vendor')) continue;
      for (const name of list.split(',').map(n => n.trim().split(/\s+as\s+/)[0]).filter(Boolean)) assert.ok(offered(there).has(name), `${path} wants ${name} from ${there}`);
    }
});

test('every script can be read', async () => {
  // Outside a browser they stop at the first thing only a browser has. By then they have been read, with all that they import.
  for (const path of scripts)
    await import(join(site, path)).catch(e => assert.ok(!(e instanceof SyntaxError), `${path}: ${e.message}`));
  // Safari only knows (?<=…) and (?<!…) since version 16.4. Before, one of them is enough for it to refuse the whole file.
  for (const path of scripts) assert.doesNotMatch(read(path), /\(\?<[=!]/, path);
});

test('nobody takes the play button away from another page', () => {
  // All films share it. Whoever hides it on every page but their own has to come before the others, or those lose theirs.
  let many = 0;
  for (const path of scripts)
    for (const [, block, first] of read(path).matchAll(/^onChange\(\(\) => \{\n([\s\S]*?)\n\}(, true)?\);/gm)) {
      if (!block.includes("$('.play')")) continue;
      many++;
      assert.ok(first || /^ +if \([^\n]*![^\n]*\) return;/m.test(block), `${path} hides it everywhere`);
    }
  assert.ok(many > 25, `found only ${many} films`);
});

test('older iPhones are not left out', async () => {
  // Each of these came with iOS 16.4 or later, and there are ways to do without. New ones like them belong on this list.
  const LATE = /new OffscreenCanvas|AbortSignal\.any\b|\.groupBy\(|\.withResolvers\(|\.to(?:Sorted|Reversed|Spliced)\(/;
  for (const path of scripts) assert.doesNotMatch(read(path), LATE, path);
  for (const path of scripts) if (path !== 'js/gunzip.js') assert.doesNotMatch(read(path), /new DecompressionStream/, path);
  // And this one with iOS 16. Without it, nothing at all was fetched.
  for (const path of scripts) if (path !== 'js/arrivals.js') assert.doesNotMatch(read(path), /AbortSignal\.timeout/, path);
  const { within } = await import('../site/js/arrivals.js'),
    own = Object.getOwnPropertyDescriptor(AbortSignal, 'timeout');
  delete AbortSignal.timeout;
  try {
    const signal = within(20);
    assert.ok(!signal.aborted);
    await new Promise(done => signal.addEventListener('abort', done));
    assert.equal(signal.reason.name, 'TimeoutError');
  } finally {
    Object.defineProperty(AbortSignal, 'timeout', own);
  }
});

test('the opening knows how big its files are, so its progress is honest', async () => {
  const { SIZES, NEXT } = await import('../site/js/arrivals.js');
  for (const path of NEXT) assert.ok(!SIZES[path] && existsSync(join(site, path)), path);
  const first = Object.values(SIZES).reduce((sum, [sent]) => sum + sent, 0);
  assert.ok(first < 1050, `the page waits for ${first} KB before it opens`); // on a slow connection, 500 KB are a second
  for (const [path, [, unpacked]] of Object.entries(SIZES)) {
    const real = statSync(join(site, path)).size / 1024;
    assert.ok(Math.abs(real - unpacked) < unpacked * 0.4 + 12, `${path} is ${Math.round(real)} KB, not ${unpacked}`);
  }
});

test('what is written about it on GitHub leads somewhere, and the front page stays short', async () => {
  const { THINGS } = await import('../site/js/explore.js'),
    root = fileURLToPath(new URL('../', import.meta.url)),
    pages = ['README.md', ...readdirSync(join(root, 'docs')).filter(f => f.endsWith('.md')).map(f => join('docs', f))],
    text = Object.fromEntries(pages.map(p => [p, readFileSync(join(root, p), 'utf8')]));
  for (const page of pages)
    for (const [, link] of text[page].matchAll(/(?:\]\(|(?:src|href)=")(?!https?:|#)([^)"\s]+)/g))
      assert.ok(existsSync(join(root, dirname(page), link.split('#')[0])), `${page} leads to ${link}`);
  for (const [, to] of text['README.md'].matchAll(/afar\.ezcky\.dev\/#([^)"\s]+)/g))
    assert.ok(['explore', 'news', 'tour', 'feedback'].includes(to) || THINGS.some(t => t.at.test(decodeURIComponent(to))), `there is no page ${to}`);
  // It once had 130,000 characters, and nobody reads that. What is long belongs in docs
  assert.ok(text['README.md'].length < 14e3, `${text['README.md'].length} characters`);
});
