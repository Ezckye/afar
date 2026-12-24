// The guided tour and the places that "Surprise me" can take you to: every address leads somewhere, and the words are complete.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { NEXT, STOPS, SURPRISES } from '../site/js/about/tour.js';
import { NAMES } from '../site/js/about/exo.js';
import { UP_CLOSE } from '../site/js/about/beside.js';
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
import { readSmall } from '../site/js/small.js';
import { lightAway } from '../site/js/words.js';

const file = path => new URL(`../site/${path}`, import.meta.url),
  text = path => readFileSync(file(path), 'utf8'),
  data = name => JSON.parse(text(`data/${name}.json`)),
  /** As it looks in an address. */
  plain = name => fold(name).replace(/['’ʻ`]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
  code = text('js/app/tour.js'),
  controls = text('js/app/controls.js');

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
  kinds = [...text('js/app/share.js').match(/KIND_PATHS = \{(.+)\}/)[1].matchAll(/'([\w-]+)'/g)].map(m => m[1]);

/** For each kind of page: whether the rest of an address leads to one of them. */
const THERE = {
  years: a => !a,
  world: a => Object.hasOwn(BODIES, a),
  ground: (world, name) => [names[world], LANDINGS[world], world === 'earth' && EARTH].some(list => list && list.some(([n]) => n === name)),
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
  stars: a => constellations.some(c => plain(c.name) === a),
  photo: (tel, id) => photos.has(`${tel}/${id}`),
  now: a => Object.hasOwn(TOPICS, a),
  shower: (a, year) => (year ? Object.hasOwn(STORMS, `${a}/${year}`) : Object.hasOwn(SHOWERS, a)),
  born: a => Date.parse(a) < Date.now(),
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

test('pages that have no sentence of their own get one', () => {
  for (const [to, line] of SURPRISES) if (/^(world|ground|photo)\//.test(to)) assert.ok(line, to);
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
