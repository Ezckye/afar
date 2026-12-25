import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AU, EARTH_R, MOON_R, SUN_R, bodyTurn, earth, ground, moon } from '../site/js/astro.js';
import { TAU, add, angle, apply, cross, dot, len, sub, unit } from '../site/js/math.js';
import { CIRCLE, DAY, HALF_WAY, HOUR, MOST, aim, apart, bestAngle, flight, fromEarth, fromSun, heightAt, moonAt, shareFor, speedFor, spotUnder, stepAt } from '../site/js/toss.js';
import { nearest } from '../site/js/place.js';
import * as TEXTS from '../site/js/about/toss.js';

const NOW = Date.parse('2026-12-25T05:00Z'),
  CITIES = [
    { name: 'Shanghai', lat: 31.22, lon: 121.46 },
    { name: 'Quito', lat: -0.22, lon: -78.5 },
    { name: 'Buenos Aires', lat: -34.6, lon: -58.38 },
    { name: 'Longyearbyen', lat: 78.22, lon: 15.65 },
    { name: 'Wellington', lat: -41.29, lon: 174.78 },
  ],
  [SHANGHAI, QUITO] = CITIES,
  near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what ?? ''} ${a} is not ${b} ± ${by}`),
  /** How far north and east of the start it comes down, in km. */
  drift = (place, { spot }) => [(spot.lat - place.lat) * 110.57, (spot.lon - place.lon) * 111.32 * Math.cos((place.lat * Math.PI) / 180)];

test('a throw like a real one goes as far as at school', () => {
  // 47 m/s at 45 degrees and 1.8 m above the ground: v² sin 2θ / g, and a little more because of the hand.
  const { kind, far, seconds, top } = flight({ place: QUITO, ms: NOW, speed: 0.047, az: 0, el: 45 });
  assert.equal(kind, 'lands');
  near(far * 1000, 0.047 ** 2 / 0.00978 / 0.001 + 1.8, 1.5, 'meters');
  near(seconds, (2 * 47 * Math.SQRT1_2) / 9.78, 0.1, 'seconds');
  near(top * 1000, (47 * Math.SQRT1_2) ** 2 / 2 / 9.78 + 1.8, 0.3, 'height');
});

test('what is thrown straight up comes down west of where it left', () => {
  // The drift for low throws from the equator: 4/3 · ω · v³ / g².
  const place = { lat: 0, lon: 10 },
    [north, east] = drift(place, flight({ place, ms: NOW, speed: 0.4, az: 0, el: 90 }, { exact: 1e-12 }));
  near(east * 1000, (-4 / 3) * 7.292e-5 * (400 ** 3 / 9.78 ** 2), 2, 'meters');
  near(north, 0, 0.001);
});

test('far throws follow the ellipse that Kepler would draw', () => {
  for (const place of CITIES)
    for (const [speed, az, el] of [
      [3, 20, 45],
      [6, 200, 35],
      [7.4, 100, 18],
    ]) {
      const path = flight({ place, ms: NOW, speed, az, el }),
        { p, v } = path.steps[0],
        r = len(p),
        mu = 398600.4418,
        q = (len(v) ** 2 * r) / mu,
        slope = dot(p, v) / len(cross(p, v)),
        end = path.steps.at(-1),
        way = angle(p, end.p),
        share = (1 - Math.cos(way)) * ((1 + slope * slope) / q) + Math.cos(way) - slope * Math.sin(way);
      // The flat poles pull a little differently, and the ground is not round either. That is worth less than one part in a hundred.
      near(r / len(end.p), share, 0.01, place.name);
      near(heightAt(path, path.seconds), 0, 0.01, 'height');
    }
});

test('no other angle carries farther than the best one', () => {
  for (const place of CITIES)
    for (const speed of [1, 4, 6.5, 7.3])
      for (const az of [0, 90, 250]) {
        const el = bestAngle({ place, ms: NOW, speed, az }),
          far = other => flight({ place, ms: NOW, speed, az, el: other }).far;
        assert.ok(far(el) > far(el - 3) && far(el) > far(el + 3), `${place.name} ${speed} ${az}: ${el}`);
      }
  assert.equal(bestAngle({ place: SHANGHAI, ms: NOW, speed: 9, az: 0 }), 0);
  near(bestAngle({ place: { lat: 90, lon: 0 }, ms: NOW, speed: 0.05, az: 0 }), 45, 0.01);
});

test('around the Earth and back, while the city moves on', () => {
  for (const place of CITIES) {
    const thrown = aim('around', place, NOW),
      path = flight({ place, ...thrown });
    assert.equal(path.kind, 'round', place.name);
    near(path.laps, 1, 0.02);
    // As long as Kepler's third law says for its size.
    const { p, v } = path.steps[0],
      a = 1 / (2 / len(p) - dot(v, v) / 398600.4418);
    near(path.seconds, TAU * Math.sqrt(a ** 3 / 398600.4418), 45, place.name);
    // It comes back to where it was let go. The belly of the Earth turns the ellipse a little, so the lowest point is somewhat before or behind that, but not beside it.
    const off = sub(path.steps.at(-1).p, p);
    assert.ok(len(off) < 220 && Math.abs(dot(off, path.normal)) < 30, `off by ${len(off)} km, ${dot(off, path.normal)} km to the side`);
    assert.ok(path.top > 300 && path.top < 1200, `${path.top}`);
    // The Earth has turned by some 23 degrees meanwhile, and the other city lies in the west.
    near(path.spot.lon - place.lon - 360 * Math.round((path.spot.lon - place.lon) / 360), -23.3, 4.5, place.name);
  }
  near(CIRCLE, 7.905, 0.001);
});

test('onto one’s own roof', () => {
  for (const place of CITIES) {
    const thrown = aim('home', place, NOW),
      path = flight({ place, ...thrown });
    assert.ok(path.far < 0.02, `${place.name}: ${path.far} km`);
    assert.ok(path.top > 3000 && path.seconds > 2000);
    assert.ok(Math.sin((thrown.az * Math.PI) / 180) > 0.9 || Math.abs(place.lat) > 60, `${place.name} is thrown east: ${thrown.az}`);
  }
});

test('the Moon is where it should be, and gets hit', () => {
  for (const ms of [NOW, NOW + 3.3e6, NOW + 12.7 * 864e5]) near(len(sub(moonAt(ms), sub(moon(ms), earth(ms)))), 0, 0.05, 'the Moon');
  for (const [i, place] of CITIES.entries()) {
    const thrown = aim('moon', place, NOW + i * 5.3 * 864e5),
      path = flight({ place, ...thrown });
    assert.equal(path.kind, 'moon', place.name);
    const end = path.steps.at(-1);
    near(len(sub(end.p, moonAt(path.ms + end.t * 1000))), MOON_R, 0.01, 'the ground of the Moon');
    assert.ok(path.seconds > 2 * DAY && path.seconds < 6 * DAY);
    // Nothing gets there with less than this, and nothing hits it more slowly than what falls onto it from rest.
    assert.ok(thrown.speed > 10.5 && thrown.speed < 11.9, `${thrown.speed}`);
    assert.ok(len(path.moon.v) > 2.3 && len(path.moon.v) < 3.2, `${len(path.moon.v)} km/s`);
  }
});

test('what leaves when Luna 2 did, and takes as long, hits the Moon just as hard', () => {
  // The first craft that got there: up on September 12, 1959, at 6:39:42 from Baikonur, and down on September 13, at 21:02:24, with 3.3 km a second.
  const [ms, down] = ['1959-09-12T06:39:42Z', '1959-09-13T21:02:24Z'].map(Date.parse),
    path = flight({ place: { lat: 45.92, lon: 63.342 }, ms, speed: 11.11, az: 33.6, el: 8.29 });
  assert.equal(path.kind, 'moon');
  near(path.seconds / HOUR, (down - ms) / 36e5, 0.4, 'hours');
  near(len(path.moon.v), 3.3, 0.05, 'km a second');
});

test('finer steps give the same path', () => {
  const thrown = aim('moon', SHANGHAI, NOW),
    [rough, fine] = [1e-9, 1e-12].map(exact => flight({ place: SHANGHAI, ...thrown }, { exact }));
  near(len(sub(rough.steps.at(-1).p, fine.steps.at(-1).p)), 0, 40, 'km at the Moon');
  const [a, b] = [1e-9, 1e-12].map(exact => flight({ place: SHANGHAI, ms: NOW, speed: 7.7, az: 60, el: 8 }, { exact }));
  assert.ok(apart(a.spot, b.spot) < 0.5, `${apart(a.spot, b.spot)} km`);
});

test('into the Sun, and out of the Solar System', () => {
  for (const place of CITIES) {
    const down = flight({ place, ...aim('sun', place, NOW) });
    assert.equal(down.kind, 'sun', place.name);
    near(down.seconds / DAY, 64.6, 2, 'days');
    near(len(fromSun(down, down.seconds)), SUN_R, 5, 'the Sun');
    assert.ok(down.speed > 30 && down.speed < 33);
    const out = flight({ place, ...aim('out', place, NOW) });
    assert.equal(out.kind, 'out', place.name);
    assert.ok(out.speed > 16 && out.speed < 17.6, `${out.speed}`);
    near(len(fromSun(out, out.seconds)) / AU, 45, 0.01, 'AU');
    assert.equal(out.year, Infinity);
  }
});

test('one that only just gets away goes around the Sun like the Earth', () => {
  const path = flight({ place: SHANGHAI, ms: NOW, speed: 12, az: 80, el: 20 });
  assert.equal(path.kind, 'circles');
  assert.ok(path.year > 200 * DAY && path.year < 700 * DAY);
  assert.ok(path.lowest < 1.02 * AU && path.highest > 0.98 * AU);
  // After one year of its own it is back at the same place.
  near(len(sub(fromSun(path, path.near + 1), fromSun(path, path.near + path.year))), 0, 100, 'km');
});

test('the way has no gaps', () => {
  for (const thrown of [{ ms: NOW, speed: 7.2, az: 300, el: 20 }, aim('moon', SHANGHAI, NOW), aim('sun', SHANGHAI, NOW), aim('out', SHANGHAI, NOW)]) {
    const path = flight({ place: SHANGHAI, ...thrown });
    // Where it is let go, and where the ground is.
    const start = apply(bodyTurn('earth', path.ms), ground(SHANGHAI.lat, SHANGHAI.lon, 0.0018));
    near(len(sub(fromEarth(path, 0), start)), 0, 1e-6);
    for (const t of [path.near * 0.3, path.near, path.near * 1.0001, path.near + (path.seconds - path.near) * 0.5]) {
      const [a, b, c] = [-1, 0, 1].map(i => fromSun(path, Math.min(path.seconds, t + i)));
      if (t + 1 > path.seconds) continue;
      near(len(sub(add(a, c), add(b, b))), 0, 2, `a jump at ${t} seconds`);
      near(len(sub(fromSun(path, t), sub(add(fromEarth(path, t), earth(path.ms + t * 1000)), [0, 0, 0]))), 0, 60, 'both ways of counting agree');
    }
  }
});

test('a place on the ground stays the same place', () => {
  // What stands still on the Earth is always over the same spot, whatever the hour.
  const path = flight({ place: SHANGHAI, ms: NOW, speed: 5, az: 10, el: 40 });
  for (const t of [0, 1000, 5 * HOUR]) {
    const spot = spotUnder(path, { t, p: apply(bodyTurn('earth', NOW + t * 1000), ground(48.86, 2.35, 0)) });
    near(spot.lat, 48.86, 0.001);
    near(spot.lon, 2.35, 0.001);
  }
  near(apart({ lat: 31.22, lon: 121.46 }, { lat: 48.86, lon: 2.35 }), 9270, 40, 'Shanghai to Paris');
  near(len(stepAt(path, path.seconds / 2).p) - EARTH_R, path.top, 60);
  near(len(unit(path.normal)), 1, 1e-9);
});

test('the farther a sling is pulled, the harder it throws', () => {
  let last = 0;
  for (let share = 0.02; share <= 1.0001; share += 0.01) {
    const speed = speedFor(share);
    assert.ok(speed > last, `${share}`);
    near(shareFor(speed), Math.min(share, 1), 1e-6, 'and back');
    last = speed;
  }
  near(speedFor(HALF_WAY), CIRCLE, 1e-9);
  near(speedFor(1), MOST, 1e-9);
  near(speedFor(1.5), MOST, 1e-9);
  near(shareFor(40), 1, 1e-9, 'a slider can do more, but the sling ends here');
  // Before it goes around the Earth, twice as far on the ground takes the same way more on the sling, whatever the speed.
  const reach = [0.2, 0.4, 0.6].map(share => {
    const thrown = { place: SHANGHAI, ms: NOW, speed: speedFor(share), az: 0 };
    return flight({ ...thrown, el: bestAngle(thrown) }).far / share ** 2;
  });
  assert.ok(Math.max(...reach) / Math.min(...reach) < 1.25, reach.join());
});

test('the nearest city may be on the other side of the date line', () => {
  const row = (name, lat, lon) => [name, '', name, lat, lon, 'UTC', 1000],
    places = [row('Suva', -18.14, 178.44), row('Apia', -13.83, -171.77), row('Anadyr', 64.73, 177.51), row('Nome', 64.5, -165.41)];
  assert.equal(nearest(places, -17.5, -179.5).name, 'Suva');
  assert.equal(nearest(places, -14, 179.9).name, 'Suva');
  assert.equal(nearest(places, -14, -174).name, 'Apia');
  assert.equal(nearest(places, 64, -179).name, 'Anadyr');
});

test('there is something to say about every throw, and where it comes from', () => {
  const { INTRO, KINDS, FEATS_OF, FALLS, HOW, SOURCES } = TEXTS,
    code = readFileSync(new URL('../site/js/app/toss.js', import.meta.url), 'utf8'),
    feats = [...code.match(/export const FEATS = \{([^]+?)\n\};/)[1].matchAll(/^  (\w+):/gm)].map(([, key]) => key),
    sentences = [...INTRO, ...FALLS, ...HOW, ...Object.values(KINDS).flatMap(k => k.text), ...Object.values(FEATS_OF).map(([, how]) => how)];
  assert.deepEqual(Object.keys(KINDS).sort(), ['circles', 'home', 'lands', 'moon', 'out', 'round', 'still', 'sun']);
  assert.deepEqual(Object.keys(FEATS_OF).sort(), feats.sort());
  for (const text of sentences) {
    assert.match(text, /^[A-Z\d][^]*\.$/, text);
    assert.doesNotMatch(text, /[—–'"]|\s{2}|undefined/, text);
  }
  for (const { title } of Object.values(KINDS)) assert.match(title, /^[A-Z][^.]+$/);
  assert.equal(new Set(SOURCES.map(([url]) => url)).size, SOURCES.length);
  for (const [url, name, who] of SOURCES) assert.ok(new URL(url).protocol === 'https:' && name.length < 46 && who, url);
  // What the text says about the way back onto one's own roof, wherever that is.
  for (const place of CITIES) {
    const path = flight({ place, ...aim('home', place, NOW) });
    near(path.top, 3400, 50, place.name);
    near(path.seconds / 60, 40, 0.5, place.name);
  }
});
