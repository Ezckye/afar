// The guided tour, the places that "Surprise me" can take you to, and all that is in Explore: every address leads somewhere, and the words are
// complete.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { NEXT, STOPS, SURPRISES } from '../site/js/about/tour.js';
import { BEGIN, GROUPS, THINGS, firstOf, fresh, inGroup, thingAt } from '../site/js/explore.js';
import { NAMES } from '../site/js/about/exo.js';
import { HOME, MISSIONS, SUBJECTS } from '../site/js/about/news.js';
import { ROCKETS } from '../site/js/about/rockets.js';
import { PORTS } from '../site/js/about/spaceports.js';
import { UP_CLOSE } from '../site/js/about/beside.js';
import { HOLES } from '../site/js/about/holes.js';
import { KINDS as THROUGH } from '../site/js/through.js';
import { readLife } from '../site/js/life.js';
import { readLights } from '../site/js/lights.js';
import { readBurst } from '../site/js/burst.js';
import { readUmbra } from '../site/js/umbra.js';
import { readBoost } from '../site/js/boost.js';
import { readEyes } from '../site/js/eyes.js';
import { readAboard } from '../site/js/aboard.js';
import { readPostcard } from '../site/js/postcard.js';
import { readOutward } from '../site/js/outward.js';
import { readSpotted } from '../site/js/spotted.js';
import { readFulls } from '../site/js/fulls.js';
import { readHeart } from '../site/js/heart.js';
import { readGrains } from '../site/js/grains.js';
import { readVisitor } from '../site/js/visitor.js';
import { readLoose } from '../site/js/loose.js';
import { readSunless } from '../site/js/sunless.js';
import { readRings } from '../site/js/rings.js';
import { PLACES as AMONG } from '../site/js/about/galaxies.js';
import { slugOf } from '../site/js/galaxies.js';
import { GREAT as QUAKES } from '../site/js/about/quakes.js';
import { GREAT as CYCLONES } from '../site/js/about/cyclones.js';
import { WHERE } from '../site/js/about/eclipses.js';
import { EARTH, LANDINGS } from '../site/js/about/landmarks.js';
import { SHOWERS, STORMS } from '../site/js/meteors.js';
import { TOPICS } from '../site/js/scene/signs.js';
import { BODIES } from '../site/js/astro.js';
import { readComets } from '../site/js/comets.js';
import { eclipseOn, eclipsesAfter } from '../site/js/eclipses.js';
import { openList } from '../site/js/exo.js';
import { fileOf } from '../site/js/model.js';
import { fold } from '../site/js/place.js';
import { STANDINS } from '../site/js/swap.js';
import { CALLED } from '../site/js/echo.js';
import { WORLDS } from '../site/js/jump.js';
import { PLACES, textOf } from '../site/js/carve.js';
import { SUNS } from '../site/js/suns.js';
import { ownPair } from '../site/js/collide.js';
import { OURS, PAIRS } from '../site/js/about/collide.js';
import { readSmall } from '../site/js/small.js';
import { lightAway } from '../site/js/words.js';

const file = path => new URL(`../site/${path}`, import.meta.url),
  text = path => readFileSync(file(path), 'utf8'),
  data = name => JSON.parse(text(`data/${name}.json`)),
  /** As it looks in an address. */
  plain = name => fold(name).replace(/['’ʻ`]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
  code = text('js/app/tour.js'),
  controls = text('js/app/controls.js'),
  share = text('js/app/share.js');

const constellations = data('constellations'),
  planets = openList(data('exoplanets'), Object.fromEntries(constellations.map(c => [c.id, c.of])), NAMES).byKey,
  comets = readComets(data('comets')),
  { great, hits, moons } = data('flybys'),
  passes = new Set([...great, ...hits, ...moons].map(p => plain(p.name || p.first))),
  small = readSmall(data('small')),
  names = data('names'),
  stars = new Set([...data('starnames').map(([, name]) => name), ...data('neighbors').map(([name]) => name)].map(plain)),
  photos = new Set(data('photos').photos.map(p => `${p.tel}/${p.id}`)),
  paths = data('cyclones').paths,
  waves = data('waves').events,
  cities = new Set(data('places').map(([name]) => name)),
  galaxies = new Set([...data('galaxy-names').names.flatMap(line => line.split('|')), ...data('quasars').map(([name]) => name)].map(slugOf)),
  satellites = new Set(data('satellites').id),
  craft = new Set(data('spacecraft').craft.map(c => c.key)),
  kinds = [...share.match(/KIND_PATHS = \{(.+)\}/)[1].matchAll(/'([\w-]+)'/g)].map(m => m[1]);

/** For each kind of page: whether the rest of an address leads to one of them. */
const THERE = {
  clip: (...of) => !of.length || leads(of.join('/')),
  years: a => !a,
  world: a => Object.hasOwn(BODIES, a),
  ground: (world, name) => [names[world], LANDINGS[world], world === 'earth' && EARTH].some(list => list && list.some(([n]) => n === name)) || (world === 'earth' && cities.has(name)),
  close: (a, part) => Object.hasOwn(UP_CLOSE, a) && (!part || Object.hasOwn(UP_CLOSE[a].parts, part)),
  cyclone: (a, day) => CYCLONES.some(c => c.key === a) && (!day || (paths[a][0][0] < Date.parse(day) && Date.parse(day) < paths[a].at(-1)[0])),
  quake: (a, how) => QUAKES.some(q => q.id === a) && ['waves', 'inside', undefined].includes(how),
  eclipse: a => a === 'next' || !!eclipseOn(a),
  out: a => a === 'may-2024',
  comets: (a, more) => comets.some(c => c.key === a) && ['sky', undefined].includes(more),
  asteroids: a => !a || kinds.includes(a),
  passing: a => passes.has(a),
  small: (a, how) => small.has(a) && ['here', undefined].includes(how) && existsSync(file(fileOf(a))),
  planets: (a, b, how) => planets.has(b ? `${a}/${b}` : a) && (!how || (how === 'crossing' && planets.get(`${a}/${b}`).crosses)),
  star: a => stars.has(a),
  hole: (a, how) => HOLES.some(h => h.key === a) && ['fall', undefined].includes(how),
  echo: a => !a || CALLED.includes(a),
  jump: a => !a || WORLDS.some(w => w.key === a),
  'my-photo': a => !a || a === 'painted',
  throw: a => !a || ['around', 'home', 'moon', 'sun', 'out'].includes(a),
  elsewhere: (a, how) => ['cluster', 'outside', 'center', 'void'].includes(a) && (!how || (how === 'day' && ['cluster', 'center'].includes(a))),
  aurora: (...rest) => !!readLights(rest.join('/')),
  supernova: (...rest) => !!readBurst(rest.join('/')),
  'straight-up': (...rest) => !!readUmbra(rest.join('/')),
  'never-stop': (...rest) => !!readBoost(rest.join('/')),
  'your-eyes': (...rest) => !!readEyes(rest.join('/')),
  'let-go': (...rest) => !!readLoose(rest.join('/')),
  apophis: (...rest) => !!readAboard(rest.join('/')),
  postcard: (...rest) => !!readPostcard(rest.join('/')),
  'out-from-you': (...rest) => !!readOutward(rest.join('/')),
  'seen-from-afar': (...rest) => !!readSpotted(rest.join('/')),
  'my-moons': (...rest) => !!readFulls(rest.join('/')),
  'moon-mirror': (...rest) => !rest.length,
  visitor: (...rest) => !!readVisitor(rest.join('/')),
  'one-grain': (...rest) => !!readGrains(rest.join('/')),
  'my-heart': (...rest) => !!readHeart(rest.join('/')),
  'sun-off': (...rest) => !!readSunless(rest.join('/')),
  'my-street': (kind, ...rest) => !kind || (['swap', 'rings', 'aurora', 'supernova', 'elsewhere', 'daylight'].includes(kind) && leads([kind, ...rest].join('/')) && !rest.some(part => ['outside', 'space', 'there'].includes(part))),
  rings: (...rest) => !!readRings(rest.join('/')),
  through: (a, how) => !a || (THROUGH.includes(a) && (!how || (a === 'sun' && how === 'midnight'))),
  'my-stars': (...rest) => !!readLife(rest.join('/')),
  waves: a => !a || a === 'birthday' || a === 'latest',
  wave: a => waves.some(([name]) => name === a),
  words: (a, code) => (!a || Object.hasOwn(PLACES, a)) && (!code || !!textOf(code)),
  swap: (a, how) => (a === 'all' && !how) || (Object.hasOwn(STANDINS, a) && ['rise', 'full', 'sun', 'outside', undefined].includes(how)),
  daylight: (a, ...how) => (a === 'all' && !how.length) || (Object.hasOwn(SUNS, a) && (how[0] === 'warm' ? how.slice(1) : how).every((h, i) => !i && ['rise', 'noon', 'whole', 'night'].includes(h))),
  collisions: a => !a,
  collision: (a, how) => (OURS.some(o => o.key === a) && ['sky', undefined].includes(how)) || (!how && (a === 'yours' || !!ownPair(a) || PAIRS.some(p => p.key === a))),
  stars: a => constellations.some(c => plain(c.name) === a),
  galaxies: (a, how) => !a || ['zoom', 'slice'].includes(a) || (a === 'photos' && ['play', undefined].includes(how)) || (!how && AMONG.some(p => p.key === a)),
  galaxy: a => galaxies.has(a),
  photo: (tel, id) => photos.has(`${tel}/${id}`),
  now: a => Object.hasOwn(TOPICS, a),
  shower: (a, year) => (year ? Object.hasOwn(STORMS, `${a}/${year}`) : Object.hasOwn(SHOWERS, a)),
  born: (a, ...rest) => (['way', 'night'].includes(a) || (Date.parse(a) < Date.now() && [undefined, 'way'].includes(rest.shift()))) && [undefined, 'galaxy', 'sun'].includes(rest.shift()) && !rest.length,
  craft: a => craft.has(a),
  satellite: a => satellites.has(+a),
  rocket: a => ROCKETS.some(r => r.key === a),
  spaceport: a => PORTS.some(p => p.key === a),
  sky: (ra, dec, name) => !ra || (+ra >= 0 && +ra < 360 && Math.abs(+dec) <= 90 && decodeURIComponent(name).length > 3),
  launch(a, how, ...rest) {
    if (how === 'watch' && rest[0] === 'home') rest.shift();
    return a === 'next' && ['ride', 'watch'].includes(how) && ['day', 'dusk', 'night', undefined].includes(rest[0]) && rest.length < 2; // all others are gone after a while
  },
};
const leads = address => {
  const [kind, ...rest] = address.split('/');
  return Object.hasOwn(THERE, kind) && THERE[kind](...rest);
};

test('every stop of the tour is a page that exists', () => {
  assert.equal(new Set(STOPS.map(s => s.key)).size, STOPS.length);
  for (const { key, to, stay } of STOPS.slice(0, -1)) {
    assert.match(key, /^[a-z]+$/);
    assert.ok(leads(to), `there is no ${to}`);
    assert.ok(stay >= 15 && stay <= 40, key);
  }
  const { to, stay } = STOPS.at(-1);
  assert.equal(to, '');
  assert.equal(stay, Infinity);
  const minutes = STOPS.slice(0, -1).reduce((sum, s) => sum + s.stay, 0) / 60;
  assert.ok(minutes > 4 && minutes < 8, `${minutes} minutes`);
});

test('so is every place that nobody asked for, and none comes twice', () => {
  assert.ok(SURPRISES.length > 100);
  assert.equal(new Set(SURPRISES.map(([to]) => to)).size, SURPRISES.length);
  for (const [to] of SURPRISES) assert.ok(leads(to), `there is no ${to}`);
});

/** The kinds of pages that an address can open. */
const opens = new Set([...share.slice(share.indexOf('const open = {')).matchAll(/^ {4}(?:async )?'?([\w-]+)'?(?:\(\) \{|: )/gm)].map(m => m[1]));

test('so is every page that a card names under "More of this"', async () => {
  let count = 0;
  for (const name of readdirSync(file('js/about'))) {
    const texts = await import(new URL(`../site/js/about/${name}`, import.meta.url));
    for (const { more } of Object.values(texts)) {
      if (!Array.isArray(more) || !more.every(m => Array.isArray(m) && m.length === 3)) continue;
      for (const [to, title, line] of more) {
        const [kind, ...rest] = to.split('/');
        assert.ok(opens.has(kind) && (!rest.length || leads(to)), `${name}: there is no ${to}`);
        assert.match(line, /^\p{Lu}.+[.?]$/u, `${name}: ${title}`);
        count++;
      }
    }
  }
  assert.ok(count > 8, `${count} links`);
});

test('so is everything in Explore, each with a picture and a line of its own', () => {
  const next = ['shower/next', 'eclipse/next'];
  assert.ok(opens.size > 25);
  for (const [i, { key, to, group, name, line, since }] of THINGS.entries()) {
    const [kind, ...rest] = to.split('/');
    assert.ok(!to || opens.has(kind), `nothing opens ${to}`);
    if (rest.length && !next.includes(to)) assert.ok(leads(to), `there is no ${to}`);
    assert.equal(thingAt(to)?.key, key, `${to} counts as something else`);
    assert.ok(GROUPS.some(g => g.key === group), key);
    assert.ok(name.length <= 26 && !/[.—'"]$/.test(name), name); // or it takes two rows
    assert.match(line, /^[\p{Lu}\d“].{18,62}\.$/u, line);
    assert.doesNotMatch(line, /[—'"]| {2}/, line);
    assert.ok(Date.parse(since + 'Z') > Date.parse('2026-12-23') && Date.parse(since + 'Z') < Date.now(), key);
    assert.equal(THINGS.findIndex(t => t.key === key || t.name === name || t.to === to), i, `${key} comes twice`);
    const picture = readFileSync(file(`art/explore/${key}.webp`));
    assert.deepEqual([picture.toString('latin1', 8, 15), picture.readUInt16LE(26) & 0x3fff, picture.readUInt16LE(28) & 0x3fff], ['WEBPVP8', 640, 400], key);
    assert.ok(picture.length < 6e4, `${key} takes ${picture.length} bytes`);
  }
  assert.equal(GROUPS.reduce((sum, g) => sum + inGroup(g.key).length, 0), THINGS.length);
  // Some have rows of four. All others fill rows of three.
  for (const g of GROUPS) {
    const many = inGroup(g.key).length;
    assert.ok([4, 8].includes(many) || (many && many % 3 === 0), `${g.key} has ${many}`);
  }
});

test('and every place that a story in the news can lead to', () => {
  const whole = ['', 'launches', 'planets', 'comets', 'comets/visitors', 'passing', 'stars', 'tonight', 'out', 'shower/next', 'eclipse/next', 'sky', 'asteroids', 'holes', 'galaxies'];
  for (const to of [HOME[0], ...SUBJECTS.map(s => s[1]), ...Object.values(MISSIONS)]) assert.ok(whole.includes(to) || leads(to), `there is no ${to}`);
  for (const to of Object.values(MISSIONS)) assert.ok(SUBJECTS.some(s => s[1] === to), to);
});

test('Explore knows which of its pages somebody is on', () => {
  const on = { '': 'satellites', out: 'system', 'out-from-you': 'outward', 'out-from-you/420m': 'outward', 'seen-from-afar': 'spotted', 'seen-from-afar/wasat': 'spotted', 'my-moons': 'fulls', 'my-moons/2016-11-14': 'fulls', 'my-moons/all': 'fullwall', 'my-moons/next': 'fulls', 'moon-mirror': 'mirror', 'my-heart': 'heart', 'my-heart/72': 'heart', 'my-heart/cat': 'heart', 'my-heart/hummingbird': 'heartfast', 'my-heart/whale': 'heart', 'one-grain': 'grains', visitor: 'visitor', 'visitor/mars': 'visitor', 'one-grain/quasar/hubble': 'grains', apophis: 'aboard', 'apophis/closest': 'aboard', 'apophis/3h-before': 'aboard', postcard: 'postcard', 'postcard/15h': 'postcard', 'postcard/live': 'postlive', 'postcard/long/pluto': 'postlong', 'passing/apophis': 'passing', 'comets/mcnaught/sky': 'cometsky', 'comets/hale-bopp': 'comets', 'satellite/20580': 'satellites', 'launch/next': 'launches', 'launch/next/ride': 'watch', 'launch/falcon-9-crew-13/ride/night': 'watch', 'launch/next/watch/dusk': 'watch', 'launch/falcon-9-crew-13/watch/home/dusk': 'watch', 'spaceport/kourou': 'launches', 'ground/earth/Tokyo': 'low', 'ground/titan/Huygens': 'ground', 'cyclone/1001269': 'now', 'cyclone/katrina-2005/days': 'storms', 'out/may-2024': 'may', 'craft/juno': 'system', 'close/25544/cupola': 'station', 'close/parker': 'voyager', 'star/vega': 'stars', 'stars/orion/ages': 'shapes', 'sky/84.0/-5.4/Orion': 'webb', 'photo/h/heic1501a': 'photos', holes: 'holes', 'hole/m87': 'holes', 'hole/ton-618/fall': 'fall', 'galaxies/virgo': 'galaxies', 'galaxy/whirlpool': 'galaxies', 'galaxies/slice': 'slice', 'galaxies/milky-way': 'milkyway', 'galaxies/photos': 'upclose', 'galaxies/photos/play': 'flight' };
  for (const [address, key] of Object.entries(on)) assert.equal(thingAt(address)?.key, key, address);
  assert.equal(thingAt('tour'), null);
});

test('what is new is what came last, one of each kind, until it has been opened or is three weeks old', () => {
  const day = 864e5,
    last = Math.max(...THINGS.map(t => Date.parse(t.since + 'Z')));
  const now = fresh(new Set(), last);
  assert.equal(now.length, 3);
  assert.equal(Date.parse(now[0].since + 'Z'), last);
  for (const i of [1, 2]) assert.ok(Date.parse(now[i - 1].since) - Date.parse(now[i].since) > 9e5, `${now[i].key} came together with the one before`);
  const then = fresh(new Set([now[0].key]), last);
  assert.ok(!then.includes(now[0]) && then.includes(now[1]));
  assert.equal(fresh(new Set(THINGS.map(t => t.key)), last).length, 0);
  assert.equal(fresh(new Set(), last + 22 * day).length, 0);
});

test('pages that have no sentence of their own get one', () => {
  for (const [to, line] of SURPRISES) if (/^(world|ground|photo|galaxy)\//.test(to)) assert.ok(line, to);
});

test('the words of the tour are complete, and fit on the picture', () => {
  const lines = [...STOPS.map(s => s.line), ...SURPRISES.flatMap(([, line]) => line ?? [])],
    texts = [...lines, ...STOPS.flatMap(s => s.text), ...NEXT.map(([, , line]) => line)];
  for (const line of lines) assert.ok(line.length <= 62, `${line.length} characters are too many: ${line}`);
  for (const t of texts) {
    assert.match(t, /^[\p{Lu}\d“{]/u, t);
    assert.match(t, /[.”]$/, t);
    assert.doesNotMatch(t, /[—'"]| {2}/, t);
  }
  for (const { key, title, far, text } of STOPS) {
    assert.ok(title.length < 34 && !/[.—'"]$/.test(title), key);
    assert.ok(far || key === 'home', key);
    assert.ok(text.join(' ').length > 90, key);
  }
});

test('everything the tour leaves to app/tour.js is there', () => {
  const table = name => code.slice(code.indexOf(`const ${name} = {`), code.indexOf('\n};', code.indexOf(`const ${name} = {`))),
    has = (name, word) => new RegExp(`^ {2}(?:'${word}'|${word})[:(]`, 'm').test(table(name));
  for (const { show } of STOPS) if (show) assert.ok(has('SHOWS', show), show);
  const words = JSON.stringify(STOPS).match(/\{\w+\}/g);
  assert.ok(words.length > 8);
  for (const word of words) assert.ok(has('WORDS', word.slice(1, -1)), word);
  for (const [what] of NEXT) assert.match(controls, new RegExp(`^ {2}${what.split(':')[0]}[:(,]`, 'm'), what);
});

test('there is always another total eclipse to go to, and for the next ones we say where', () => {
  let from = Date.parse('2026-12-24'),
    seen = [];
  while (seen.length < 3) {
    const [e] = eclipsesAfter(from, 1);
    if (e.kind === 'sun' && e.type === 'total') seen.push(e.key);
    from = e.peak + 864e5;
  }
  assert.deepEqual(seen, ['2027-08-02', '2028-07-22', '2030-11-25']);
  assert.ok(WHERE['2027-08-02'] && WHERE['2028-07-22']);
});

test('distances in light time', () => {
  assert.equal(lightAway(1.28), '1.3 light-seconds');
  assert.equal(lightAway(499), '8 light-minutes');
  assert.equal(lightAway(5600), '93 light-minutes');
  assert.equal(lightAway(4 * 3600 + 200), '4 light-hours');
  assert.equal(lightAway(86580), 'one light-day');
  assert.equal(lightAway(2 * 86400), '2.0 light-days');
});

test('Explore begins with good ones for newcomers, and with what is new for everybody else', () => {
  const now = Math.max(...THINGS.map(t => Date.parse(t.since + 'Z'))) + 36e5,
    keys = first => first.things.map(t => t.key);
  assert.equal(new Set(BEGIN).size, BEGIN.length);
  for (const key of BEGIN) assert.ok(THINGS.some(t => t.key === key), key);
  // Whoever comes for the first time has already seen the first page, and maybe one of the good ones.
  assert.deepEqual(keys(firstOf(new Set(['satellites']), now)), BEGIN.slice(0, 6));
  assert.deepEqual(keys(firstOf(new Set(['satellites', BEGIN[1]]), now)), [BEGIN[0], ...BEGIN.slice(2, 7)]);
  assert.equal(firstOf(new Set(['satellites', 'gone', 'gone-too', 'and-this', 'and-that']), now).name, 'Begin here', 'what is no longer there does not count');
  // Later it is what is new, and only one of those that came together.
  const seen = new Set(inGroup('overhead').map(t => t.key)),
    fresher = firstOf(seen, now);
  assert.equal(fresher.name, 'New');
  assert.equal(fresher.things.length, 6);
  for (const [i, t] of fresher.things.entries()) {
    assert.ok(!seen.has(t.key), t.key);
    if (i) assert.ok(Date.parse(fresher.things[i - 1].since) - Date.parse(t.since) > 9e5, `${t.key} came together with the one before`);
  }
  assert.equal(fresher.things[0], fresh(seen, now)[0]);
  assert.equal(firstOf(new Set(THINGS.map(t => t.key)), now), null);
  assert.equal(firstOf(seen, now + 60 * 864e5), null, 'after two months nothing is new');
  assert.equal(firstOf(new Set(['satellites']), now + 60 * 864e5).name, 'Begin here');
  // The first card has room for three, and also takes what is left
  assert.deepEqual(keys(firstOf(new Set(['satellites']), now, [3, 2, 1])), BEGIN.slice(0, 3));
  assert.deepEqual(keys(firstOf(new Set(THINGS.filter(t => t.key !== BEGIN[2]).map(t => t.key)), now, [3, 2, 1])), [BEGIN[2]]);
});
