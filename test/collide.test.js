// Galaxies that collide: how they pull, the ways that they take, what becomes of their stars, and what is said about it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHOICES, HALF, KINDS, STEPS, across, farPull, lieOf, meeting, moveOn, ownPair, pullAt, pullTable, starsOf, wayOf, wayOfStar } from '../site/js/collide.js';
import { ALL, COMING, HOW, HOW_OURS, OURS, PAIRS, SEEN, SOURCES, SOURCES_OURS, SWITCHES, TIMED, YOURS } from '../site/js/about/collide.js';
import { skyAxes } from '../site/js/scene/collide.js';
import { inPhoto } from '../site/js/gl/tiles.js';
import { DEG, add, cross, dot, fromSky, len, mul, sub, unit } from '../site/js/math.js';

const near = (a, b, by, what = '') => assert.ok(Math.abs(a - b) <= by, `${what} ${a} is not within ${by} of ${b}`),
  file = path => readFileSync(new URL(`../site/${path}`, import.meta.url)),
  found = Object.fromEntries([...PAIRS, ...OURS].map(p => [p.key, { p, it: meeting(p) }])),
  /** In millions of years from today, and in kiloparsecs. */
  ageOf = ({ it }, t) => (t * it.years) / 1e6,
  apartAt = ({ it }, t) => it.apart(t) * it.kpc,
  own = Object.keys(CHOICES.size).flatMap(size => Object.keys(CHOICES.close).flatMap(close => Object.keys(CHOICES.spin).map(spin => `${size}-${close}-${spin}`)));

test('two that pull like points go around each other as Kepler found', () => {
  // Both weigh 1, so together 2. On this path the ends are 1 and 3 apart, and one round takes 2π √(2³ / 2).
  const pull = r => 1 / (r * r),
    round = 2 * Math.PI * Math.sqrt(8 / 2),
    fast = Math.sqrt(2 * (2 / 3 - 1 / 2)),
    way = wayOf({ at: [3, 0, 0], by: [0, fast, 0], mass: [1, 1], pull }, -round, round, 0.002),
    apart = t => len(sub(...way.at(t).map(g => g.at)));
  near(way.closest.r, 1, 1e-3, 'closest');
  near(Math.abs(way.closest.t), round / 2, 5e-3, 'after half a round');
  near(apart(round), 3, 1e-3, 'back after one round');
  near(apart(round / 2), 1, 1e-3, 'and on the other side of it');
  // The point between them that both circle around stays where it is.
  for (const t of [-4, 0, 5]) assert.ok(len(add(...way.at(t).map(g => g.at))) < 1e-9);
});

test('the pull of a galaxy ends up as that of a point, and the table for the graphics card says the same', () => {
  const table = pullTable(2);
  assert.equal(table.length, STEPS + 1);
  near(pullAt(table, 30) * 900, 2, 0.01, 'far away, where all of it is within');
  near(pullAt(pullTable(1, farPull), 60) * 3600, 1, 0.02, 'and that of ours');
  assert.ok(HALF > 0 && pullAt(table, 0.001) < pullAt(table, 0.1), 'in the very middle, everything pulls outward as much as inward');
  // How fast the stars go around our own Galaxy was measured by Eilers and others, 2019, https://arxiv.org/abs/1810.09466. A mass of 1 is 100 billion Suns, and ours has 10 of them.
  for (const kpc of [6, 8.1, 12, 16, 20]) near(169.4 * Math.sqrt((kpc / 15) * pullAt(pullTable(10, farPull), kpc / 15)), 229 - 1.7 * (kpc - 8.1), 11, `${kpc} kpc from the middle`);
});

test('a star goes in circles as long as nothing comes by, and finds its way back', () => {
  const alone = { ...found.rose.p, mass: [1, 1e-6], at: [9, 0, 0], by: [0, 0, 0], begin: -6 },
    it = meeting(alone),
    way = wayOfStar(it, 0.5, 1);
  for (let i = 0; i < way.length / 3; i += 50) near(len(sub([...way.subarray(3 * i, 3 * i + 3)], it.way.at(it.way.from + i * it.step)[0].at)), 0.5, i * it.step < 6 ? 0.012 : 0.14, `after ${i} steps`);
  const { galaxies, way: both } = found.mice.it,
    { place, speed } = starsOf(galaxies, both.at(both.from), 400),
    start = place.slice();
  moveOn(place, speed, galaxies, both, 0, 500);
  assert.ok(place.some((v, i) => Math.abs(v - start[i]) > 0.5), 'they have moved');
  moveOn(place, speed, galaxies, both, 500, -500);
  // A few pass so close to a middle that they can't be followed back.
  const lost = Array.from({ length: 400 }, (_, i) => Math.hypot(...[0, 1, 2].map(k => place[4 * i + k] - start[4 * i + k]))).filter(d => d > 0.02).length;
  assert.ok(lost < 12, `${lost} of 400 stars are not back where they were`);
});

test('the stars are the same for everybody, half of them for each galaxy', () => {
  const { galaxies, way } = found.rose.it,
    [a, b] = [0, 1].map(() => starsOf(galaxies, way.at(way.from), 5000));
  assert.deepEqual(a.place, b.place);
  assert.deepEqual(Object.keys(a.parts), Object.keys(KINDS));
  near(Object.values(KINDS).reduce((sum, k) => sum + k.share, 0), 1, 1e-9, 'all kinds together');
  let second = 0;
  for (let i = 0; i < a.n; i++) {
    const [out, sort, by, light] = a.look.subarray(4 * i, 4 * i + 4);
    assert.ok(out > 0 && out <= 1.6 && by >= 0 && by < 1 && light >= 0 && a.place.subarray(4 * i, 4 * i + 4).every(Number.isFinite), `star ${i}`);
    if (sort >= 8) second++;
  }
  near(second / a.n, 0.5, 0.001);
  // However a disk lies, its three directions stand square to each other.
  for (const { x, y, up } of [lieOf(35, 120), across(unit([0.3, -0.5, 0.2])), across([0, 0, 1])]) {
    for (const [p, q, is] of [[x, x, 1], [y, y, 1], [up, up, 1], [x, y, 0], [x, up, 0], [y, up, 0]]) near(dot(p, q), is, 1e-9);
    assert.ok(len(sub(cross(x, y), up)) < 1e-9);
  }
});

test('the ways of the real pairs fit what their pages say', () => {
  assert.equal(PAIRS.length, 10);
  for (const p of PAIRS) {
    const { it } = found[p.key];
    assert.ok(it.way.closest.t < 0, `${p.key} have come past each other already`);
    assert.ok(it.merged > 0, `${p.key} will be one some day`);
    assert.ok(it.way.from <= it.way.closest.t - 0.4, `${p.key}: the film begins before that`);
    assert.ok(apartAt(found[p.key], it.way.from) > 1.5 * apartAt(found[p.key], it.way.closest.t), `${p.key}: and they are farther apart then`);
    assert.ok(it.kms > 120 && it.kms < 520 && it.first === 0, `${p.key}: ${it.kms} km/s`);
  }
  const when = key => ageOf(found[key], found[key].it.way.closest.t);
  // The Webb team says 25 to 75 million years for the Penguin, and Privon and others 175 for the Mice and 260 for the Antennae.
  assert.ok(when('penguin') < -25 && when('penguin') > -35, `the Penguin says 30 million years: ${when('penguin')}`);
  near(when('mice'), -175, 0.5);
  near(when('antennae'), -260, 0.5);
  near(found.rose.p.mass[0] / found.rose.p.mass[1], 3.5, 0.05, 'the Rose says three and a half');
  assert.ok(when('arp-272') > -10, 'Arp 272 are as close as they get');
  assert.ok(apartAt(found['ngc-6786'], 0) > 2 * apartAt(found['ngc-6786'], found['ngc-6786'].it.way.closest.t), 'NGC 6786 and its neighbor have met before');
});

test('they stand where the photos show them', () => {
  const photos = new Map(JSON.parse(file('data/photos.json')).photos.map(p => [p.id, p]));
  for (const p of PAIRS) {
    const photo = photos.get(p.photo),
      { x, y, z } = skyAxes(p),
      dir = fromSky(p.ra, p.dec),
      // A photo has west at the right, and so do the sums. Seconds of arc from the first one:
      second = unit(add(dir, mul(add(mul(x, p.at[0]), mul(y, p.at[1])), p.scale / 3600 / DEG)));
    assert.ok(photo && photo.tel === 'h', `${p.key}: ${p.photo} is there`);
    for (const [who, to] of [['the first', dir], ['the second', second]]) {
      const [u, v] = inPhoto(photo, to) ?? [];
      assert.ok(u > 0.02 && u < 0.98 && v > 0.02 && v < 0.98, `${p.key}: ${who} is at ${u}, ${v}`);
    }
    near(dot(z, dir), -1, 1e-6, `${p.key}: toward us is toward us`);
    assert.ok(p.frame.length === 4 && p.frame[2] > 0.2 && p.frame[3] > 0.2, p.key);
  }
});

test('our own Galaxy and Andromeda take the ways that others have worked out', () => {
  const [soon, later, never] = OURS.map(p => found[p.key]),
    when = c => ageOf(c, c.it.way.closest.t) / 1000,
    near3 = c => c.it.way.closest.r * c.it.kpc;
  for (const c of [soon, later, never]) {
    near(apartAt(c, 0) * 3.2616e-3, 2.52, 0.03, 'million light-years today');
    // It comes toward us by 110 km/s, and to the side as fast as its page says.
    const to = unit(c.p.at),
      come = dot(c.p.by, to) * 169.4,
      side = len(sub(c.p.by, mul(to, dot(c.p.by, to)))) * 169.4;
    near(come, -110, 3);
    near(side, +c.p.text.match(/by (?:only )?(\d+) kilometers/)[1], 1, c.p.key);
  }
  // Van der Marel and others found 3.87 billion years and 31 kpc for the first meeting, and 5.86 for when they are one.
  near(when(soon), 4, 0.25, 'the first meeting');
  near(near3(soon), 31, 2);
  near(ageOf(soon, soon.it.merged) / 1000, 6.2, 0.4, 'when they are one');
  near(near3(later) / 30.7, 3.5, 0.2, 'more than three times the width of our Galaxy');
  assert.ok(ageOf(later, later.it.merged) > ageOf(soon, soon.it.merged) + 1500 && ageOf(later, later.it.merged) < 1e4);
  assert.ok(never.it.merged === null && near3(never) > 200, 'and the last two never are');
  assert.ok(apartAt(never, never.it.until) > near3(never) * 1.2, 'but go away from each other');
  assert.ok(soon.it.first > 100, 'as long as they are far apart, nobody has to follow each star');
});

test('whatever a visitor chooses, two come from far away and end up as one', () => {
  assert.equal(own.length, 27);
  for (const words of own) {
    const p = ownPair(words),
      it = meeting(p);
    near(it.way.closest.t, 0, 1e-9, words);
    near(it.way.closest.r, CHOICES.close[words.split('-')[1]], 1e-6, words);
    assert.ok(it.apart(p.begin) > 2.4 * (p.wide[0] + p.wide[1]), `${words}: ${it.apart(p.begin)}`);
    assert.ok(it.merged > 3 && it.merged < 9, `${words}: ${it.merged}`);
  }
  for (const words of ['', 'equal', 'equal-near', 'equal-near-up', 'toString-near-along', 'equal-near-along-sky']) assert.equal(ownPair(words), null, words);
});

test('which way they turn makes the difference, as Toomre and Toomre found', () => {
  // How many of the stars of the disks are far outside of them a while after the two have come past each other.
  const torn = spin => {
      const it = meeting(ownPair(`equal-near-${spin}`)),
        { galaxies, way } = it,
        { place, speed, look } = starsOf(galaxies, way.at(way.from), 900),
        steps = Math.round((1.4 - way.from) / way.step);
      moveOn(place, speed, galaxies, way, 0, steps);
      const both = way.at(1.4);
      let [out, all] = [0, 0];
      for (let i = 0; i < 900; i++) {
        if ((look[4 * i + 1] & 7) === 2) continue;
        all++;
        if (Math.min(...both.map(g => len(sub(g.at, [...place.subarray(4 * i, 4 * i + 3)])))) > 1.2 * 0.75) out++;
      }
      return out / all;
    },
    [along, against] = [torn('along'), torn('against')];
  assert.ok(along > 0.2 && along > 2 * against, `${along} with it, ${against} against it`);
});

test('what is said about them is complete', () => {
  const css = String(file('style.css')),
    card = String(file('js/app/cards/collide.js')),
    picked = card.match(/const PICKED = \[(.+)\];/)[1].match(/'[^']+'/g).map(s => s.slice(1, -1)),
    said = [...PAIRS.flatMap(p => [p.line, ...p.text]), ...OURS.flatMap(p => [p.line, p.text]), YOURS.line, ...YOURS.text, ...ALL, ...COMING, ...SEEN, ...HOW, ...HOW_OURS, TIMED];
  for (const t of said) {
    assert.match(t, /^[\p{Lu}\d“].*[.”?]$/su, t);
    assert.doesNotMatch(t, /[—'"]| {2}/, t);
  }
  for (const p of [...PAIRS, ...OURS]) assert.ok(p.line.length <= 62, p.line);
  for (const p of PAIRS) assert.ok(p.name && p.who && p.where && p.short.length <= 11 && p.text.length >= 2, p.key);
  for (const [url, what, who] of [...SOURCES, ...SOURCES_OURS, ...PAIRS.map(p => p.from)]) assert.ok(/^https:\/\//.test(url) && what && who, url);
  // A button for each of them, with a small picture of its own in one strip.
  assert.deepEqual([...picked].sort(), [...PAIRS.map(p => p.key), 'andromeda', 'andromeda/sky', 'yours'].sort());
  const [, wide, high] = css.match(/\.picks i \{[^}]*width: (\d+)px; height: (\d+)px/),
    strip = file('art/collide.webp'),
    at = strip.indexOf('VP8 ') + 8;
  assert.deepEqual([strip.readUInt16LE(at + 6) & 0x3fff, strip.readUInt16LE(at + 8) & 0x3fff], [2 * wide * picked.length, 2 * high]);
  // The switches name every choice there is.
  assert.deepEqual(SWITCHES.map(([, names]) => Object.keys(names)), Object.values(CHOICES).map(o => Object.keys(o)));
});
