import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  FADES, FARTHEST, FOV, NEAREST, NEXT, OPENS, RESTS, STAGES, awayAt, factsAt, fartherFor, filmOf, firstLook, heightAt, lightAt, logFor, noonAt, outwardWhat, poseAt, readOutward, sizeWord, spotAt, stageAt,
} from '../site/js/outward.js';
import { paperOf } from '../site/js/lawn.js';
import { makeFleet } from '../site/js/craft.js';
import { LY } from '../site/js/stars.js';
import { AU, C, DAY, EARTH_R, earth, planet } from '../site/js/astro.js';
import { UPS, around, standing } from '../site/js/camera.js';
import { DEG, RAD, add, cross, dot, len, mul, sub, unit } from '../site/js/math.js';
import { OUTWARD, SAY, STOPS, WILD } from '../site/js/about/outward.js';

const at = name => new URL(`../site/data/${name}`, import.meta.url),
  bin = readFileSync(at('spacecraft.bin')),
  fleet = makeFleet(JSON.parse(readFileSync(at('spacecraft.json'), 'utf8')), bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length)),
  voyager = fleet.byKey.get('voyager1').where,
  NOW = Date.UTC(2026, 11, 26, 9),
  HALF = Math.tan((FOV / 2) * RAD),
  near = (a, b, by, what = '') => assert.ok(Math.abs(a - b) <= by, `${what} ${a} is not within ${by} of ${b}`),
  /** A photo, and what one can see of a phone, a wide window and an upright clip: each with the shape of its picture. */
  FREE = {
    phone: [0.462, { left: 0.462, right: 0.462, up: 0.8, down: 0.66, top: 0.227 }],
    wide: [1.6, { left: 1.136, right: 1.161, up: 0.9, down: 0.745, top: 0.16 }],
    upright: [0.5625, { left: 0.5625, right: 0.5625, up: 0.8, down: 1.2, top: 0 }],
    square: [1, { left: 1, right: 1, up: 0.8, down: 1.2, top: 0 }],
    seat: [0.462, { left: 0.462, right: 0.462, up: 1, down: 1, top: 0 }],
  },
  SHAPES = [9 / 16, 3 / 4, 1, 4 / 3, 3 / 2, 16 / 9, 3, 4],
  filmFor = name => filmOf(firstLook(paperOf(4 / 3), FREE[name][1]).start, FREE[name][0]),
  PLACES = {
    shanghai: { name: 'Shanghai', lat: 31.2222, lon: 121.4581, tz: 'Asia/Shanghai' },
    quito: { name: 'Quito', lat: -0.2299, lon: -78.525, tz: 'America/Guayaquil' },
    tromso: { name: 'Tromsø', lat: 69.6489, lon: 18.9551, tz: 'Europe/Oslo' },
    sydney: { name: 'Sydney', lat: -33.8678, lon: 151.2073, tz: 'Australia/Sydney' },
    pole: { name: 'Amundsen–Scott', lat: -89.99, lon: 0, tz: 'Antarctica/South_Pole' },
  };

test('the camera gets farther and farther away, by about the same factor each second, and comes back to where it was', () => {
  for (const name of Object.keys(FREE)) {
    const film = filmFor(name);
    let before = -Infinity,
      away = 0;
    for (let u = 0; u <= film.edge; u += 0.05) {
      const log = film.at(u),
        far = awayAt(log);
      assert.ok(log >= before - 1e-9, `${name}: back at ${u} s`);
      assert.ok(far >= away * (1 - 1e-9), `${name}: lower at ${u} s`);
      if (u > RESTS.first + 0.3 && u < film.edge) assert.ok(log - before < 0.062, `${name}: ${log - before} at ${u} s`); // no more than 18 times as far in a second
      [before, away] = [log, far];
    }
    assert.equal(film.at(0), film.at(RESTS.first));
    assert.equal(film.at(film.long), film.at(0));
    assert.equal(film.at(film.edge), film.at(film.back));
    near(film.at(film.back + 0.05), film.at(film.back), 0.01);
    near(film.at(film.home - 0.05), film.at(0), 0.01);
    assert.ok(film.long < 95);
    // Where the strip is let go of, the camera is.
    for (let u = RESTS.first + 0.2; u < film.edge; u += 1.3) near(film.when(film.at(u)), u, 0.02);
  }
});
test('about two and a half times as far each second, and faster than light from the Moon on', () => {
  const film = filmFor('wide'),
    [first, last] = [film.stages[1], film.stages.at(-1)],
    factor = 10 ** ((last.log - first.log) / (last.at - first.at));
  near(factor, 2.5, 0.15);
  near(C / Math.log(factor), 3.3e5, 4e4); // so far away one moves as fast as light
  assert.match(OUTWARD.how[0], /two and a half times as far away. From the Moon on, you are faster than light/);
});
test('every stage comes in its turn, and has a sentence', () => {
  for (const name of Object.keys(FREE)) {
    const film = filmFor(name),
      seen = [];
    for (let u = 0; u <= film.long; u += 0.05) {
      const key = stageAt(film, u);
      if (seen.at(-1) !== key) seen.push(key);
    }
    assert.deepEqual(seen, [...STAGES.map(s => s.key), 'back', 'again']);
  }
  assert.deepEqual(Object.keys(SAY).sort(), [...STAGES.map(s => s.key), 'back', 'again'].sort());
  for (const [key, say] of Object.entries(SAY))
    for (const one of [say, ...Object.values(say).filter(v => typeof v === 'object')])
      for (const text of [one.line, one.why].filter(Boolean)) {
        const long = text.replace('{place}', 'San Francisco').replace('{moon}', '384,000 km').replace('{sunlight}', '8 min 11 s').replace('{star}', 'September 2022').replace('{station}', '11,600 km').replace('{satellites}', '16,956');
        assert.ok(long.length <= 68, `${key}: ${long.length} characters: ${long}`);
        assert.match(text, /^[A-Z{“].*[.”:]$/, key);
      }
  assert.ok(Object.keys(STOPS).every(key => STAGES.some(s => s.key === key)));
  for (const wild of Object.values(WILD)) assert.ok(Object.keys(wild).every(key => STOPS[key]));
});
test('there is time to read each sentence', () => {
  for (const [i, s] of STAGES.entries()) assert.ok((STAGES[i + 1]?.at ?? s.at + RESTS.edge) - s.at >= 3.5, s.key);
});

test('a photo of any shape fills the picture, or lies in it with its whole width', () => {
  for (const [name, [, free]] of Object.entries(FREE))
    for (const shape of SHAPES) {
      const print = paperOf(shape),
        { start, by } = firstLook(print, free),
        half = start * 1e3 * HALF, // half of the picture's height, in meters
        [w, h] = print.photo.map(v => v / 2 / half),
        [x, y] = by.map(v => v / half),
        what = `${name}, ${shape.toFixed(2)}:`,
        across = Math.min(x + w, free.right) - Math.max(x - w, -free.left), // what can be seen of it
        high = Math.min(y + h, free.up) - Math.max(y - h, -free.down);
      const fills = across > free.left + free.right - 0.001 && high > free.up + free.down - 0.001;
      if (!fills && w > h) assert.ok(across > 2 * w - 0.001 && high > 2 * h - 0.001, `${what} a wide one is there as a whole`);
      if (!fills && w < h) assert.ok(across > 2 * w - 0.001 && high > 0.42 * 2 * h, `${what} half of a tall one is there`);
      assert.ok(across / 2 / w > 0.41 && high / 2 / h > 0.41, `${what} ${across / 2 / w} ${high / 2 / h}`);
      // Faces are in the upper part. A little less than a third of the way down has to be there.
      const eyes = y + h - 0.3 * 2 * h;
      assert.ok(eyes < free.up - 0.05 && eyes > -free.down + 0.2, `${what} ${eyes}`);
      assert.ok(start > 5e-5 && start < 6e-4, `${what} ${start}`);
    }
});
test('at noon the Sun is as high as it gets, and it is that day there', () => {
  for (const [name, place] of Object.entries(PLACES)) {
    const ms = noonAt(place, NOW),
      el = m => dot(standing(place, m).up, unit(mul(earth(m), -1)));
    if (name !== 'pole') for (const d of [-0.1, -0.02, 0.02, 0.1]) assert.ok(el(ms) > el(ms + d * DAY), name);
    assert.ok(Math.abs(ms - NOW) < 0.51 * DAY, name);
    const light = lightAt(place, ms);
    assert.ok([...light.sun, ...light.sky, ...light.air].every(v => v >= 0 && v < 4), name);
    near(len(light.way), 1, 1e-9);
  }
  assert.ok(lightAt(PLACES.tromso, noonAt(PLACES.tromso, NOW)).el < 0);
});
test('the photo lies upright below the camera, also next to a pole', () => {
  for (const [name, place] of Object.entries(PLACES)) {
    const ms = noonAt(place, NOW),
      { up, north, east } = standing(place, ms);
    for (const log of [-4, -2, 0, 2, 3.2]) {
      const pose = poseAt(log, place, ms),
        dir = around(UPS.galaxy, pose.lon, pose.lat);
      near(dot(dir, up), 1, 1e-9, name);
      // Which way is up in the picture? As in camera.js.
      const fwd = mul(dir, -1),
        flat = unit(cross(fwd, UPS.galaxy)),
        lean = pose.roll * RAD,
        right = add(mul(flat, Math.cos(lean)), mul(cross(fwd, flat), Math.sin(lean))),
        over = cross(right, fwd);
      near(Math.abs(dot(over, north)), 1, 1e-6, `${name} ${log}`);
      near(Math.abs(dot(right, east)), 1, 1e-6, `${name} ${log}`);
    }
  }
});
test('the ground sinks away without a jump, and what one reads is how far it is', () => {
  for (let log = -4; log < 6; log += 0.01) {
    const [a, b] = [10 ** log, 10 ** (log + 0.01)];
    assert.ok(heightAt(b) > heightAt(a), `${log}`);
  }
  for (const km of [0.0002, 0.5, 11, 420, 5000, 1e5, 4e8, LY]) near(awayAt(logFor(km)) / km, 1, 1e-6, km);
  near(len(spotAt(0.001, PLACES.quito, NOW)), EARTH_R, 1e-3);
  assert.ok(len(spotAt(1e7, PLACES.quito, NOW)) < 0.1);
});

test('an address leads back to where it comes from', () => {
  for (const name of Object.keys(FREE)) {
    const film = filmFor(name);
    for (const s of film.stages.slice(1)) {
      const { at: log } = readOutward(outwardWhat({ at: s.log }));
      assert.equal(stageAt(film, film.when(log)), s.key, `${name}: ${s.key} ${outwardWhat({ at: s.log })}`);
    }
  }
  assert.deepEqual(readOutward(''), { at: null });
  assert.equal(outwardWhat({ at: null }), '');
  for (const [km, word] of [[0.00016, '16cm'], [0.0045, '4.5m'], [0.42, '420m'], [11.5, '12km'], [900, '900km'], [1e6, '1000000km'], [1.35e10, '90au'], [7.4 * LY, '7.4ly'], [130000 * LY, '130kly'], [2.5e6 * LY, '2.5mly'], [46.5e9 * LY, '47gly']]) assert.equal(sizeWord(km), word);
  for (const [word, km] of [['16cm', 0.00016], ['35km', 35], ['30AU', 30 * AU], ['4.2ly', 4.2 * LY]]) near(awayAt(readOutward(word).at) / km, 1, 1e-6, word);
  near(awayAt(readOutward('1cm').at), NEAREST, 1e-9);
  near(awayAt(readOutward('900gly').at) / FARTHEST, 1, 1e-6);
  for (const no of ['zzz', '5', 'km', '0m', '-3km', '3 km', '5parsec', '1e9km', '12345678901km']) assert.equal(readOutward(no), null, no);
});

test('what the sentences say about that day', () => {
  const place = PLACES.shanghai,
    ms = noonAt(place, NOW),
    facts = factsAt(place, ms);
  near(facts.sunlight, (0.9834 * AU) / C, 1.5); // the Earth is almost as near to the Sun as it gets
  assert.ok(facts.moon > 350000 && facts.moon < 413000);
  assert.equal(new Date(facts.star).toISOString().slice(0, 7), '2022-09');
  // Nobody has ever been much farther from home than the Moon: 406,771 km, against 356,400 km for the Moon at its nearest.
  assert.ok(406771 / 356400 < 1.15);
  // Voyager 1: a day by radio, and 75,000 years to the next star
  const out = voyager(ms),
    speed = len(sub(voyager(ms + DAY), out)) / 86400;
  near((NEXT * LY) / speed / 86400 / 365.25, 75000, 2500);
  near(len(sub(out, earth(ms))) / C / 3600, 24, 0.5);
  assert.match(SAY.star.why, /75,000 years/);
});
test('what the sentences say about heights', () => {
  const km = Object.fromEntries(STAGES.map(s => [s.key, s.km]));
  // One minute of arc is the smallest thing that eyes can see. Somebody is about half a meter wide from above.
  assert.ok((0.5 / 2000) * DEG * 60 < 1 && SAY.town.why.includes('From 2 km up'));
  assert.ok(0.5 / 1000 / (2 * km.town * HALF) < 1.5 / 800, 'only a dot');
  assert.ok(km.space > 100 && km.space < 110 && SAY.space.why.includes('100 km'));
  assert.ok(km.station > 440, 'the Space Station is lower');
  // The made-up streets are gone when the film says that this is the real place, and the texts say from where on.
  assert.ok(FADES[1] <= km.high && OPENS[0] < OPENS[1] && OPENS[1] < FADES[0]);
  assert.ok(OUTWARD.real[0].includes(`From ${FADES[1]} km up, all of it is real.`));
  assert.ok(OUTWARD.real[1].includes(`Between ${OPENS[0] * 1000} meters and ${FADES[1]} km up`));
  // All planets fit into the picture, seen from the side as the film does.
  assert.ok(Math.max(...['jupiter', 'saturn', 'uranus', 'neptune'].map(key => len(planet(key, NOW)))) < km.planets * HALF);
  assert.ok(len(voyager(NOW)) < km.voyager * HALF);
  // More than 100 light-years of radio are not enough to get to the edge of the picture with the stars that eyes can see.
  assert.ok((km.stars * HALF) / LY > 2 * 119);
  // The bar has no stop twice, and a narrow picture is taken from farther away.
  assert.equal(new Set(STAGES.map(s => s.km)).size, STAGES.length);
  assert.ok(fartherFor(0.5625) > 1.5 && fartherFor(1.6) === 1);
});
test('most of the stars that eyes can see are in the picture of them', () => {
  const [sky, facts] = ['stars.bin', 'starfacts.bin'].map(name => readFileSync(at(name))),
    far = [];
  for (let i = 0; i < sky.length; i += 8) {
    const long = facts.readUInt16LE(i);
    if (long && sky.readInt16LE(i + 4) <= 6000) far.push(2 ** (long / 4000)); // in light-years, as in app/know.js
  }
  const half = (STAGES.find(s => s.key === 'stars').km * HALF) / LY,
    share = far.filter(d => d < half).length / far.length;
  assert.ok(far.length > 4500 && share > 0.6 && share < 0.75, `${far.length} ${share}`);
});
