// Watching a rocket from the ground: where to stand, where in the sky it is, when its sound arrives, the film of it, and what is said meanwhile.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ODD, SHAPES, shapeOf } from '../site/js/rockets.js';
import { flightOf, loadOf } from '../site/js/ascent.js';
import { SEA, SOUND, filmFrom, placeFrom, seeFrom, sightsOf, standFor } from '../site/js/lookout.js';
import { apart, liftoffsFrom, sunAt } from '../site/js/liftoffs.js';
import { padOf } from '../site/js/pad.js';
import { sunOver } from '../site/js/daylight.js';
import { MADE_UP, tellSights, tellWait } from '../site/js/about/lookout.js';
import { ROCKETS } from '../site/js/about/rockets.js';
import { PORTS } from '../site/js/about/spaceports.js';
import { compass } from '../site/js/astro.js';
import { len } from '../site/js/math.js';

const { list } = liftoffsFrom(JSON.parse(readFileSync(new URL('../site/data/liftoffs.json', import.meta.url))), PORTS),
  near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what ?? ''} ${a} is not within ${by} of ${b}`),
  around = (a, b) => Math.abs(((((a - b + 180) % 360) + 360) % 360) - 180),
  familyOf = l => ROCKETS.find(r => r.is.test(l.rocket.name))?.key,
  flightFor = (key, l) => {
    const { many, ship } = loadOf(l?.name ?? '', l?.ship);
    return flightOf(shapeOf(key, l?.rocket ?? { name: key }, ship), { record: l?.rocket, plan: l?.plan, many });
  },
  cape = PORTS.find(p => p.key === 'cape-canaveral'),
  taiyuan = PORTS.find(p => p.key === 'taiyuan'),
  ROOM = { wide: 1.2, high: 0.9 },
  /** A time when the Sun is so many degrees over a place, in the evening. */
  evening = (place, height) => {
    const day = Date.parse('2026-12-24T00:00Z');
    let best = [Infinity, day];
    for (let ms = day; ms < day + 864e5; ms += 6e4) {
      const up = sunOver('earth', place, ms);
      if (sunOver('earth', place, ms + 6e4) < up) best = [Math.abs(up - height), ms].map((x, i, now) => (now[0] < best[0] ? x : best[i]));
    }
    return best[1];
  },
  /** Every rocket that can be watched, from where it leaves, in daylight and at dusk. */
  views = Object.keys(SHAPES)
    .filter(key => !ODD.has(key))
    .flatMap(key => {
      const l = list.find(l => familyOf(l) === key),
        flight = flightFor(key, l),
        port = l?.port ?? cape,
        pad = l?.pad ?? { lat: cape.lat, lon: cape.lon },
        azimuth = 60,
        place = standFor(port, pad, azimuth, flight.tall);
      return [30, -8].map(height => {
        const see = seeFrom({ flight, pad, azimuth, place, near: true, sun: sunAt(evening(pad, height)) });
        return { whose: `${key} at ${height}°`, key, l: l ?? { port }, flight, pad, azimuth, place, see };
      });
    });

test('there is somewhere to stand at every spaceport, a few kilometers off and to the side of its way', () => {
  assert.ok(PORTS.length > 30);
  for (const port of PORTS)
    for (const azimuth of [40, 90, 140, 190, 270, 350])
      for (const tall of [20, 70, 120]) {
        const pad = { lat: port.lat, lon: port.lon },
          s = standFor(port, pad, azimuth, tall),
          whose = `${port.key}, ${azimuth}°`;
        assert.ok(s.km >= 4 && s.km <= 10, whose);
        near(apart(pad, s), s.km, 0.05, whose);
        assert.ok(s.bearing >= 0 && s.bearing < 360 && s.hills >= 0 && s.hills < 8, whose);
        if (port.afloat) near(around(s.bearing, azimuth), 90, 0.01, whose);
      }
  // The Cape has the sea in the east, and the towns along the lagoon in the west.
  for (const azimuth of [45, 90, 120]) {
    const { bearing, over } = standFor(cape, cape, azimuth, 70);
    assert.ok(bearing >= 200 && bearing <= 345 && over === SEA, `${bearing}`);
  }
  const north = placeFrom({ lat: 10, lon: 20 }, 0, 111.2),
    east = placeFrom({ lat: 0, lon: 179.9 }, 90, 111.2);
  near(north.lat, 11, 0.01);
  near(north.lon, 20, 1e-6);
  near(around(east.lon, 180.9), 0, 0.01);
});

test('it climbs out of the haze, across the sky, and sinks toward the horizon again', () => {
  for (const { whose, see, flight, place } of views) {
    near(see.pad.km, place.km, 0.1, whose);
    near(see.pad.el, 0, 0.2, whose);
    near(around(see.pad.az, place.bearing + 180), 0, 0.2, whose);
    assert.ok(see.most > 25 && see.most < 90, `${whose} reaches ${see.most}°`);
    assert.ok(see.first === 0 && see.top > 30 && see.top < see.last && see.last <= flight.end + 10, whose);
    // No jumps: it can turn quickly when it is high up, but not from one second to the next.
    let before = see.at(0);
    for (let t = 1; t <= see.last; t++) {
      const p = see.at(t),
        turned = Math.hypot(p.el - before.el, around(p.az, before.az) * Math.cos((p.el * Math.PI) / 180));
      assert.ok(turned < 6, `${whose} jumps by ${turned}° at ${t} s`);
      before = p;
    }
  }
});

test('its sound comes three seconds later for every kilometer', () => {
  for (const { whose, see } of views) {
    near(see.sound, see.pad.km / SOUND, 1e-9, whose);
    assert.equal(see.heard(see.sound - 0.1), null, whose);
    near(see.heard(see.sound), 0, 0.05, whose);
    let before = 0;
    for (let t = see.sound + 1; t < 200; t += 3) {
      const at = see.heard(t);
      assert.ok(at > before && at < t, `${whose}: at ${t} s we hear ${at} s`);
      near(at + see.at(at).km / SOUND, t, 0.01, whose);
      before = at;
    }
  }
});

test('at dusk it climbs into the sunlight, and by day it is never out of it', () => {
  for (const { whose, see } of views) {
    if (!see.dark) assert.ok(see.lit === null && see.shade === null, whose);
    if (see.lit !== null) assert.ok(see.lit > 30 && see.lit < see.last, `${whose} is lit at ${see.lit} s`);
    if (see.shade !== null) assert.ok(see.shade > see.lit && see.shade < see.last, whose);
  }
  const dusk = views.filter(v => v.see.dark);
  assert.ok(dusk.length > 55, `only ${dusk.length}`);
  assert.ok(dusk.filter(v => v.see.lit !== null).length > dusk.length * 0.9);
  // In the middle of the night, not even a satellite would be lit.
  const night = seeFrom({ ...views[0], near: true, sun: compass(views[0].pad.lat, views[0].pad.lon).up.map(x => -x) });
  assert.equal(night.lit, null);
});

test('what happens comes in order, and there is something to say about all of it', () => {
  const seen = new Set();
  for (const { whose, key, flight, see, l } of views) {
    const sights = sightsOf(flight, see),
      kinds = sights.map(([kind]) => kind);
    assert.equal(new Set(kinds).size, kinds.length, whose);
    sights.slice(1).forEach(([kind, t], i) => assert.ok(t >= sights[i][1], `${whose}: ${kind} is too early`));
    assert.ok(kinds.includes('leave') && kinds.includes('sound') && !kinds.includes('rise'), whose);
    assert.ok(['gone', 'end'].includes(kinds.at(-1)), `${whose} ends with ${kinds.at(-1)}`);
    if (kinds.includes('shade')) assert.ok(kinds.indexOf('lit') >= 0 && kinds.indexOf('lit') < kinds.indexOf('shade'), whose);
    says(tellSights(sights, { key, flight, l, see }), tellWait({ flight, see, l }), whose);
    kinds.forEach(kind => seen.add(kind));
  }
  for (const kind of ['light', 'leave', 'sound', 'sides', 'first', 'second', 'lit', 'shade', 'top', 'gone']) assert.ok(seen.has(kind), `nobody sees “${kind}”`);
  for (const [key, words] of Object.entries(MADE_UP)) reads(words, key);
});
/** Whole sentences, typed properly, with nothing missing from the middle. */
function reads(text, whose) {
  assert.match(text, /^[“\d\p{Lu}].*[.”]$/su, `${whose}: ${text}`);
  assert.doesNotMatch(text, /undefined|null|NaN|Infinity|[—'"]| {2}|\.\./, `${whose}: ${text}`);
}
function says(told, ready, whose) {
  for (const m of told) {
    reads(m.says, whose);
    reads(m.text, whose);
    assert.ok(m.says.length <= 62, `${whose}: “${m.says}” is too long for the picture`);
    assert.ok(m.short.length <= 13, `${whose}: “${m.short}” is too long for the strip`);
    assert.match(m.name, /^\p{Lu}[^.]*[^.,]$/u, whose);
  }
  assert.equal(new Set(told.map(m => m.name)).size, told.length, `${whose} says the same twice`);
  assert.match(ready.name, /^\p{Lu}[^.]*$/u, whose);
  reads(ready.text, whose);
}

test('the film keeps it in the picture, and never jumps', () => {
  for (const { whose, flight, see } of views) {
    const film = filmFrom(flight, see);
    assert.ok(film.from < 0 && film.to >= Math.min(see.last, flight.end + 8) && film.takes > 45 && film.takes < 150, `${whose} takes ${film.takes} s`);
    // Until the sound is there, time goes at its own pace. Otherwise nobody would notice how long it takes.
    for (let t = 0; t < see.sound; t++) near(film.rate(t), 1, 1e-9, whose);
    let before = null;
    for (let s = 0; s <= film.takes; s += 0.1) {
      const t = film.when(s),
        { az, alt, fov } = film.shot(t, ROOM),
        { az: at, el } = see.at(t),
        up = (el - alt) / fov,
        side = (around(at, az) * Math.cos((el * Math.PI) / 180)) / fov;
      assert.ok([az, alt, fov].every(Number.isFinite) && fov >= 0.3 && fov <= 100 && alt <= 88, `${whose} at ${t} s`);
      assert.ok(Math.abs(up) < ROOM.high / 2 && side < ROOM.wide / 2, `${whose} leaves the picture at ${t} s: ${up}, ${side}`);
      if (before) {
        const moved = Math.hypot(up - before.up, side - before.side);
        assert.ok(moved < 0.05, `${whose} jumps by ${moved} of the picture at ${t} s`);
        assert.ok(Math.abs(Math.log(fov / before.fov)) < 0.35, `${whose}: it zooms too fast at ${t} s`);
      }
      before = { up, side, fov };
    }
    // Before it leaves, the horizon is in the picture. With the telescope, the rocket is in the middle.
    const { alt, fov } = film.shot(film.from, ROOM);
    assert.ok(alt > 0 && alt < fov * 0.4, whose);
    near(film.shot(60, ROOM, 1).alt, see.at(60).el, 0.01, whose);
  }
});

test('from a city, it comes up over the horizon later, or never', () => {
  const l = list.find(l => l.port === taiyuan) ?? { port: taiyuan },
    pad = { lat: taiyuan.lat, lon: taiyuan.lon },
    flight = flightFor('long-march-6a', l),
    from = (lat, lon, height = -8) => seeFrom({ flight, pad, azimuth: 190, place: { lat, lon }, sun: sunAt(evening({ lat, lon }, height)) });
  assert.equal(from(-33.9, 151.2), null); // Sydney
  for (const height of [-8, 30]) {
    const see = from(34.3, 108.9, height), // Xi’an
      sights = sightsOf(flight, see),
      film = filmFrom(flight, see);
    assert.ok(see.first > 30 && see.sound === null && see.heard(300) === null && see.pad.el < 0);
    assert.equal(sights[0][0], 'rise');
    assert.ok(!sights.some(([kind]) => ['light', 'leave', 'sound'].includes(kind)));
    says(tellSights(sights, { key: 'long-march-6a', flight, l, see }), tellWait({ flight, see, l }), `from home at ${height}°`);
    assert.ok(film.takes > 25 && film.takes < 60, `${film.takes}`);
    for (let s = 0; s <= film.takes; s += 0.5) {
      const t = film.when(s),
        { alt, fov } = film.shot(t, ROOM);
      assert.ok(Math.abs((see.at(t).el - alt) / fov) < ROOM.high / 2, `at ${t} s`);
    }
  }
});

test('there are three lamps on every pad, none of them inside the rocket or under the ground', () => {
  for (const key of Object.keys(SHAPES).filter(key => !ODD.has(key)))
    for (const afloat of [false, true]) {
      const shape = shapeOf(key, { name: key }),
        { lamps } = padOf(shape, { afloat });
      assert.equal(lamps.length, 3, key);
      for (const p of lamps) {
        assert.ok(p.length === 3 && p.every(Number.isFinite) && len(p) < 400, key);
        assert.ok(p[2] >= 3 && Math.hypot(p[0], p[1]) > 4, `${key}: a lamp at ${p}`);
      }
    }
});
