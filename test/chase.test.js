import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EARTH_R, MOON_R, SUN_R } from '../site/js/astro.js';
import { DEG, RAD, add, angle, cross, dot, len, mul, sub, unit } from '../site/js/math.js';
import { aim, flight, fromEarth, fromSun, moonAt } from '../site/js/toss.js';
import { apartBy, chase, frameBetween, sideFor } from '../site/js/chase.js';

const NOW = Date.parse('2026-12-25T05:00Z'),
  SHANGHAI = { lat: 31.22, lon: 121.46 },
  SYDNEY = { lat: -33.87, lon: 151.21 },
  throws = place => ({
    near: { ms: NOW, speed: 2, az: 300, el: 45 },
    far: { ms: NOW, speed: 7.3, az: 200, el: 14 },
    around: aim('around', place, NOW),
    home: aim('home', place, NOW),
    moon: aim('moon', place, NOW),
    sun: aim('sun', place, NOW),
    out: aim('out', place, NOW),
    circles: { ms: NOW, speed: 12, az: 80, el: 20 },
    still: { ms: NOW, speed: 10.7, az: 80, el: 6 },
  }),
  ALL = [SHANGHAI, SYDNEY].flatMap(place => Object.entries(throws(place)).map(([name, thrown]) => ({ name, place, path: flight({ place, ...thrown }) }))),
  /** The camera, as the page has it: around the ball, or whatever it looks at instead. */
  eyeAt = (film, path, t, lon, lat) => {
    const { x, y, z } = film.axesAt(t),
      out = add(mul(add(mul(x, Math.cos(lon * RAD)), mul(y, Math.sin(lon * RAD))), Math.cos(lat * RAD)), mul(z, Math.sin(lat * RAD)));
    return { out, far: film.distAt(t), z };
  };

test('films are neither too short nor too long, and run from one end to the other', () => {
  for (const { name, path } of ALL) {
    const film = chase(path);
    assert.ok(film.seconds >= 6 && film.seconds <= 24, `${name}: ${film.seconds}`);
    assert.equal(film.doneAt(0), 0);
    assert.ok(Math.abs(film.doneAt(path.seconds) - 1) < 1e-9);
    for (let i = 1; i < 40; i++) {
      const t = film.timeAt(i / 40);
      assert.ok(Math.abs(film.doneAt(t) - i / 40) < 1e-6, `${name} at ${i}`);
      assert.ok(film.paceAt(t) > 0);
      assert.ok(film.timeAt(i / 40) > film.timeAt((i - 1) / 40));
    }
  }
});

test('the picture never jumps', () => {
  for (const { name, path } of ALL)
    for (const aspect of [1.8, 0.48]) {
      const film = chase(path, { from: 5200, aspect }),
        steps = Math.round(film.seconds * 60);
      let was = null;
      for (let i = 0; i <= steps; i++) {
        const t = film.timeAt(i / steps),
          now = { ...film.axesAt(t), far: film.distAt(t) };
        for (const axis of ['x', 'y', 'z']) assert.ok(Math.abs(len(now[axis]) - 1) < 1e-6);
        assert.ok(Math.abs(dot(now.x, now.z)) < 1e-6 && len(sub(cross(now.z, now.x), now.y)) < 1e-6, `${name}: right-handed`);
        if (was) {
          // In one of sixty pictures a second.
          assert.ok(angle(now.z, was.z) * DEG < 2.2 && angle(now.x, was.x) * DEG < 2.2, `${name} ${aspect} turns by ${(angle(now.z, was.z) * DEG).toFixed(2)} and ${(angle(now.x, was.x) * DEG).toFixed(2)} at ${(i / steps).toFixed(3)}`);
          assert.ok(Math.abs(Math.log(now.far / was.far)) < 0.09, `${name} ${aspect} goes from ${was.far} to ${now.far} km at ${(i / steps).toFixed(3)}`);
        }
        was = now;
      }
    }
});

test('up is away from the ground, where there is some', () => {
  for (const { name, path } of ALL) {
    const film = chase(path),
      up = film.axesAt(0).z;
    assert.ok(angle(up, fromEarth(path, 0)) * DEG < 0.1, name);
    if (path.kind === 'lands' || path.kind === 'round') assert.ok(angle(film.axesAt(path.seconds).z, fromEarth(path, path.seconds)) * DEG < 0.1, name);
    if (path.kind === 'moon') assert.ok(angle(film.axesAt(path.seconds).z, path.moon.off) * DEG < 0.1, name);
    if (path.kind === 'sun') assert.ok(angle(film.axesAt(path.seconds).z, fromSun(path, path.seconds)) * DEG < 0.5, name);
  }
});

test('the camera stays out of the ground, and sees it from the side', () => {
  for (const { name, path } of ALL) {
    const film = chase(path),
      lon = sideFor(0, path.az);
    for (let i = 0; i <= 200; i++) {
      const t = film.timeAt(i / 200),
        { out, far } = eyeAt(film, path, t, lon, 26),
        shift = mul(out, far);
      if (film.centredAt(t) > 0) continue;
      for (const [r, p] of [
        [EARTH_R, fromEarth(path, t)],
        [MOON_R, sub(fromEarth(path, t), moonAt(path.ms + t * 1000))],
        [SUN_R, fromSun(path, t)],
      ])
        assert.ok(len(add(p, shift)) > r * 1.01, `${name} at ${i / 200}: ${(len(add(p, shift)) / r).toFixed(3)} of ${r} km`);
      assert.ok(film.lowAt(t) < 26, `${name}: ${film.lowAt(t)}`);
    }
    // At the start, it goes to the right or to the left, and a little away from us.
    const { x, y } = film.axesAt(0),
      { p, v } = path.steps[0],
      z = unit(p),
      way = unit(sub(v, mul(z, dot(v, z)))),
      out = add(mul(x, Math.cos(lon * RAD)), mul(y, Math.sin(lon * RAD)));
    // The city moves east by itself, so for slow throws that is another way than the hand has thrown.
    if (path.speed > 6) assert.ok(Math.abs(angle(out, way) * DEG - 112) < 10 || name === 'home', `${name}: ${angle(out, way) * DEG}`);
  }
});

test('on the way to the Moon both worlds are in the picture', () => {
  for (const { place, path } of ALL.filter(({ path }) => path.kind === 'moon'))
    for (const aspect of [1.8, 1.3, 0.48]) {
      const film = chase(path, { aspect }),
        toMoon = t => len(sub(fromEarth(path, t), moonAt(path.ms + t * 1000))),
        t = Array.from({ length: 400 }, (_, i) => (i / 400) * path.seconds).find(at => toMoon(at) < len(fromEarth(path, at))), // halfway
        e = fromEarth(path, t),
        { out, far, z } = eyeAt(film, path, t, sideFor(0, path.az), 26),
        right = unit(cross(mul(out, -1), z)),
        up = cross(right, mul(out, -1)),
        seen = [e, sub(e, moonAt(path.ms + t * 1000))].map(p => {
          const to = mul(add(p, mul(out, far)), -1), // from the camera to the middle of that world
            deep = -dot(to, out) * Math.tan(21 * RAD);
          return [dot(to, right) / deep / aspect, dot(to, up) / deep];
        });
      for (const [x, y] of seen) assert.ok(Math.abs(x) < 0.95 && Math.abs(y) < 0.95, `${place.lat} ${aspect}: ${seen.map(p => p.map(v => v.toFixed(2)).join(' ')).join(' and ')}`);
      assert.ok(seen[0][0] * seen[1][0] < 0, 'one on each side');
    }
});

test('turning from one frame to another', () => {
  const a = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] },
    b = { x: [0, 1, 0], y: [-1, 0, 0], z: [0, 0, 1] },
    half = frameBetween(a, b, 0.5);
  assert.ok(len(sub(half.x, [Math.SQRT1_2, Math.SQRT1_2, 0])) < 1e-9);
  // The long way around, if that is asked for.
  assert.ok(len(sub(frameBetween(a, b, 0.5, [0, 0, -1]).x, [-Math.SQRT1_2, -Math.SQRT1_2, 0])) < 1e-9);
  // Upside down is half a turn, and then only the hint can tell which way.
  const over = { x: [-1, 0, 0], y: [0, 1, 0], z: [0, 0, -1] };
  assert.ok(len(sub(frameBetween(a, over, 0.5, [0, 1, 0]).z, [1, 0, 0])) < 1e-9);
  assert.ok(len(sub(frameBetween(a, over, 0.5, [0, -1, 0]).z, [-1, 0, 0])) < 1e-9);
  assert.equal(apartBy(350, 10), -20);
  assert.equal(apartBy(-170, 170), 20);
});
