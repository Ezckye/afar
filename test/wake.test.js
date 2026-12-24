// Where the Earth was on some day: how the Sun moves, how far that has taken us since, when the Earth is back, and how the flight back there goes.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AGAINST, LAP, SQUEEZED, backAgain, backOf, birthdaysOf, earthThen, farFrom, flightOf, galactic, lapOf, middleAt, moving, orbiting, pacesOf, sinceWhen, squeezeAt, stageOf, stepOf,
  sunThen, uprightOver,
} from '../site/js/wake.js';
import { FRAMES, SOURCES, WHY, DRAWN } from '../site/js/about/wake.js';
import { AU, DAY, ECLIPTIC_UP, EARTH_R, earth } from '../site/js/astro.js';
import { DEG, angle, cross, dot, fromSky, len, mul, sub, toSky, unit } from '../site/js/math.js';
import { Constellation } from '../site/js/vendor/astronomy.js';

const NOW = Date.parse('2026-12-25T04:00Z'),
  THEN = Date.parse('1999-03-14T04:00Z'),
  near = (a, b, by, what = '') => assert.ok(Math.abs(a - b) <= by, `${what} ${a} is not within ${by} of ${b}`),
  /** The constellation that a direction lies in. */
  stars = dir => {
    const { ra, dec } = toSky(dir);
    return Constellation(ra / 15, dec).name;
  };

test('the Sun flies as fast as measured, and that way', () => {
  near(len(AGAINST.glow), 369.82, 1e-6);
  assert.ok(angle(AGAINST.glow, fromSky(167.94, -6.94)) * DEG < 0.05, 'the warm side of the afterglow, by its place on the sky'); // Planck gives it both ways
  assert.equal(stars(AGAINST.glow), 'Crater');
  assert.equal(stars(backOf(AGAINST.glow, NOW)), 'Pisces');
  // Around the Galaxy it goes toward Cygnus, and a little inward and up.
  near(dot(AGAINST.galaxy, galactic(90, 0)), 248, 1e-6);
  near(len(AGAINST.galaxy), 248.3, 0.2);
  assert.equal(stars(AGAINST.galaxy), 'Cygnus');
  assert.equal(stars(backOf(AGAINST.galaxy, NOW)), 'Vela');
  assert.deepEqual(AGAINST.sun, [0, 0, 0]);
});

test('and the Earth with it, faster and slower as it swings around', () => {
  const [glow, galaxy, sun] = ['glow', 'galaxy', 'sun'].map(key => pacesOf(NOW, AGAINST[key]));
  near(glow.least, 341, 1, 'least');
  near(glow.most, 400, 1, 'most');
  near(glow.usual, 371, 1.5, 'usual');
  near(galaxy.least, 235, 1.5);
  near(galaxy.most, 264, 1.5);
  near(sun.least, 29.3, 0.05); // in July, when the Sun is farthest
  near(sun.most, 30.3, 0.05);
  // Its own width takes it half a minute.
  near((2 * EARTH_R) / glow.usual, 34.4, 0.3);
});

test('so a birthday is billions of kilometers away', () => {
  near(farFrom(THEN, NOW, AGAINST.glow) / 1e9, 324.3, 1);
  near(farFrom(THEN, NOW, AGAINST.galaxy) / 1e9, 218, 1);
  near(farFrom(NOW - 10 * LAP, NOW, AGAINST.glow) / AU, 780, 1, 'ten times around'); // the Earth itself is back where it was by then
  assert.ok(farFrom(THEN, NOW, AGAINST.sun) < 2.04 * AU, 'never farther than to the other side of the Sun');
  near(farFrom(NOW - 6e4, NOW, AGAINST.glow), 60 * len(moving(NOW, AGAINST.glow)), 30, 'a minute ago');
  // Drawn shorter, only the way of the Sun is, and not the path around it.
  const p = earthThen(THEN, NOW, AGAINST.glow, 8);
  near(len(sub(p, sunThen(THEN, NOW, AGAINST.glow, 8))), len(earth(THEN)), 1);
});

test('once a year the Earth is back at the same place next to the Sun', () => {
  const { times, last, next } = backAgain(THEN, NOW);
  assert.equal(times, 27);
  assert.ok(last <= NOW && next > NOW);
  near(next - last, LAP, 1);
  for (const at of [last, next]) assert.ok(len(sub(earth(at), earth(THEN))) < 1e5, 'closer than the Moon');
  assert.equal(new Date(next).toISOString().slice(0, 10), '2027-03-14');
  assert.deepEqual(backAgain(NOW - 5 * DAY, NOW).times, 0);
  assert.equal(sinceWhen(THEN, NOW, 'sun'), last);
  assert.equal(sinceWhen(THEN, NOW, 'glow'), THEN);
  assert.equal(sinceWhen(NOW - 5 * DAY, NOW, 'sun'), NOW - 5 * DAY);
});

test('one lap drawn again and again is the real path, for a whole life', () => {
  const lap = lapOf(NOW);
  assert.equal(lap.length, 145 * 4);
  let worst = 0;
  for (const laps of [0, 1, 27, 80])
    for (let i = 0; i <= 144; i += 7) {
      const at = NOW - (laps + i / 144) * LAP;
      worst = Math.max(worst, len(sub(mul([...lap.slice(i * 4, i * 4 + 3)], AU), earth(at))));
    }
  assert.ok(worst < 0.004 * AU, `${worst / AU} AU off`); // the Moon tugs at the Earth, and its path slowly turns
  near(lap[144 * 4 + 3], 1, 1e-6);
});

test('and even drawn shorter, it never runs back on itself', () => {
  for (const key of ['glow', 'galaxy']) {
    const way = AGAINST[key],
      ahead = unit(way);
    for (let d = 0; d < 366; d += 2) assert.ok(dot(add2(orbiting(NOW + d * DAY), way, SQUEEZED), ahead) > 0, `${key}, day ${d}`);
  }
});
const add2 = (v, way, squeeze) => v.map((x, i) => x + way[i] / squeeze);

test('close to the Earth all is true to scale, and from there we look at the Earth itself', () => {
  assert.equal(squeezeAt(6e4), 1);
  near(squeezeAt(9e8), SQUEEZED, 1e-9);
  let last = 1;
  for (let dist = 1e4; dist < 4e9; dist *= 1.2) {
    assert.ok(squeezeAt(dist) >= last);
    last = squeezeAt(dist);
  }
  const close = middleAt(THEN, NOW, AGAINST.glow, 6e4),
    far = middleAt(THEN, NOW, AGAINST.glow, 9e8);
  assert.ok(len(sub(close, earthThen(THEN, NOW, AGAINST.glow))) < 1e-3);
  assert.ok(len(sub(far, sunThen(THEN, NOW, AGAINST.glow, SQUEEZED))) < 1e-3);
  assert.equal(stepOf(len(moving(NOW, AGAINST.glow))), 1);
  assert.equal(stepOf(len(moving(NOW, AGAINST.sun))), 10);
  for (const key of Object.keys(AGAINST)) assert.ok(stepOf(pacesOf(NOW, AGAINST[key]).least) * 60 * pacesOf(NOW, AGAINST[key]).least > 2 * EARTH_R, `the rings of ${key} stand apart`);
});

test('the axes to look along stand square to each other', () => {
  for (const way of Object.values(AGAINST)) {
    const { x, y, z } = uprightOver(backOf(way, NOW));
    for (const v of [x, y, z]) near(len(v), 1, 1e-9);
    for (const [a, b] of [[x, y], [y, z], [z, x]]) near(dot(a, b), 0, 1e-9);
    assert.ok(len(sub(cross(x, y), z)) < 1e-9, 'right-handed');
    assert.ok(dot(z, ECLIPTIC_UP) > 0.4);
  }
  near(dot(backOf(AGAINST.sun, NOW), unit(orbiting(NOW))), -1, 1e-9);
});

test('birthdays come once a year, and for those of February 29 the day after February 28', () => {
  const list = birthdaysOf('1999-03-14', THEN, NOW);
  assert.equal(list.length, 27);
  assert.deepEqual(list[0], [1, Date.parse('2000-03-14T04:00Z')]);
  assert.deepEqual(list.at(-1), [27, Date.parse('2026-03-14T04:00Z')]);
  const leap = birthdaysOf('2000-02-29', Date.parse('2000-02-29T12:00Z'), Date.parse('2005-01-01T00:00Z')).map(([age, at]) => [age, new Date(at).toISOString().slice(0, 10)]);
  assert.deepEqual(leap, [[1, '2001-03-01'], [2, '2002-03-01'], [3, '2003-03-01'], [4, '2004-02-29']]);
  assert.deepEqual(birthdaysOf('2026-12-01', Date.parse('2026-12-01T12:00Z'), NOW), []);
});

test('the flight rises, goes through the years, and lands', () => {
  for (const laps of [0, 0.3, 27, 147]) {
    const flight = flightOf(laps);
    let last = stageOf(flight, 0),
      s = 0;
    assert.deepEqual(last, { up: 0, along: 0, down: 0, over: false });
    for (; !last.over; s += 1 / 30) {
      const now = stageOf(flight, s);
      for (const part of ['up', 'along', 'down']) assert.ok(now[part] >= last[part] && now[part] <= 1, `${part} at ${s}`);
      if (now.along > 0) assert.ok(now.up > 0.5, 'no year goes by before we are high up');
      if (now.down > 0) assert.ok(now.along > 0.97, 'and none after we have begun to come down, or hardly any');
      last = now;
      assert.ok(s < 40);
    }
    assert.deepEqual(last, { up: 1, along: 1, down: 1, over: true });
    assert.ok(s > 12 && s < 33, `${s} seconds for ${laps} laps`);
  }
});

test('and there is something to say about each way to measure', () => {
  assert.deepEqual(Object.keys(FRAMES), Object.keys(AGAINST));
  const names = Object.values(FRAMES).map(f => f.name);
  assert.ok(names.join('').length <= 34, 'or the three buttons would not fit side by side');
  for (const line of [WHY, DRAWN, ...Object.values(FRAMES).flatMap(f => [f.line, ...f.text])]) {
    assert.match(line, /^[\p{Lu}\d“].*[.”]$/u, line);
    assert.doesNotMatch(line, /[—'"]| {2}/, line);
  }
  for (const [url, name, note] of SOURCES) {
    assert.match(url, /^https:\/\//);
    assert.ok(name && note);
  }
});
