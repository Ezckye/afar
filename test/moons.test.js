// Are the moons of other planets where they should be, facing the right way, and lit when they should be?
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { BODIES, PLANETS, bodyTurn, offset } from '../site/js/astro.js';
import { MOONS, monthOf, moonOffset, moonPath, moonTurn, moonsOf, reachOf } from '../site/js/moons.js';
import { castersOn, shadowOver, sunLeft } from '../site/js/shadow.js';
import { AS_BRIGHT, LEAST, LOOK } from '../site/js/scene/looks.js';
import { DEG, apply, cross, dot, len, mul, sub, transpose, unit } from '../site/js/math.js';

const real = JSON.parse(readFileSync(new URL('reference.json', import.meta.url))).moons,
  HOUR = 36e5,
  DAY = 864e5,
  now = Date.parse('2026-12-23T06:00Z');
/** Astronomers count days in a time of their own. Our clocks were 64.184 seconds behind it in 2000, and have been 69.184 behind since 2017. */
const msOf = jd => (jd - 2440587.5) * DAY - (jd < 2457754.5 ? 64184 : 69184);

test('the moons of other planets are where the full theories put them', () => {
  assert.ok(Object.keys(real.km).length >= 18);
  for (const [key, spots] of Object.entries(real.km))
    spots.forEach((expected, i) => {
      const off = len(sub(moonOffset(key, msOf(real.days[i])), expected));
      assert.ok(off < reachOf(key) / 1000, `${key} is ${Math.round(off)} km off on day ${real.days[i]}`);
    });
});

test('each moon keeps the same face toward its planet, and follows its own path', () => {
  for (const [key, { of, under }] of Object.entries(MOONS))
    for (let i = 0; i < 12; i++) {
      const ms = now + i * 0.83 * monthOf(key) * DAY,
        turn = bodyTurn(key, ms),
        [x, y, z] = apply(transpose(turn), unit(mul(offset(key, ms), -1))), // its planet, from where the moon stands
        lon = ((Math.atan2(y, x) * DEG - under + 540) % 360) - 180;
      assert.ok(Math.abs(lon) < 9 && Math.abs(Math.asin(z) * DEG) < 9, `${key} turns its face ${lon}° away`);
      const planet = of === 'pluto' ? bodyTurn('pluto', ms) : null,
        path = moonPath(key, ms, planet, 64),
        nearest = Math.min(...path.map(p => len(sub(p, moonOffset(key, ms, planet)))));
      assert.ok(nearest < reachOf(key) * 0.06, `${key} has left its path`);
    }
});

test('Triton goes around backwards, and the others go the way their planet turns', () => {
  for (const [key, { of }] of Object.entries(MOONS)) {
    const [a, b] = [now, now + monthOf(key) * DAY * 0.1].map(ms => offset(key, ms)),
      [c, d] = [now, now + HOUR].map(ms => bodyTurn(of, ms).map(row => row[0])), // longitude 0 of the planet, an hour apart
      along = dot(unit(cross(a, b)), unit(cross(c, d)));
    assert.ok(key === 'triton' ? along < -0.8 : along > 0.9, `${key}: ${along}`);
  }
});

test('the shadows of planets fall on their moons at the right time', () => {
  // The eclipse of March 3, 2026: it began at 8:44, the Moon was dark from 11:04 to 12:03, and it was over at 14:23.
  const lit = time => sunLeft('moon', Date.parse(`2026-03-03T${time}Z`));
  assert.equal(lit('08:20'), 1);
  assert.ok(lit('09:50') < 1 && lit('09:50') > 0);
  assert.equal(lit('11:10'), 0);
  assert.equal(lit('11:57'), 0);
  assert.equal(lit('14:50'), 1);

  // Io crosses the shadow of Jupiter every time around, which takes a little over two hours.
  const dark = [];
  for (let ms = now; ms < now + 10 * DAY; ms += 5 * 6e4) {
    const { by, until } = shadowOver('io', ms) ?? {};
    if (!by) continue;
    assert.equal(by, 'jupiter');
    if (!dark.length || until - dark.at(-1).until > HOUR) dark.push({ from: ms, until });
  }
  assert.ok(dark.length === 5 || dark.length === 6, `${dark.length} eclipses in ten days`);
  for (const { from, until } of dark.slice(1)) assert.ok(until - from > 1.9 * HOUR && until - from < 2.5 * HOUR, `${(until - from) / HOUR} hours`);

  // And its own shadow crosses Jupiter once each time.
  const month = monthOf('io') * DAY,
    minutes = Array.from({ length: Math.floor(month / 6e4) }, (_, i) => now + i * 6e4),
    crossing = minutes.filter(ms => castersOn('jupiter', ms).some(c => c.by === 'io')).length;
  assert.ok(crossing > 120 && crossing < 160, `${crossing} minutes`);
});

test('every moon can be drawn', () => {
  const art = name => existsSync(new URL(`../site/art/${name}.webp`, import.meta.url));
  for (const key of Object.keys(MOONS)) {
    assert.ok(PLANETS[MOONS[key].of] && moonsOf(MOONS[key].of).includes(key), key);
    assert.ok(BODIES[key].r > 0 && LOOK[key]?.gain && LOOK[key].plain && LEAST[key] && AS_BRIGHT[key] !== undefined, key);
    assert.ok(art(key), `${key} has a map`);
  }
});
