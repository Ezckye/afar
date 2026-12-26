import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BORROWERS, DAY, HOUR, MIN, PATHS, SPAN, STARS, UNSEEN, WAYS, YEAR,
  arrival, coronaLeft, crosses, darkTo, faintestAfter, filmOf, glowAfter, goesDark, leaves, lightLeft, momentsFor, orderAt, placeAfter, reaches, readSunless, shineOf, stageAt,
  stagesGone, stagesHere, stagesOutside, sunFrom, sunlessWhat, turnedRound,
} from '../site/js/sunless.js';
import { AU, C, SUN_R, earth, planet } from '../site/js/astro.js';
import { angle, dot, len, sub, unit } from '../site/js/math.js';
import { standsAt } from '../site/js/suns.js';
import { sunlessLayer } from '../site/js/scene/sunless.js';

const NOON = Date.UTC(2026, 11, 26, 4),
  near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what ?? ''} ${a} is not within ${by} of ${b}`);

test('the last light takes eight minutes, and the edge of the Sun is two seconds behind its middle', () => {
  near(arrival(NOON), 488.5, 0.3);
  near(arrival(Date.UTC(2026, 6, 6)), 505, 1.5, 'in July the Sun is farther away');
  near(SPAN, 2.32, 0.01);
  // The dark part, worked out from the ball itself: a point of its surface at so many degrees from the middle is farther away by R (1 - cos).
  for (const deg of [10, 35, 60, 85]) {
    const c = Math.cos((deg * Math.PI) / 180);
    near(darkTo(((1 - c) * SUN_R) / C), Math.sqrt(1 - c * c), 1e-9);
  }
  assert.equal(darkTo(-1), 0);
  assert.equal(darkTo(5), 1);
});

test('the light that is left is that of the ring that still shines', () => {
  // Added up ring by ring, with an edge that is less bright than the middle
  const sum = (from, n = 20000) => {
    let all = 0;
    for (let i = 0; i < n; i++) {
      const r = from + ((1 - from) * (i + 0.5)) / n;
      all += (1 - 0.6 * (1 - Math.sqrt(1 - r * r))) * r * ((1 - from) / n);
    }
    return all;
  };
  for (const s of [0, 0.2, 0.9, 1.7, 2.2]) near(lightLeft(s), sum(darkTo(s)) / sum(0), 2e-4, `after ${s} s`);
  assert.equal(lightLeft(-3), 1);
  assert.equal(lightLeft(3), 0);
});

test('the corona goes out from the inside outward, as fast as light', () => {
  // Along a line of sight that passes the Sun at distance 1, light comes to us by way of each point z. It is dark once the way by there has been covered.
  const left = t => {
    let lit = 0,
      all = 0;
    for (let i = -40000; i < 40000; i++) {
      const z = (i + 0.5) / 500,
        r = Math.hypot(1, z),
        by = r ** -4;
      all += by;
      if (r - z > t) lit += by;
    }
    return lit / all;
  };
  for (const t of [0.2, 0.6, 1, 1.8, 4]) near(coronaLeft(1 / t), left(t), 2e-3, `at ${t}`);
  near(coronaLeft(1), 0.5, 1e-12);
  assert.ok(coronaLeft(0.2) < 0.02 && coronaLeft(8) > 0.98);
});

test('planets go dark in their own time: as long as the last light needs to get there, and then to us', () => {
  const dark = arrival(NOON),
    later = key => goesDark(key, NOON) - dark;
  for (const key of BORROWERS) {
    const there = reaches(key, NOON),
      at = planet(key, NOON + there * 1000),
      home = earth(NOON + goesDark(key, NOON) * 1000);
    near(goesDark(key, NOON), there + len(sub(at, home)) / C, 1e-3, key);
    near(there, (len(at) - SUN_R) / C, 1e-3, key);
    assert.ok(later(key) > 0, key);
  }
  near(later('moon'), 2.24, 0.1, 'the Moon, two days after it was full');
  near(later('venus') / 60, 2.9, 0.1);
  near(later('jupiter') / 60, 75.1, 0.5);
  near(later('neptune') / 60, 489, 1.5);
  // When a planet stands opposite of the Sun, the light goes past us and back again.
  const at = Date.UTC(2027, 1, 10, 22),
    gap = (len(planet('jupiter', at)) - len(earth(at))) / C;
  near(goesDark('jupiter', at) - arrival(at), 2 * gap, 25);
  assert.equal(shineOf('venus', NOON, dark + 60), 1);
  assert.equal(shineOf('venus', NOON, dark + 200), 0);
});

test('eyes find the bright stars within a minute, and the Milky Way after a quarter of an hour', () => {
  assert.ok(faintestAfter(0) < -1.5 && faintestAfter(0) > -3, 'at first there is only Venus');
  near(faintestAfter(60), 2.3, 0.3);
  near(faintestAfter(5 * MIN), 5.1, 0.3);
  near(faintestAfter(40 * MIN), 6.4, 0.15);
  let last = -9;
  for (let s = 0; s < 3000; s += 5) {
    assert.ok(faintestAfter(s) >= last - 1e-9, `after ${s} s`);
    last = faintestAfter(s);
  }
  assert.ok(glowAfter(10 * MIN) < 0.01);
  near(glowAfter(20 * MIN), 0.5, 0.1);
  assert.ok(glowAfter(40 * MIN) > 0.94);
});

test('without its pull, each planet goes straight on as fast as it was', () => {
  const speeds = { mercury: [38.8, 59.1], venus: [34.7, 35.3], earth: [29.2, 30.3], mars: [21.9, 26.6], jupiter: [12.4, 13.8], saturn: [9.0, 10.2], uranus: [6.4, 7.2], neptune: [5.3, 5.6] }; // the slowest and the fastest of each path, in km/s (NASA's fact sheets)
  for (const [key, [low, high]] of Object.entries(speeds)) {
    const { from, at, way } = leaves(key, NOON);
    assert.ok(len(way) > low && len(way) < high, `${key}: ${len(way)}`);
    near(from, len(at) / C, 1e-3);
    near(len(sub(placeAfter(key, NOON, from + 1e6), at)), len(way) * 1e6, 10, key);
    near(len(sub(placeAfter(key, NOON, from + 60), planet(key, NOON + (from + 60) * 1000))), 0, 30, `${key} does not jump`);
  }
  assert.deepEqual(orderAt(NOON, 0), Object.keys(PATHS));
});

test('the Earth crosses the paths of the others, and in the end they stand in the other order', () => {
  const after = key => crosses('earth', NOON, PATHS[key]);
  near(after('mars') / DAY, 67, 2);
  near(after('jupiter') / DAY, 297, 6);
  near(after('neptune') / YEAR, 4.8, 0.1);
  for (const key of ['mars', 'jupiter', 'neptune']) near(len(placeAfter('earth', NOON, after(key))) / AU, PATHS[key], 1e-6, key);
  const round = turnedRound(NOON);
  assert.deepEqual(orderAt(NOON, round), Object.keys(PATHS).reverse());
  assert.notDeepEqual(orderAt(NOON, round - 0.1 * YEAR), Object.keys(PATHS).reverse());
  assert.ok(round / YEAR > 15 && round / YEAR < 45, `${round / YEAR}`);
  // By then each is about as far away as it is fast, like the galaxies.
  const { way } = leaves('earth', NOON);
  near(angle(unit(placeAfter('earth', NOON, 30 * YEAR)), unit(way)), 0, 0.01);
  assert.ok(Math.abs(dot(unit(leaves('earth', NOON).at), unit(way))) < 0.02, 'the Earth goes about sideways');
});

test('there is a day for every city on which the Sun stands high enough at noon', () => {
  const day = DAY * 1000;
  for (const [name, lat, lon] of [['Shanghai', 31.2, 121.4], ['Singapore', 1.3, 103.8], ['Sydney', -33.9, 151.2], ['Reykjavik', 64.1, -21.9], ['Tromsø', 69.6, 18.9], ['Longyearbyen', 78.2, 15.6], ['McMurdo', -77.8, 166.7], ['Anywhere near the pole', -89.9, 0]])
    for (const now of [NOON, Date.UTC(2027, 5, 21, 17, 13)]) {
      const place = { lat, lon },
        { off, dark, evening, morning } = momentsFor(place, now),
        high = s => standsAt(place, off + s * 1000).el,
        what = `${name} on ${new Date(off).toISOString()}`;
      assert.ok(off > now - day / 2 - 6e5 && off < now + 190 * day, what);
      assert.ok(high(0) >= 5.9, `${what}: ${high(0)}`);
      if (Math.abs(off - now) > day) assert.ok(high(-86400) < 6.1, `${what} would have been possible the day before`);
      assert.ok(high(0) >= high(-1800) - 0.02 && high(0) >= high(1800) - 0.02, `${what} is not noon`);
      if (evening === null) {
        assert.equal(morning, DAY);
        for (let s = 0; s < DAY; s += 1800) assert.ok(high(s) > -1, `${what}: it goes down`);
      } else {
        near(high(evening - 70 * MIN), -0.8, lat < -80 ? 1 : 1.1, what);
        near(high(morning), -0.3, 0.4, what);
        assert.ok(evening > dark + 40 * MIN && evening < morning, what);
      }
    }
});

test('each film goes on and on, and takes the moment itself in real time', () => {
  const dark = arrival(NOON),
    morning = 19.8 * HOUR,
    round = turnedRound(NOON);
  for (const way of WAYS) {
    const film = filmOf(way, { dark, morning, round });
    let last = -1e-9;
    for (let u = 0; u <= film.long; u += 0.05) {
      const t = film.at(u);
      assert.ok(t >= last && t - last < Math.max(3, 0.25 * (last + 60)) + (way === 'here' ? 400 : 1.7e7), `${way} at ${u}: ${last} to ${t}`);
      near(film.at(film.when(t)), t, 1e-3 + t * 1e-6, way);
      last = t;
    }
    assert.ok(film.long < 66, way);
  }
  const { at, when, long } = filmOf('here', { dark, morning });
  assert.ok(long - when(morning) > 4, 'there is time to see that it doesn’t come up');
  for (const s of [-4, 0, 1.2, SPAN, 9]) near(at(when(dark + s) + 1) - at(when(dark + s)), 1, 1e-6, `${s} s after`);
  near(at(long), morning + 24 * MIN, 1);
  near(filmOf('outside').at(99), 100 * YEAR, 1e4);
  const gone = filmOf('gone', { round });
  assert.ok(gone.at(99) > 1.1 * round && gone.long - gone.when(round) > 4, 'and to see who is ahead');
});

test('what there is to tell comes in the right order', () => {
  const dark = arrival(NOON),
    lists = { here: stagesHere({ dark, evening: 6 * HOUR, morning: 19.8 * HOUR }), always: stagesHere({ dark, evening: null, morning: DAY }), outside: stagesOutside(NOON), gone: stagesGone(NOON) };
  for (const [way, stages] of Object.entries(lists))
    stages.forEach(([key, from, best], i) => {
      if (i) assert.ok(from > stages[i - 1][1], `${way}: ${key}`);
      assert.equal(stageAt(stages, best), key, 'its best moment belongs to it');
    });
  assert.equal(stageAt(lists.here, 0), 'ready');
  assert.equal(stageAt(lists.here, 3), 'way');
  assert.equal(stageAt(lists.here, dark), 'now');
  assert.equal(stageAt(lists.outside, 600), 'earth');
  near(sunFrom(STARS.proxima), 0.4, 0.05, 'from Proxima the Sun looks as bright as the brightest stars do from here');
  near(sunFrom(UNSEEN), 6.5, 1e-9);
  near(UNSEEN, 70, 1);
});

test('its address says which way to watch, and how long after', () => {
  for (const [page, what] of [
    [{ way: 'here', at: null }, ''],
    [{ way: 'outside', at: null }, 'outside'],
    [{ way: 'here', at: 489.5 }, '489.5s'],
    [{ way: 'here', at: 25 * MIN }, '25min'],
    [{ way: 'here', at: 20.25 * HOUR }, '20.25h'],
    [{ way: 'gone', at: 67 * DAY }, 'gone/67d'],
    [{ way: 'outside', at: 8.6 * YEAR }, 'outside/8.6y'],
  ]) {
    assert.equal(sunlessWhat(page), what);
    assert.equal(readSunless(what).way, page.way);
    if (page.at === null) assert.equal(readSunless(what).at, null);
    else near(readSunless(what).at, page.at, page.at * 1e-3);
  }
  for (const wrong of ['here', 'moon', 'outside/gone', '3 h', '5min/7min', 'gone/x', '-3h', 'toString']) assert.equal(readSunless(wrong), null, wrong);
  near(readSunless('gone/900y').at, 100 * YEAR, 1);
});

test('while the camera leaves the city, its sky stays as it was', () => {
  const layer = sunlessLayer({ draw: {}, bubble() {} }, () => [0, 0, 0]),
    f = { sky: 1, ground: 1, calm: false },
    look = (show, s = 0) => {
      layer.show = show && { off: NOON, dark: arrival(NOON), ...show };
      layer.prepare(Object.assign(f, { ms: NOON + s * 1000 }));
      return f.sunless;
    },
    needed = ['left', 'dark', 'echo', 'dazzled', 'glow', 'lamps']; // whatever draws the sky asks for all of these
  const city = look({ way: 'here' }, 33 * MIN);
  assert.equal(city.left, 0);
  for (const way of ['outside', 'gone']) {
    const out = look({ way });
    for (const key of [...needed, 'shines']) assert.equal(out[key], city[key], `${way}: ${key}`);
    assert.equal(out.reached('sun'), 1, 'from outside, it only goes out now');
  }
  assert.equal(look(null), null);
  // From any other page, there is a sky with all of its light.
  const fresh = look({ way: 'gone' });
  for (const key of needed) assert.ok(Number.isFinite(fresh[key]), key);
  assert.deepEqual([fresh.left, fresh.dark, fresh.lamps, fresh.shines('sun')], [1, 0, 1, 1]);
});
